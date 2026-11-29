// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "@rsvp/i18n/server";
import { afterEach, describe, expect, it } from "vitest";
import { publicImageUrl } from "../components/brand/provider-image";
import { PartnerMicrosite } from "../components/partner-microsite";
import { ProviderResults } from "../components/provider-directory";
import { partnerFromListings } from "../lib/partner";

afterEach(() => cleanup());

/**
 * What the public pages expect of the catalogue (consumer side of the contract, see docs/contracts/provider-search.md): a provider's photo, logo and
 * gallery pictures are published only once DOne approved them (an unapproved one is absent from the response, or its file answers 403/404). This page never
 * relies on that: a missing, malformed or unreachable picture is the provider's initial, never a broken image.
 */
const LISTING = { listingId: "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11", providerSlug: "eventos-andinos", name: "Eventos Andinos", category: "CATERING", city: "Cochabamba", department: "Cochabamba", verified: true, destinations: ["WHATSAPP"], coverage: [], hours: [] };
const partner = (over: Record<string, unknown> = {}) => {
  const found = partnerFromListings("eventos-andinos", [{ ...LISTING, ...over } as never]);
  if (!found) throw new Error("expected partner");
  return found;
};
const t = createTranslator("es-BO");
const page = (value: ReturnType<typeof partner>) => render(<PartnerMicrosite partner={value} t={t} locale="es-BO" />);
const images = () => Array.from(document.querySelectorAll<HTMLImageElement>("img[data-provider-image]"));
const initials = (root: ParentNode = document) => Array.from(root.querySelectorAll(".monogram"));

describe("publicImageUrl", () => {
  it("accepts a web address or a path of this site and nothing else", () => {
    expect(publicImageUrl("https://media.test/a.webp")).toBe("https://media.test/a.webp");
    expect(publicImageUrl("http://127.0.0.1:9000/a.webp")).toBe("http://127.0.0.1:9000/a.webp");
    expect(publicImageUrl("/media/a.webp")).toBe("/media/a.webp");
    for (const bad of [undefined, null, "", " https://x.test/a.png", "//evil.test/a.png", "javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=", "blob:https://x.test/1", "file:///etc/passwd", "not a url"]) expect(publicImageUrl(bad)).toBeUndefined();
  });
});

describe("partner page · pictures that are missing or do not load", () => {
  it("uses the published logo as the only image in the profile header", () => {
    const html = renderToStaticMarkup(<PartnerMicrosite partner={partner({ imageUrl: "https://media.test/hero.webp", logoUrl: "https://media.test/logo.webp" })} t={t} locale="es-BO" />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect([...doc.querySelectorAll(".partner-hero img")].map((image) => image.getAttribute("src"))).toEqual(["https://media.test/logo.webp"]);
    expect(doc.querySelector(".partner-hero__media img.partner-logo")?.getAttribute("alt")).toBe("Logo de Eventos Andinos");
  });

  it("keeps each listing's own photo in search results even when the provider has a logo", () => {
    const logoUrl = "https://media.test/logo.webp";
    const items = [
      { ...LISTING, imageUrl: "https://media.test/catering.webp", logoUrl },
      { ...LISTING, listingId: "loza", name: "Vajilla", imageUrl: "https://media.test/vajilla.webp", logoUrl }
    ];
    const html = renderToStaticMarkup(<ProviderResults page={{ items, total: 2, page: 1, pageSize: 12, available: true }} t={t} locale="es-BO" path="/proveedores/buscar" />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect([...doc.querySelectorAll(".result__thumb img")].map((image) => image.getAttribute("src"))).toEqual(items.map((item) => item.imageUrl));
  });

  it("a logo that does not load (not approved: 403/404) is the provider's initial, not a broken image; the name stays written", () => {
    page(partner({ logoUrl: "https://media.test/logo.webp" }));
    const logo = document.querySelector<HTMLImageElement>("img.partner-logo");
    expect(logo).not.toBeNull();
    act(() => { fireEvent.error(logo!); });
    expect(document.querySelector("img.partner-logo")).toBeNull();
    const stand = document.querySelector(".partner-hero__media .monogram");
    expect(stand?.getAttribute("aria-hidden")).toBe("true");
    expect(stand?.textContent).toBe("E");
    expect(document.querySelector("h1")?.textContent).toBe("Eventos Andinos");
  });

  it("a hero photo that does not load, or an address that is not a web address, is the initial as well; no photo at all too", () => {
    page(partner({ imageUrl: "https://media.test/hero.webp" }));
    const hero = document.querySelector<HTMLImageElement>(".partner-hero__media img");
    expect(hero?.getAttribute("src")).toBe("https://media.test/hero.webp");
    act(() => { fireEvent.error(hero!); });
    expect(document.querySelector(".partner-hero__media img")).toBeNull();
    expect(initials(document.querySelector(".partner-hero__media")!)).toHaveLength(1);
    cleanup();
    page(partner({ imageUrl: "javascript:alert(1)", logoUrl: "data:image/svg+xml;base64,PHN2Zz4=" }));
    expect(images()).toHaveLength(0);
    expect(initials(document.querySelector(".partner-hero__media")!)).toHaveLength(1);
    cleanup();
    page(partner());
    expect(initials(document.querySelector(".partner-hero__media")!)).toHaveLength(1);
    expect(document.querySelector("img.partner-logo")).toBeNull();
  });

  it("a gallery tile that does not load disappears (no blank cell); with none left the whole section goes", () => {
    const base = partner();
    page({ ...base, gallery: [{ url: "https://media.test/a.webp", alt: "Salón" }, { url: "https://media.test/b.webp", alt: "Mesa" }, { url: "javascript:alert(1)", alt: "Mala" }] });
    expect(document.querySelectorAll(".partner-gallery li")).toHaveLength(2);
    act(() => { fireEvent.error(document.querySelector<HTMLImageElement>('.partner-gallery img[alt="Mesa"]')!); });
    expect(document.querySelectorAll(".partner-gallery li")).toHaveLength(1);
    act(() => { fireEvent.error(document.querySelector<HTMLImageElement>('.partner-gallery img[alt="Salón"]')!); });
    expect(document.querySelector("#partner-gallery")).toBeNull();
    expect(document.querySelector(".partner-gallery")).toBeNull();
  });
});
