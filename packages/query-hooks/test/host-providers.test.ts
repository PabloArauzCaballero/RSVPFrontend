import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@rsvp/api-client";
import {
  approximateGuestCount, eventDayOf, featuredWithPhoto, withSlug, hostCategoriesPath, hostProvidersPath, hostQuoteDefaults, myQuotesPath, sortHostCategories,
  useHostFeaturedProviders, useHostProviderCategories, useHostProviderSearch, useMyQuotes
} from "../src/index.js";

const wrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { readonly children: ReactNode }) => createElement(QueryClientProvider, { client: queryClient }, children);
};

describe("P2 · host marketplace query building (provider-catalog 3.17.0)", () => {
  it("asks view=host, never the guest view the GUEST_MARKETPLACE switch turns off", () => {
    expect(hostCategoriesPath({})).toBe("/providers/categories?view=host");
    expect(hostCategoriesPath({ eventType: "WEDDING", city: "la-paz", locale: "en-US" })).toBe("/providers/categories?view=host&eventType=WEDDING&city=la-paz&locale=en-US");
    expect(hostProvidersPath({})).toBe("/providers?view=host&groupBy=provider&page=1&pageSize=12");
    expect(hostProvidersPath({ category: "PHOTOGRAPHY", city: "santa-cruz", eventType: "QUINCEANERA", maxPriceMinor: 150_000, page: 2 }))
      .toBe("/providers?view=host&groupBy=provider&category=PHOTOGRAPHY&city=santa-cruz&eventType=QUINCEANERA&maxPriceMinor=150000&page=2&pageSize=12");
    expect(`${hostCategoriesPath({})}${hostProvidersPath({})}`).not.toContain("marketplace");
  });

  it("drops a malformed filter instead of sending it", () => {
    expect(hostCategoriesPath({ eventType: "boda", city: "../x", locale: "pt-BR" })).toBe("/providers/categories?view=host");
    expect(hostProvidersPath({ category: "a b&x=1", city: "Santa Cruz", maxPriceMinor: -1, page: -3 })).toBe("/providers?view=host&groupBy=provider&page=1&pageSize=12");
    expect(hostProvidersPath({ maxPriceMinor: 1.5 })).not.toContain("maxPriceMinor");
  });

  it("pages «Mis cotizaciones» with the opaque cursor only", () => {
    expect(myQuotesPath()).toBe("/providers/me/quotes?limit=20");
    expect(myQuotesPath("MjAyNi0xMi0wMVQx_-")).toBe("/providers/me/quotes?limit=20&cursor=MjAyNi0xMi0wMVQx_-");
    expect(myQuotesPath("bad cursor&limit=1")).toBe("/providers/me/quotes?limit=20");
  });

  it("names the offers in the app's language: locale goes on the search and on «Mis cotizaciones», never a value outside the contract", () => {
    expect(hostProvidersPath({ city: "la-paz", locale: "en-US" })).toBe("/providers?view=host&groupBy=provider&city=la-paz&locale=en-US&page=1&pageSize=12");
    expect(hostProvidersPath({ locale: "pt-BR" })).toBe("/providers?view=host&groupBy=provider&page=1&pageSize=12");
    expect(myQuotesPath(undefined, 20, "en-US")).toBe("/providers/me/quotes?limit=20&locale=en-US");
    expect(myQuotesPath("abc", 20, "es-BO")).toBe("/providers/me/quotes?limit=20&cursor=abc&locale=es-BO");
    expect(myQuotesPath(undefined, 20, "pt-BR&x=1")).toBe("/providers/me/quotes?limit=20");
  });

  it("keeps the catalogue's order, never by name or count", () => {
    expect(sortHostCategories([{ order: 3, code: "C" }, { order: 1, code: "A" }, { order: 1, code: "B" }]).map((c) => c.code)).toEqual(["A", "B", "C"]);
  });
});

