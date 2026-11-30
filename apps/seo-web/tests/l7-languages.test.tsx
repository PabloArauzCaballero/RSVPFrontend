// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { createApiClient } from "@rsvp/api-client";
import { describe, expect, it, vi } from "vitest";
import { PublicCelebration, translationNote } from "../components/public-celebration";
import { loadPublicPage, publicCelebrationPath } from "../lib/celebration";
import { requestedLanguage, uiLocale } from "../lib/locale";
import { TEMPLATES, VIEW } from "./celebration-fixtures";

/**
 * L7 · the public invitation reads in the language the guest picks among the ones the host offered (es-BO, en-US, pt-BR), with the texts
 * the server translated by itself (L3, Celebration 1.15.0): `?lang=` asks for it and `translationStatus` says whether it is complete.
 */

const dom = (html: string): Document => new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, "text/html");
/** What GET /celebrations/public/ana-y-luis?lang=pt-BR answers once the engine translated the host's texts. */
const PORTUGUESE = {
  ...VIEW, locale: "pt-BR", availableLocales: ["es-BO", "en-US", "pt-BR"], translationStatus: "READY" as const,
  content: { ...VIEW.content, story: "Nos conhecemos em La Paz.\n\nCinco anos depois, dizemos sim." }
};

describe("L7 · language of the public invitation", () => {
  it("?lang=pt-BR is accepted and goes to the API as ?lang= (it wins over Accept-Language and keeps caches apart)", async () => {
    expect(requestedLanguage("pt-BR", "es-BO,es;q=0.9")).toBe("pt-BR");
    expect(requestedLanguage("fr-FR", "pt-BR,pt;q=0.9")).toBe("pt-BR,pt;q=0.9");
    expect(uiLocale("pt-BR")).toBe("pt-BR");
    expect(uiLocale("pt-BR,pt;q=0.9")).toBe("pt-BR");
    expect(publicCelebrationPath("ana-y-luis", "pt-BR")).toBe("/celebrations/public/ana-y-luis?lang=pt-BR");
    expect(publicCelebrationPath("ana-y-luis", "pt-BR,pt;q=0.9")).toBe("/celebrations/public/ana-y-luis");
    const seen: string[] = [];
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      seen.push(`${url.pathname}${url.search}`);
      return url.pathname.startsWith("/celebrations/public/") ? new Response(JSON.stringify(PORTUGUESE), { status: 200, headers: { "content-type": "application/json" } }) : new Response("{}", { status: 404, headers: { "content-type": "application/problem+json" } });
    }) as unknown as typeof fetch;
    const anonymous = { getAccessToken: async () => null, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined };
    const client = createApiClient({ baseUrl: "http://gateway.test", tokenStore: anonymous, refreshSession: { refresh: vi.fn() }, fetchFn });
    const page = await loadPublicPage("ana-y-luis", "pt-BR", client);
    expect(seen[0]).toBe("/celebrations/public/ana-y-luis?lang=pt-BR");
    expect(page?.view.locale).toBe("pt-BR");
  });

  it("in pt-BR the page shows the translated content, the chrome in Portuguese and Português in the switcher", () => {
    const document = dom(renderToStaticMarkup(<PublicCelebration page={{ view: PORTUGUESE, template: TEMPLATES[0] ?? null, gallery: [] }} />));
    const links = [...document.querySelectorAll(".celebration-languages a")];
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["Español", "?lang=es-BO"], ["English", "?lang=en-US"], ["Português", "?lang=pt-BR"]]);
    expect(document.querySelector('.celebration-languages a[aria-current="true"]')?.textContent).toBe("Português");
    expect(document.body.textContent).toContain("Nos conhecemos em La Paz.");
    expect(document.body.textContent).not.toContain("Nos conocimos en La Paz.");
    expect(document.querySelector('.celebration-nav a[href="/c/ana-y-luis/regalos"]')?.textContent).toBe("Presentes");
    expect(document.querySelector('section[data-section="rsvp"] [data-actions-block] a[data-action="gifts"]')?.textContent).toBe("Ver presentes");
    expect(document.querySelector('[data-testid="translation-note"]')).toBeNull();
  });

  it("while the server is still translating (or cannot) the guest is told that some texts read in the original", () => {
    const translating = dom(renderToStaticMarkup(<PublicCelebration page={{ view: { ...PORTUGUESE, translationStatus: "TRANSLATING" }, template: TEMPLATES[0] ?? null, gallery: [] }} />));
    expect(translating.querySelector('[data-testid="translation-note"]')?.textContent).toBe("Alguns textos ainda estão sendo traduzidos.");
    const unavailable = dom(renderToStaticMarkup(<PublicCelebration page={{ view: { ...VIEW, locale: "en-US", translationStatus: "UNAVAILABLE" }, template: TEMPLATES[0] ?? null, gallery: [] }} />));
    expect(unavailable.querySelector('[data-testid="translation-note"]')?.textContent).toBe("Some texts are shown in the original language.");
    expect([translationNote("ORIGINAL"), translationNote("READY"), translationNote(undefined)]).toEqual([null, null, null]);
  });
});
