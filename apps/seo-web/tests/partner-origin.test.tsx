// @vitest-environment jsdom
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "@rsvp/i18n/server";
import { MARKETPLACE_ORIGIN_KEY, MARKETPLACE_THUMBS, MARKETPLACE_THUMB_SIZES, marketplaceThumbSrc } from "@rsvp/query-hooks";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OriginLinks } from "../components/marketplace/origin-links";
import { OriginRemember } from "../components/marketplace/origin-remember";
import { PartnerMicrosite } from "../components/partner-microsite";
import { partnerFromListings } from "../lib/partner";

/**
 * What the partner's page does with a celebration origin kept in this tab (attribution of contacts and quotes, the way back to the invitation),
 * and the category art the site still ships. The guest's marketplace tab that used to write the origin is gone (P3, owner's decision 2026-12-01);
 * these pieces stay for whatever surface records an origin next (the host's providers screen). The guest side is in guest-no-marketplace.test.tsx.
 */
afterEach(() => { cleanup(); window.sessionStorage.clear(); });

const CELEBRATION = { celebrationId: "0b7e7c3a-5d2f-4c1e-9a8b-2f6d4e1c3a90", slug: "ana-y-luis" };
const dom = (markup: string): Document => new DOMParser().parseFromString(markup, "text/html");

describe("partner page · attribution when a visitor arrives with a celebration origin", () => {
  const IDS = "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11";
  beforeEach(() => {
    document.body.innerHTML = `<div data-origin-links><a id="wa" href="/r/${IDS}?destination=WHATSAPP&amp;surface=PUBLIC_SITE">WhatsApp</a><a id="web" href="https://partner.example/x">Sitio</a></div><a id="out" href="/r/${IDS}?destination=PHONE">fuera</a>`;
  });
  it("marks the contact links of the section as coming from the tab when this tab came from it", () => {
    window.sessionStorage.setItem(MARKETPLACE_ORIGIN_KEY, JSON.stringify({ celebrationId: CELEBRATION.celebrationId, at: Date.now() }));
    render(<OriginLinks />);
    const wa = new URL(document.getElementById("wa")!.getAttribute("href")!, "http://x.test");
    expect(wa.pathname).toBe(`/r/${IDS}`);
    expect([wa.searchParams.get("destination"), wa.searchParams.get("surface"), wa.searchParams.get("celebrationId")]).toEqual(["WHATSAPP", "CELEBRATION_SITE", CELEBRATION.celebrationId]);
    expect(wa.searchParams.has("guestId")).toBe(false);
    expect(document.getElementById("web")!.getAttribute("href")).toBe("https://partner.example/x");
    expect(document.getElementById("out")!.getAttribute("href")).toBe(`/r/${IDS}?destination=PHONE`);
  });
  it("changes nothing without an origin, with an expired one, or with a malformed one", () => {
    for (const stored of [null, JSON.stringify({ celebrationId: CELEBRATION.celebrationId, at: Date.now() - 3 * 60 * 60 * 1000 }), JSON.stringify({ celebrationId: "x", at: Date.now() }), "{"]) {
      window.sessionStorage.clear();
      if (stored !== null) window.sessionStorage.setItem(MARKETPLACE_ORIGIN_KEY, stored);
      document.getElementById("wa")!.setAttribute("href", `/r/${IDS}?destination=WHATSAPP&surface=PUBLIC_SITE`);
      render(<OriginLinks />);
      expect(document.getElementById("wa")!.getAttribute("href")).toBe(`/r/${IDS}?destination=WHATSAPP&surface=PUBLIC_SITE`);
      cleanup();
    }
  });
});