describe("P2 · what «Pedir cotización» fills in from the celebration", () => {
  it("takes the event day in the celebration's zone, never the device's", () => {
    expect(eventDayOf("2027-03-14T19:00", "America/La_Paz")).toBe("2027-03-14");
    expect(eventDayOf("2027-03-14", "America/La_Paz")).toBe("2027-03-14");
    // 02:00 UTC on the 15th is still the 14th in La Paz (UTC-4).
    expect(eventDayOf("2027-03-15T02:00:00Z", "America/La_Paz")).toBe("2027-03-14");
    expect(eventDayOf("2027-03-15T02:00:00Z", "Asia/Tokyo")).toBe("2027-03-15");
    for (const value of ["", "mañana", 20270314, undefined, "2027-13-01"]) expect(eventDayOf(value, "America/La_Paz")).toBeUndefined();
  });

  it("counts the guests and their companions; no list means the host types it", () => {
    expect(approximateGuestCount({ total: 120, companions: 30 })).toBe(150);
    expect(approximateGuestCount({ total: 80 })).toBe(80);
    expect(approximateGuestCount({ total: 0, companions: 0 })).toBeUndefined();
    expect(approximateGuestCount(undefined)).toBeUndefined();
  });

  it("puts together date, city and guests, leaving out what it does not know", () => {
    expect(hostQuoteDefaults({ eventDate: "2027-03-14T19:00", timeZone: "America/La_Paz", city: "cochabamba", guests: { total: 100, companions: 20 } }))
      .toEqual({ eventDate: "2027-03-14", eventCity: "cochabamba", guestCount: 120 });
    expect(hostQuoteDefaults({ timeZone: "America/La_Paz", city: "Not A Slug" })).toEqual({});
  });
});

