// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { createApiClient } from "@rsvp/api-client";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import RootLayout from "../app/layout";
import { middleware } from "../middleware";
import { guestFromAcceptLanguage } from "../lib/locale-negotiation";
import { siteDocument, siteI18n } from "../lib/site-locale";
import { requestHeaders } from "./setup";

// next/font only works inside the Next compiler; the layout needs nothing from it but the class names.
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font" });
  return { Geist: font, Geist_Mono: font, Fraunces: font };
});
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

describe("L7 · the document around a pt-BR invitation (review of #266: `<html lang=\"es-BO\">` and a Spanish frame with ?lang=pt-BR)", () => {
  const request = (path: string, acceptLanguage?: string): NextRequest => new NextRequest(`http://localhost:3000${path}`, { headers: acceptLanguage ? { "accept-language": acceptLanguage } : {} });
  const localeOf = (response: Response): string | null => response.headers.get("x-middleware-request-x-site-locale");
  afterEach(() => requestHeaders.delete("x-site-locale"));

  it("a guest page takes pt-BR from ?lang= or a Portuguese browser; the rest of the site never does and nothing is remembered", () => {
    const explicit = middleware(request("/c/ana-y-luis?lang=pt-BR", "es-BO"));
    expect(localeOf(explicit)).toBe("pt-BR");
    expect(explicit.cookies.get("rsvp-lang")).toBeUndefined();
    expect(localeOf(middleware(request("/c/ana-y-luis/rsvp", "pt-PT,pt;q=0.9")))).toBe("pt-BR");
    expect(localeOf(middleware(request("/proveedores?lang=pt-BR", "es-BO")))).toBe("es-BO");
    expect([guestFromAcceptLanguage("pt"), guestFromAcceptLanguage("en-GB"), guestFromAcceptLanguage("fr"), guestFromAcceptLanguage(null)]).toEqual(["pt-BR", "en-US", "es-BO", "es-BO"]);
  });

  it("the document declares pt-BR and its header and footer read in Portuguese; the site's own language stays es-BO", async () => {
    requestHeaders.set("x-site-locale", "pt-BR");
    expect((await siteDocument()).lang).toBe("pt-BR");
    expect((await siteI18n()).locale).toBe("es-BO");
    const html = renderToStaticMarkup(await RootLayout({ children: null }));
    const document = new DOMParser().parseFromString(html, "text/html");
    expect(document.documentElement.getAttribute("lang")).toBe("pt-BR");
    expect([...document.querySelectorAll(".site-nav a")].map((link) => link.textContent)).toEqual(["Fornecedores", "Entrar", "Criar minha celebração"]);
    expect(html).toContain("Política de privacidade");
    expect(html).not.toContain("Proveedores");
    // None of the site's languages (es-BO, en-US) is the current one around a Portuguese invitation.
    expect(document.querySelector('.site-languages a[aria-current="true"]')).toBeNull();
  });
});