describe("partner page · the way back to the invitation", () => {
  const ORIGIN = { celebrationId: CELEBRATION.celebrationId, slug: "ana-y-luis" };
  const partner = (): NonNullable<ReturnType<typeof partnerFromListings>> => {
    const found = partnerFromListings("eventos-andinos", [{ listingId: "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11", providerSlug: "eventos-andinos", name: "Eventos Andinos", category: "CATERING", city: "Cochabamba", department: "Cochabamba", verified: true, destinations: ["WHATSAPP"], coverage: [], hours: [] } as never]);
    if (!found) throw new Error("expected partner");
    return found;
  };
  const open = (lang: "es-BO" | "en-US", origin: unknown) => {
    if (origin !== undefined) window.sessionStorage.setItem(MARKETPLACE_ORIGIN_KEY, typeof origin === "string" ? origin : JSON.stringify(origin));
    return render(<PartnerMicrosite partner={partner()} t={createTranslator(lang)} locale={lang} />);
  };
  const back = () => document.querySelector<HTMLAnchorElement>('[data-testid="partner-back-to-invitation"]');

  it("OriginRemember keeps the celebration's public address together with its id", () => {
    render(<OriginRemember celebrationId={CELEBRATION.celebrationId} slug="ana-y-luis" />);
    expect(JSON.parse(window.sessionStorage.getItem(MARKETPLACE_ORIGIN_KEY) ?? "{}")).toMatchObject({ celebrationId: CELEBRATION.celebrationId, slug: "ana-y-luis" });
  });

  it("a guest who came from the tab gets a link back to that invitation, in the language of the page; the server markup of the page has none", () => {
    expect(dom(renderToStaticMarkup(<PartnerMicrosite partner={partner()} t={createTranslator("es-BO")} locale="es-BO" />)).querySelector('[data-testid="partner-back-to-invitation"]')).toBeNull();
    open("es-BO", { ...ORIGIN, at: Date.now() });
    expect(back()?.getAttribute("href")).toBe("/c/ana-y-luis?lang=es-BO");
    expect(back()?.textContent).toBe("Volver a la invitación");
    cleanup();
    open("en-US", { ...ORIGIN, at: Date.now() });
    expect(back()?.getAttribute("href")).toBe("/c/ana-y-luis?lang=en-US");
    expect(back()?.textContent).toBe("Back to the invitation");
  });

  it("nothing appears without an origin, with an expired one, a malformed one or one that names no valid address", () => {
    open("es-BO", undefined);
    expect(back()).toBeNull();
    for (const origin of [
      { ...ORIGIN, at: Date.now() - 3 * 60 * 60 * 1000 },
      "{not json",
      { celebrationId: "x", slug: "ana-y-luis", at: Date.now() },
      { celebrationId: CELEBRATION.celebrationId, at: Date.now() },
      { ...ORIGIN, slug: "javascript:alert(1)", at: Date.now() },
      { ...ORIGIN, slug: "../../admin", at: Date.now() },
      { ...ORIGIN, slug: "Ana Y Luis", at: Date.now() }
    ]) {
      cleanup(); window.sessionStorage.clear();
      open("es-BO", origin);
      expect(back()).toBeNull();
    }
  });

  it("the link carries only the language: no id, token or guest", () => {
    open("es-BO", { ...ORIGIN, at: Date.now(), guestId: "g-1", token: "secret" });
    const href = back()?.getAttribute("href") ?? "";
    expect(href).toBe("/c/ana-y-luis?lang=es-BO");
    expect(href).not.toMatch(/token|guest|secret|celebrationId/i);
  });
});

describe("category art shipped with the site (source of the app's copies for the host's screen)", () => {
  const root = join(process.cwd(), "public");
  it("all 20 categories have light and dark art at 88, 176 and 264 px, inside the budget of 6 KB (88 and 176) and 12 KB (264)", () => {
    expect(MARKETPLACE_THUMBS).toHaveLength(20);
    for (const slug of MARKETPLACE_THUMBS) for (const theme of ["light", "dark"] as const) for (const size of MARKETPLACE_THUMB_SIZES) {
      const file = join(root, marketplaceThumbSrc(slug, theme, size));
      expect(existsSync(file), file).toBe(true);
      const bytes = statSync(file).size;
      expect(bytes, file).toBeLessThanOrEqual(size === 264 ? 12 * 1024 : 6 * 1024);
      expect(readFileSync(file).subarray(0, 4).toString("latin1"), `${file} is a WebP`).toBe("RIFF");
    }
  });
});