describe("P2 · hooks", () => {
  it("categories and search are public reads (no session sent)", async () => {
    const request = vi.fn(async (path: string, _options?: unknown) => (path.startsWith("/providers/categories")
      ? { items: [{ code: "MUSIC", slug: "musica", name: "Música", order: 2, count: 1 }, { code: "VENUE", slug: "salones", name: "Salones", order: 1, count: 3 }] }
      : { items: [{ listingId: "l1", providerSlug: "p", name: "X", category: "MUSIC", city: "La Paz", department: "La Paz", verified: true }], total: 13, page: 1, pageSize: 12 }));
    const client = { request } as unknown as ApiClient;
    const categories = renderHook(() => useHostProviderCategories(client, { city: "la-paz", eventType: "WEDDING" }), { wrapper: wrapper() });
    await waitFor(() => expect(categories.result.current.isSuccess).toBe(true));
    expect(categories.result.current.data?.map((c) => c.code)).toEqual(["VENUE", "MUSIC"]);
    const search = renderHook(() => useHostProviderSearch(client, { category: "MUSIC", city: "la-paz" }), { wrapper: wrapper() });
    await waitFor(() => expect(search.result.current.isSuccess).toBe(true));
    expect(search.result.current.hasNextPage).toBe(true);
    for (const call of request.mock.calls) expect(call[1]).toMatchObject({ auth: false });
  });

  it("«Mis cotizaciones» is signed in and follows nextCursor until null", async () => {
    const request = vi.fn(async (path: string, _options?: unknown) => (path.includes("cursor=") ? { items: [{ id: "q2" }], nextCursor: null } : { items: [{ id: "q1" }], nextCursor: "abc" }));
    const client = { request } as unknown as ApiClient;
    const { result } = renderHook(() => useMyQuotes(client), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(request.mock.calls[0]?.[1]).not.toMatchObject({ auth: false });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await result.current.fetchNextPage();
    await waitFor(() => expect(result.current.data?.pages.flatMap((page) => page.items.map((item) => item.id))).toEqual(["q1", "q2"]));
    expect(result.current.hasNextPage).toBe(false);
    expect(request.mock.calls[1]?.[0]).toBe("/providers/me/quotes?limit=20&cursor=abc");
  });
});

describe("V19 · «Destacados» for Inicio (only paid plans with a photo)", () => {
  const card = (slug: string | null, imageUrl?: string, sponsored = true) => ({ providerSlug: slug, sponsored, ...(imageUrl === undefined ? {} : { imageUrl }) });

  it("keeps the catalogue's order, drops cards without a photo (or a blank one) and repeats, and stops at the limit", () => {
    const cards = [card("a", "https://m/a.webp"), card("b"), card("c", "  "), card("a", "https://m/a2.webp"), card("d", "https://m/d.webp"), card("e", "https://m/e.webp")];
    expect(featuredWithPhoto(withSlug(cards)).map((item) => item.providerSlug)).toEqual(["a", "d", "e"]);
    expect(featuredWithPhoto(withSlug(cards), 2).map((item) => item.providerSlug)).toEqual(["a", "d"]);
    expect(featuredWithPhoto([])).toEqual([]);
  });

  it("shows only providers with a paid plan (sponsored: true): a free plan with a photo, or a card that does not say, stays out", () => {
    const cards = [card("pago", "https://m/p.webp"), card("gratis", "https://m/g.webp", false), { providerSlug: "sin-dato", imageUrl: "https://m/s.webp" }];
    expect(featuredWithPhoto(withSlug(cards)).map((item) => item.providerSlug)).toEqual(["pago"]);
  });

  it("drops a card without a slug (the contract allows null) or with one the sheet's route would not accept, so nothing opens /evento/proveedores/null", () => {
    const cards = [card(null, "https://m/n.webp"), card("", "https://m/e.webp"), card("Con Espacio", "https://m/x.webp"), card("bien-1", "https://m/b.webp")];
    expect(withSlug(cards).map((item) => item.providerSlug)).toEqual(["bien-1"]);
  });

  it("the page size is the caller's within the contract's 1..50; anything else is the default", () => {
    expect(new URLSearchParams(hostProvidersPath({ pageSize: 8 }).split("?")[1]).get("pageSize")).toBe("8");
    expect(new URLSearchParams(hostProvidersPath({ pageSize: 500 }).split("?")[1]).get("pageSize")).toBe("50");
    expect(new URLSearchParams(hostProvidersPath({ pageSize: 0 }).split("?")[1]).get("pageSize")).toBe("1");
    expect(new URLSearchParams(hostProvidersPath({ pageSize: 2.5 }).split("?")[1]).get("pageSize")).toBe("12");
    expect(new URLSearchParams(hostProvidersPath({}).split("?")[1]).get("pageSize")).toBe("12");
  });

  it("asks one public page in the city and gives back only the paid cards with a photo and a slug", async () => {
    const request = vi.fn().mockResolvedValue({ items: [card("a", "https://m/a.webp"), card("b"), card(null, "https://m/n.webp"), card("f", "https://m/f.webp", false)], total: 4, page: 1, pageSize: 12 });
    const client = { request } as unknown as ApiClient;
    const { result } = renderHook(() => useHostFeaturedProviders(client, { city: "cochabamba", eventType: "WEDDING", locale: "es-BO" }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data?.map((item) => item.providerSlug)).toEqual(["a"]));
    expect(result.current.widened).toBe(false);
    expect(request.mock.calls[0]?.[0]).toBe("/providers?view=host&groupBy=provider&city=cochabamba&eventType=WEDDING&locale=es-BO&page=1&pageSize=12");
    expect(request.mock.calls[0]?.[1]).toMatchObject({ auth: false });
  });

  it("when the city has no «Destacados», asks the whole country; when the country has none either, the row gets nothing", async () => {
    const request = vi.fn((path: string) => Promise.resolve(path.includes("city=") ? { items: [card("gratis", "https://m/g.webp", false)], total: 1, page: 1, pageSize: 12 } : { items: [card("pais", "https://m/p.webp")], total: 1, page: 1, pageSize: 12 }));
    const { result } = renderHook(() => useHostFeaturedProviders({ request } as unknown as ApiClient, { city: "sucre", eventType: "WEDDING", locale: "es-BO" }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data?.map((item) => item.providerSlug)).toEqual(["pais"]));
    // The screen names their categories from the country's list when the row widened.
    expect(result.current.widened).toBe(true);
    expect(request.mock.calls.map((call) => call[0])).toEqual([
      "/providers?view=host&groupBy=provider&city=sucre&eventType=WEDDING&locale=es-BO&page=1&pageSize=12",
      "/providers?view=host&groupBy=provider&eventType=WEDDING&locale=es-BO&page=1&pageSize=12"
    ]);

    const none = vi.fn().mockResolvedValue({ items: [card("gratis", "https://m/g.webp", false)], total: 1, page: 1, pageSize: 12 });
    const empty = renderHook(() => useHostFeaturedProviders({ request: none } as unknown as ApiClient, { city: "sucre", eventType: "WEDDING", locale: "es-BO" }), { wrapper: wrapper() });
    await waitFor(() => expect(none).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(empty.result.current.data).toEqual([]));
  });

  it("the full list drops a card without a slug too", async () => {
    const request = vi.fn().mockResolvedValue({ items: [card(null, "https://m/n.webp"), card("bien", "https://m/b.webp", false)], total: 2, page: 1, pageSize: 12 });
    const { result } = renderHook(() => useHostProviderSearch({ request } as unknown as ApiClient, { city: "sucre" }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data?.pages[0]?.items.map((item) => item.providerSlug)).toEqual(["bien"]));
  });

  it("asks nothing while disabled (the row waits for the categories to know its scope)", () => {
    const request = vi.fn();
    renderHook(() => useHostFeaturedProviders({ request } as unknown as ApiClient, {}, false), { wrapper: wrapper() });
    expect(request).not.toHaveBeenCalled();
  });
});
