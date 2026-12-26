import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "@rsvp/api-client";
import {
  arrangeGifts, effectivePrice, giftCatalogPath, isGiftVersionConflict, moveGift, moveShownGift, publicGiftPhotoUrl, quantityFloor, quickAddEntry, removalNeedsConfirmation, reservedUnits,
  useAddGift, useGiftCatalog, useGiftList, useGiftPhotos, useOrderGifts, useRemoveGiftItem, useUpdateGiftItem, type GiftItem
} from "../src/index.js";

const bob = (amountMinor: number) => ({ amountMinor, currency: "BOB" });
const gift = (id: string, over: Partial<GiftItem> = {}): GiftItem => ({ id, listId: "l", celebrationId: "c-1", title: id, price: bob(10_000), source: "CATALOGED", status: "AVAILABLE", version: 1, createdAt: "2026-12-01T00:00:00Z", ...over });
const failure = (status: number, code: string, extra: Record<string, unknown> = {}) => new ApiError(status, "c", { title: "x", status, code, ...extra } as never);

interface Seen { readonly method: string; readonly path: string; readonly body: unknown }
function harness(respond: (seen: Seen) => { readonly status?: number; readonly body?: unknown }) {
  const calls: Seen[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const seen: Seen = { method: init?.method ?? "GET", path: `${url.pathname}${url.search}`, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(seen);
    const { status = 200, body = {} } = respond(seen);
    return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json" } });
  }) as unknown as typeof fetch;
  const client = createApiClient({ baseUrl: "http://gw.test", fetchFn, refreshSession: { refresh: async () => { throw new Error("no refresh"); } }, tokenStore: { getAccessToken: async () => "session", getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return { client, calls, wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider> };
}

describe("D-11 · a gift without a price", () => {
  it("has no price at all, never Bs 0; a real 0 and an older server keep theirs", () => {
    expect(effectivePrice(gift("a", { price: bob(0), priceKnown: false }))).toBeNull();
    expect(effectivePrice(gift("a", { price: bob(0), priceKnown: true }))).toEqual(bob(0));
    expect(effectivePrice(gift("a"))).toEqual(bob(10_000));
  });
  it("shows with every filter but the maximum price: nobody knows whether it fits", () => {
    const items = [gift("priced"), gift("open", { source: "EXTERNAL", price: bob(0), priceKnown: false })];
    expect(arrangeGifts(items, { source: "all", onlyAvailable: true }).items.map((item) => item.id)).toEqual(["priced", "open"]);
    expect(arrangeGifts(items, { source: "all", onlyAvailable: false, maxMinor: 50_000 }).items.map((item) => item.id)).toEqual(["priced"]);
  });
});

describe("D-11 · the hosts' order reaches the guest", () => {
  it("keeps the order of the server and says whether the two headings are still true", () => {
    const [a, b, c] = [gift("a"), gift("b", { source: "EXTERNAL" }), gift("c")];
    const mixed = arrangeGifts([a, b, c], { source: "all", onlyAvailable: false });
    expect(mixed.items.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(mixed.grouped).toBe(false);
    const partnersFirst = arrangeGifts([a, c, b], { source: "all", onlyAvailable: false });
    expect(partnersFirst).toMatchObject({ grouped: true });
    expect([...partnersFirst.partner, ...partnersFirst.other]).toEqual(partnersFirst.items);
    expect(arrangeGifts([], { source: "all", onlyAvailable: false }).grouped).toBe(true);
  });
  it("moves one gift a step, to an end or to a place, and never outside the list", () => {
    const ids = ["a", "b", "c", "d"];
    expect(moveGift(ids, "c", "up")).toEqual(["a", "c", "b", "d"]);
    expect(moveGift(ids, "b", "down")).toEqual(["a", "c", "b", "d"]);
    expect(moveGift(ids, "d", "first")).toEqual(["d", "a", "b", "c"]);
    expect(moveGift(ids, "a", "last")).toEqual(["b", "c", "d", "a"]);
    expect(moveGift(ids, "a", 3)).toEqual(["b", "c", "a", "d"]);
    expect(moveGift(ids, "a", 99)).toEqual(["b", "c", "d", "a"]);
    for (const [id, move] of [["a", "up"], ["d", "down"], ["b", 2], ["gone", "first"]] as const) expect(moveGift(ids, id, move)).toBe(ids);
  });
});

describe("D-11 · a «No disponible» gift in the middle", () => {
  it("is not a step: one tap moves past it, and it keeps its slot", () => {
    const items = [gift("primero"), gift("medio"), gift("ido", { availability: "UNAVAILABLE" }), gift("último")];
    expect(moveShownGift(items, "último", "up")).toEqual(["primero", "último", "ido", "medio"]);
    expect(moveShownGift(items, "último", "first")).toEqual(["último", "primero", "ido", "medio"]);
    expect(moveShownGift(items, "último", "last")).toEqual(["primero", "medio", "ido", "último"]);
    expect(moveShownGift(items, "ido", "up")).toEqual(["primero", "medio", "ido", "último"]);
  });
});

describe("D-11 · adding from the catalog", () => {
  it("asks only for what the contract knows, trims the text and leaves the default sort out", () => {
    expect(giftCatalogPath({ locale: "pt-BR" })).toBe("/listings/gift-catalog?locale=es-BO");
    expect(giftCatalogPath({ q: "  olla ", category: "HOME", idea: "COOKWARE", city: "la-paz", minPriceMinor: 0, maxPriceMinor: 20_000, sort: "price_asc", limit: 3, locale: "en-US" }, "next"))
      .toBe("/listings/gift-catalog?q=olla&category=HOME&idea=COOKWARE&city=la-paz&minPriceMinor=0&maxPriceMinor=20000&sort=price_asc&limit=3&locale=en-US&cursor=next");
    expect(giftCatalogPath({ sort: "recommended", ids: ["l-1", "l-2"], locale: "es-BO" })).toBe("/listings/gift-catalog?ids=l-1%2Cl-2&locale=es-BO");
    expect(new URLSearchParams(giftCatalogPath({ q: "x".repeat(200), locale: "es-BO" }).split("?")[1]).get("q")).toHaveLength(80);
  });
  it("one tap: one unit, the first version in stock, and the idea it was found under", () => {
    const product = { listingId: "l-1", giftIdeas: ["COOKWARE", "KITCHEN"], variants: [{ id: "out", label: "S", price: { amountMinor: 1, currency: "BOB" as const }, stock: "OUT_OF_STOCK" as const }, { id: "ok", label: "M", price: { amountMinor: 1, currency: "BOB" as const }, stock: "AVAILABLE" as const }] };
    expect(quickAddEntry(product)).toEqual({ productListingId: "l-1", giftIdeaCode: "COOKWARE", variantCode: "ok", quantity: 1, groupGiftEnabled: false });
    expect(quickAddEntry(product, "KITCHEN").giftIdeaCode).toBe("KITCHEN");
    expect(quickAddEntry(product, "TRAVEL").giftIdeaCode).toBe("COOKWARE");
    expect(quickAddEntry({ listingId: "l-2", giftIdeas: [], variants: [] })).toEqual({ productListingId: "l-2", quantity: 1, groupGiftEnabled: false });
  });
  it("reads page after page with the cursor and never the session", async () => {
    const h = harness((seen) => ({ body: seen.path.includes("cursor=p2") ? { items: [{ listingId: "b" }], total: 2, nextCursor: null } : { items: [{ listingId: "a" }], total: 2, nextCursor: "p2" } }));
    const view = renderHook(() => useGiftCatalog(h.client, { q: "olla", locale: "es-BO" }), { wrapper: h.wrapper });
    await waitFor(() => expect(view.result.current.hasNextPage).toBe(true));
    await act(async () => { await view.result.current.fetchNextPage(); });
    await waitFor(() => expect(view.result.current.data?.pages.flatMap((page) => page.items)).toHaveLength(2));
    expect(view.result.current.hasNextPage).toBe(false);
  });
});

describe("D-11 · edit, remove and order", () => {
  it("reads the numbers of a refusal and ignores any other failure", () => {
    expect(removalNeedsConfirmation(failure(409, "GIFT_HAS_RESERVATIONS", { activeReservations: 2 }))).toBe(2);
    expect(removalNeedsConfirmation(failure(409, "GIFT_HAS_RESERVATIONS"))).toBe(0);
    expect(removalNeedsConfirmation(failure(403, "HOST_REQUIRED"))).toBeUndefined();
    expect(quantityFloor(failure(409, "QUANTITY_BELOW_RESERVED", { reservedUnits: 3 }))).toBe(3);
    expect(quantityFloor(new Error("net"))).toBeUndefined();
    expect(isGiftVersionConflict(failure(409, "GIFT_VERSION_CONFLICT"))).toBe(true);
    expect(isGiftVersionConflict(failure(409, "GIFT_ORDER_CONFLICT"))).toBe(true);
    expect(isGiftVersionConflict(failure(409, "GIFT_HAS_RESERVATIONS"))).toBe(false);
    expect(reservedUnits({ unitsReserved: 2 })).toBe(2);
    expect(reservedUnits({})).toBe(0);
    expect(publicGiftPhotoUrl("https://api.test/", "a-1")).toBe("https://api.test/media/public/assets/a-1/medium");
  });
  it("sends the confirmation only when the host gave it, and the version with every edit", async () => {
    const h = harness((seen) => (seen.method === "DELETE" ? { status: 204 } : { body: gift("g-1") }));
    const view = renderHook(() => ({ remove: useRemoveGiftItem(h.client, "c-1"), update: useUpdateGiftItem(h.client, "c-1") }), { wrapper: h.wrapper });
    await act(async () => { await view.result.current.remove.mutateAsync({ giftItemId: "g-1" }); });
    await act(async () => { await view.result.current.remove.mutateAsync({ giftItemId: "g-1", cancelReservations: true }); });
    await act(async () => { await view.result.current.update.mutateAsync({ giftItemId: "g-1", patch: { version: 4, quantity: 2 } }); });
    expect(h.calls.map((call) => `${call.method} ${call.path}`)).toEqual(["DELETE /gifts/celebrations/c-1/items/g-1", "DELETE /gifts/celebrations/c-1/items/g-1?cancelReservations=true", "PATCH /gifts/celebrations/c-1/items/g-1"]);
    expect(h.calls[2]?.body).toEqual({ version: 4, quantity: 2 });
  });
  it("a removal answers without waiting for the list: its screen says it before the refreshed list drops the gift", async () => {
    let reads = 0;
    const h = harness((seen) => { if (seen.method === "DELETE") return { status: 204 }; reads += 1; return { body: { items: [gift("a")], partnerPriorityEnabled: true, nextCursor: null } }; });
    const slow = { ...h.client, request: ((path: string, options?: { readonly method?: string }) => (options?.method !== "DELETE" && reads > 0 ? new Promise(() => undefined) : h.client.request(path, options as never))) as typeof h.client.request };
    const view = renderHook(() => ({ list: useGiftList(slow, "c-1"), remove: useRemoveGiftItem(slow, "c-1") }), { wrapper: h.wrapper });
    await waitFor(() => expect(view.result.current.list.isSuccess).toBe(true));
    const done = vi.fn();
    act(() => { view.result.current.remove.mutate({ giftItemId: "a" }, { onSuccess: done }); });
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  });
  it("without network a tap fails at once instead of waiting in silence for the connection", async () => {
    const h = harness(() => { throw new TypeError("Failed to fetch"); });
    const view = renderHook(() => useAddGift(h.client, "c-1"), { wrapper: h.wrapper });
    onlineManager.setOnline(false);
    try {
      act(() => { view.result.current.mutate({ input: { source: "EXTERNAL", title: "Cena" }, idempotencyKey: "k" }); });
      await waitFor(() => expect(view.result.current.isError).toBe(true));
      expect(view.result.current.isPaused).toBe(false);
    } finally { onlineManager.setOnline(true); }
  });
  it("the order moves on the screen at once, and goes back when somebody else ordered first", async () => {
    let conflict = false;
    let server = [gift("a"), gift("b")];
    const h = harness((seen) => {
      if (seen.method !== "PUT") return { body: { items: server, partnerPriorityEnabled: true, orderVersion: 7, nextCursor: null } };
      if (conflict) return { status: 409, body: { title: "x", status: 409, code: "GIFT_ORDER_CONFLICT", orderVersion: 9 } };
      server = [...server].reverse();
      return { body: { itemIds: ["b", "a"], orderVersion: 8 } };
    });
    const view = renderHook(() => ({ list: useGiftList(h.client, "c-1"), order: useOrderGifts(h.client, "c-1") }), { wrapper: h.wrapper });
    const ids = () => view.result.current.list.data?.items.map((item) => item.id);
    await waitFor(() => expect(ids()).toEqual(["a", "b"]));
    await act(async () => { await view.result.current.order.mutateAsync({ itemIds: ["b", "a"], orderVersion: 7 }); });
    await waitFor(() => expect(ids()).toEqual(["b", "a"]));
    expect(h.calls.find((call) => call.method === "PUT")).toMatchObject({ path: "/gifts/celebrations/c-1/gift-list/order", body: { itemIds: ["b", "a"], orderVersion: 7 } });
    conflict = true;
    await act(async () => { await expect(view.result.current.order.mutateAsync({ itemIds: ["a", "b"], orderVersion: 8 })).rejects.toMatchObject({ status: 409 }); });
    await waitFor(() => expect(ids()).toEqual(["b", "a"]));
  });
});

describe("AN-4 · the photos of a list are read together", () => {
  const id = (n: number) => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;
  const answer = ({ path }: Seen) => {
    const ids = new URL(path, "http://x").searchParams.get("ids")?.split(",") ?? [];
    return { body: { items: ids.filter((entry) => entry !== id(3)).map((entry) => ({ listingId: entry, photo: { thumb: `https://img.test/${entry}`, card: "https://img.test/card", altText: null } })), total: ids.length, nextCursor: null } };
  };

  it("asks 48 products per request, not one request per product, and nothing for the host's own gifts", async () => {
    const h = harness(answer);
    const wanted = [null, undefined, ...Array.from({ length: 60 }, (_unused, n) => id(n)), id(1)];
    const view = renderHook(({ ids }) => useGiftPhotos(h.client, ids, "es-BO"), { wrapper: h.wrapper, initialProps: { ids: wanted } });
    await waitFor(() => expect(view.result.current.size).toBe(60));
    expect(h.calls).toHaveLength(2);
    expect(h.calls.every((call) => new URL(call.path, "http://x").searchParams.get("ids")!.split(",").length <= 48)).toBe(true);
    expect(view.result.current.get(id(59))).toBe(`https://img.test/${id(59)}`);
    // A product the catalog no longer offers: known to have no photo here, so its row can ask for its own sheet.
    expect(view.result.current.get(id(3))).toBeNull();
    // Moving a gift changes the order of the list, not what has to be read.
    view.rerender({ ids: [...wanted].reverse() });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(h.calls).toHaveLength(2);
  });

  it("does not stay waiting when the server refuses: every product is known to have no photo here", async () => {
    const h = harness(() => ({ status: 422, body: { status: 422, code: "INVALID_QUERY" } }));
    const view = renderHook(() => useGiftPhotos(h.client, [id(1), id(2)], "es-BO"), { wrapper: h.wrapper });
    await waitFor(() => expect([...view.result.current.values()]).toEqual([null, null]));
  });

  it("asks nothing for an empty list", () => {
    const h = harness(answer);
    const view = renderHook(() => useGiftPhotos(h.client, [null], "es-BO"), { wrapper: h.wrapper });
    expect(view.result.current.size).toBe(0);
    expect(h.calls).toHaveLength(0);
  });
});
