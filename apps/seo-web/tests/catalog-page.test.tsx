// @vitest-environment jsdom
import type * as ReactModule from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CatalogPage from "../app/p/[slug]/catalogo/page";

vi.mock("react", async (original) => ({
  ...(await original<typeof ReactModule>()),
  cache: <TResult,>(load: (key: string) => TResult) => {
    const seen = new Map<string, TResult>();
    return (key: string): TResult => {
      if (!seen.has(key)) seen.set(key, load(key));
      return seen.get(key) as TResult;
    };
  }
}));

const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("/p/{slug}/catalogo · REQ-F25-03 dedicated catalog grid", () => {
  it("renders a dedicated catalog grid with each offer's own photo, alt=\"\", lazy loading, title/summary, formatted price, fulfillment and accessible link label", async () => {
    const listings = [
      {
        listingId: "svc-1",
        providerId: "prov-1",
        providerSlug: "katering-grecia",
        name: "Servicios de comida integral para celebraciones numerosas",
        summary: "Banquete completo con estaciones frías y calientes.",
        category: "CATERING",
        city: "Santa Cruz",
        department: "Santa Cruz",
        verified: true,
        imageUrl: "https://media.test/service.webp",
        priceFrom: { amountMinor: 75000, currency: "BOB" },
        fulfillment: { responsible: "PROVIDER", coverageZones: ["santa-cruz"] }
      },
      {
        listingId: "prod-2",
        providerId: "prov-1",
        providerSlug: "katering-grecia",
        name: "Juego de platos dorados",
        category: "TABLEWARE",
        city: "Santa Cruz",
        department: "Santa Cruz",
        verified: true,
        imageUrl: "https://media.test/product.webp",
        priceFrom: { amountMinor: 30000, currency: "BOB" },
        fulfillment: { responsible: "CUSTOMER", coverageZones: ["la-paz"] }
      },
      {
        listingId: "no-photo-3",
        providerId: "prov-1",
        providerSlug: "katering-grecia",
        name: "Torta sin foto",
        summary: "Hecha a pedido con ingredientes orgánicos.",
        category: "PASTRY",
        city: "Santa Cruz",
        department: "Santa Cruz",
        verified: true,
        priceFrom: { amountMinor: 20000, currency: "BOB" }
      }
    ];

    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("slug=katering-grecia")) return json({ items: listings, total: listings.length, page: 1, pageSize: 12 });
      if (url.endsWith("/providers/prov-1")) return json({ id: "prov-1", name: "Katering Grecia" });
      if (url.endsWith("/providers/prov-1/microsite")) return json({ version: 1, logo: null, gallery: [] });
      return json({});
    }));

    const element = await CatalogPage({ params: Promise.resolve({ slug: "katering-grecia" }) });
    const { container } = render(element);

    // Uses dedicated catalog-list instead of directory-results
    expect(container.querySelector("ul.directory-results")).toBeNull();
    const rows = [...container.querySelectorAll("ul.catalog-list > li.catalog-row")];
    expect(rows).toHaveLength(3);

    // Row 1: service photo, alt="", loading="lazy", name as h2, optional summary, price, fulfillment, accessible link
    const row1 = rows[0]!;
    const img1 = row1.querySelector<HTMLImageElement>(".catalog-row__media img");
    expect(img1?.getAttribute("src")).toBe("https://media.test/service.webp");
    expect(img1?.getAttribute("alt")).toBe("");
    expect(img1?.getAttribute("loading")).toBe("lazy");
    expect(row1.querySelector("h2.catalog-row__title")?.textContent).toBe("Servicios de comida integral para celebraciones numerosas");
    expect(row1.querySelector(".catalog-row__summary")?.textContent).toBe("Banquete completo con estaciones frías y calientes.");
    expect(row1.querySelector(".catalog-row__meta")?.textContent).toContain("Santa Cruz de la Sierra");
    expect(row1.querySelector(".catalog-row__price")?.textContent).toContain("750");
    const link1 = row1.querySelector<HTMLAnchorElement>("a.catalog-row__action");
    expect(link1?.getAttribute("href")).toBe("/p/katering-grecia/catalogo/svc-1");
    expect(link1?.getAttribute("aria-label")).toBe("Ver condiciones y precio: Servicios de comida integral para celebraciones numerosas");

    // Row 2: distinct product photo, no summary rendered, CUSTOMER responsible, broken photo falls back to monogram "J"
    const row2 = rows[1]!;
    const img2 = row2.querySelector<HTMLImageElement>(".catalog-row__media img");
    expect(img2?.getAttribute("src")).toBe("https://media.test/product.webp");
    expect(row2.querySelector(".catalog-row__summary")).toBeNull();
    expect(row2.querySelector(".catalog-row__meta")?.textContent).toContain("La Paz");
    act(() => { fireEvent.error(img2!); });
    expect(row2.querySelector(".catalog-row__media img")).toBeNull();
    const monogram2 = row2.querySelector(".catalog-row__media .monogram");
    expect(monogram2?.getAttribute("aria-hidden")).toBe("true");
    expect(monogram2?.textContent).toBe("J");

    // Row 3: missing imageUrl renders monogram "T" directly
    const row3 = rows[2]!;
    expect(row3.querySelector(".catalog-row__media img")).toBeNull();
    const monogram3 = row3.querySelector(".catalog-row__media .monogram");
    expect(monogram3?.getAttribute("aria-hidden")).toBe("true");
    expect(monogram3?.textContent).toBe("T");
  });
});
