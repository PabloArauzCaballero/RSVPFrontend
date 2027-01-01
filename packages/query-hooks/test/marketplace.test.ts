import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@rsvp/api-client";
import {
  sortMarketplaceCategories, useMarketplaceCategories, useMarketplaceSearch,
  celebrationCityHint, isMarketplaceThumb, marketplaceCategoriesPath, marketplacePath, marketplaceSearchPath, marketplaceThumbSrc, marketplaceThumbSrcSet,
  MARKETPLACE_ORIGIN_TTL_MS, MARKETPLACE_THUMBS, parseMarketplaceOrigin
} from "../src/index.js";

describe("guest marketplace (shared query building)", () => {
  it("searches one card per provider under the guest rules, with only well-formed filters", () => {
    expect(marketplaceSearchPath({})).toBe("/providers?view=marketplace&groupBy=provider&page=1&pageSize=12");
    expect(marketplaceSearchPath({ category: "SOUND_LIGHTING", city: "santa-cruz", eventType: "QUINCEANERA", page: 3 }))
      .toBe("/providers?view=marketplace&groupBy=provider&category=SOUND_LIGHTING&city=santa-cruz&eventType=QUINCEANERA&page=3&pageSize=12");
    expect(marketplaceSearchPath({ category: "sonido-e-iluminacion" })).toContain("category=sonido-e-iluminacion");
    // A malformed filter is dropped, never sent; the page never goes below 1.
    expect(marketplaceSearchPath({ category: "a b&x=1", city: "Santa Cruz", eventType: "quince", page: -4 })).toBe("/providers?view=marketplace&groupBy=provider&page=1&pageSize=12");
  });

  it("asks the categories of the tab in the language and for the event type and city", () => {
    expect(marketplaceCategoriesPath({})).toBe("/providers/categories?view=marketplace");
    expect(marketplaceCategoriesPath({ eventType: "WEDDING", city: "la-paz", locale: "en-US" })).toBe("/providers/categories?view=marketplace&eventType=WEDDING&city=la-paz&locale=en-US");
    expect(marketplaceCategoriesPath({ eventType: "x", city: "../etc", locale: "fr" })).toBe("/providers/categories?view=marketplace");
  });

  it("the tab lives at /c/{slug}/proveedores and carries nothing else", () => {
    expect(marketplacePath("ana-y-luis")).toBe("/c/ana-y-luis/proveedores");
    expect(marketplacePath("a b")).toBe("/c/a%20b/proveedores");
  });

  it("thumbnails: 20 known slugs, 88/176/264 px for 1x/2x/3x, light and dark", () => {
    expect(MARKETPLACE_THUMBS).toHaveLength(20);
    expect(new Set(MARKETPLACE_THUMBS).size).toBe(20);
    expect(isMarketplaceThumb("salones")).toBe(true);
    expect(isMarketplaceThumb("categoria-nueva-del-admin")).toBe(false);
    expect(marketplaceThumbSrc("salones", "dark", 176)).toBe("/marketplace/v1/salones-dark-176.webp");
    expect(marketplaceThumbSrcSet("catering", "light")).toBe("/marketplace/v1/catering-light-88.webp 1x, /marketplace/v1/catering-light-176.webp 2x, /marketplace/v1/catering-light-264.webp 3x");
  });

  it("the celebration city is only taken when its content names a city the catalogue serves", () => {
    const cities = [{ slug: "santa-cruz", name: "Santa Cruz de la Sierra" }, { slug: "la-paz", name: "La Paz" }, { slug: "potosi", name: "Potosí" }];
    expect(celebrationCityHint({ citySlug: "la-paz" }, cities)).toBe("la-paz");
    expect(celebrationCityHint({ city: "Santa Cruz de la Sierra" }, cities)).toBe("santa-cruz");
    expect(celebrationCityHint({ venueCity: " potosí " }, cities)).toBe("potosi");
    expect(celebrationCityHint({ city: "Atlantis" }, cities)).toBeUndefined();
    expect(celebrationCityHint({ city: 7, venueCity: "La Paz" }, cities)).toBe("la-paz");
    expect(celebrationCityHint(undefined, cities)).toBeUndefined();
  });

  it("the origin kept for the tab is a UUID, fresh, and never from the future", () => {
    const now = 1_800_000_000_000;
    const id = "0b7e7c3a-5d2f-4c1e-9a8b-2f6d4e1c3a90";
    expect(parseMarketplaceOrigin(JSON.stringify({ celebrationId: id, at: now - 1000 }), now)?.celebrationId).toBe(id);
    expect(parseMarketplaceOrigin(JSON.stringify({ celebrationId: id.toUpperCase(), at: now }), now)?.celebrationId).toBe(id);
    expect(parseMarketplaceOrigin(JSON.stringify({ celebrationId: id, at: now - MARKETPLACE_ORIGIN_TTL_MS - 1 }), now)).toBeUndefined();
    expect(parseMarketplaceOrigin(JSON.stringify({ celebrationId: id, at: now + 5000 }), now)).toBeUndefined();
    expect(parseMarketplaceOrigin(JSON.stringify({ celebrationId: "not-a-uuid", at: now }), now)).toBeUndefined();
    expect(parseMarketplaceOrigin("{broken", now)).toBeUndefined();
    expect(parseMarketplaceOrigin(null, now)).toBeUndefined();
  });

  it("price and date filters travel as the contract's own parameters, only when well formed", () => {
    expect(marketplaceSearchPath({ maxPriceMinor: 150000, date: "2027-02-14" })).toBe("/providers?view=marketplace&groupBy=provider&maxPriceMinor=150000&availableOn=2027-02-14&page=1&pageSize=12");
    expect(marketplaceSearchPath({ maxPriceMinor: 0 })).toContain("maxPriceMinor=0");
    expect(marketplaceSearchPath({ maxPriceMinor: -1, date: "14/02/2027" })).toBe("/providers?view=marketplace&groupBy=provider&page=1&pageSize=12");
    expect(marketplaceSearchPath({ maxPriceMinor: 1.5, date: "2027-13-01" })).not.toMatch(/maxPriceMinor|availableOn/);
  });

  it("categories keep the catalogue's order (1-based `order`), a tie keeps arrival order, and nothing is dropped", () => {
    const items = [{ code: "C", order: 3 }, { code: "A", order: 1 }, { code: "B2", order: 2 }, { code: "B1", order: 2 }];
    expect(sortMarketplaceCategories(items).map((item) => item.code)).toEqual(["A", "B2", "B1", "C"]);
    expect(sortMarketplaceCategories([])).toEqual([]);
  });
});

const wrapper = (client: QueryClient) => ({ children }: { readonly children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
const queryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const card = (id: string) => ({ listingId: id, providerSlug: id, name: id, category: "CATERING", city: "La Paz", department: "La Paz", verified: true });

describe("guest marketplace hooks", () => {
  it("categories: public read of the marketplace path, sorted by `order`", async () => {
    const request = vi.fn(async () => ({ items: [{ code: "B", slug: "b", name: "B", order: 2, count: 1 }, { code: "A", slug: "a", name: "A", order: 1, count: 4 }] }));
    const client = { request } as unknown as ApiClient;
    const { result } = renderHook(() => useMarketplaceCategories(client, { eventType: "WEDDING", locale: "es-BO" }), { wrapper: wrapper(queryClient()) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((item) => item.code)).toEqual(["A", "B"]);
    expect(request).toHaveBeenCalledWith("/providers/categories?view=marketplace&eventType=WEDDING&locale=es-BO", expect.objectContaining({ auth: false }));
  });

  it("search: pages follow `total`, keep the catalogue order, and the filters ride in every page's path", async () => {
    const request = vi.fn(async (path: string) => {
      const page = Number(new URL(path, "http://x").searchParams.get("page"));
      return { items: page === 1 ? [card("destacado"), card("normal")] : [card("tercero")], total: 3, page, pageSize: 2 };
    });
    const client = { request } as unknown as ApiClient;
    const { result } = renderHook(() => useMarketplaceSearch(client, { category: "catering", city: "la-paz", maxPriceMinor: 90000 }), { wrapper: wrapper(queryClient()) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasNextPage).toBe(true);
    await result.current.fetchNextPage();
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(result.current.data?.pages.flatMap((page) => page.items.map((item) => item.listingId))).toEqual(["destacado", "normal", "tercero"]);
    expect(result.current.hasNextPage).toBe(false);
    for (const [path] of request.mock.calls) expect(path).toContain("category=catering&city=la-paz&maxPriceMinor=90000");
  });

  it("a disabled hook asks nothing", () => {
    const request = vi.fn();
    renderHook(() => useMarketplaceCategories({ request } as unknown as ApiClient, {}, false), { wrapper: wrapper(queryClient()) });
    expect(request).not.toHaveBeenCalled();
  });
});
