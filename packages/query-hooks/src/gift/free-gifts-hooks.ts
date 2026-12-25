"use client";
import { useMemo } from "react";
import { keepPreviousData, useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import { invalidation } from "../invalidation.js";
import { queryKeys } from "../keys.js";
import { answerNow, retryTransient } from "../policy.js";
import { giftApi } from "./api.js";
import { GIFT_CATALOG_IDS_MAX, giftCatalogPath, type GiftCatalogPage, type GiftCatalogQuery, type GiftItemPatch } from "./free-gifts.js";
import type { GiftItemList } from "./types.js";

// A client module on purpose, like assistant-hooks.ts: seo-web's server components import this barrel.
const refetchList = (queryClient: ReturnType<typeof useQueryClient>, celebrationId: string) => Promise.all(invalidation.giftReservationChanged(celebrationId).map((queryKey) => queryClient.invalidateQueries({ queryKey })));

const catalogKey = (query: GiftCatalogQuery) => ["providers", "gift-catalog", giftCatalogPath(query)] as const;

/** Every product a gift can be, page by page. While a new filter loads the products of the last one stay, so the screen never goes blank between two taps. */
export function useGiftCatalog(client: ApiClient, query: GiftCatalogQuery, enabled = true) {
  return useInfiniteQuery({
    queryKey: catalogKey(query),
    queryFn: ({ pageParam, signal }) => client.request<GiftCatalogPage>(giftCatalogPath(query, pageParam), { auth: false, signal }),
    initialPageParam: null as string | null, getNextPageParam: (page) => page.nextCursor,
    // `answerNow` turns the reconnection read off, and a search that failed without network has to come back by itself.
    ...answerNow, refetchOnReconnect: true, placeholderData: keepPreviousData, staleTime: 30_000, gcTime: 5 * 60_000, retry: retryTransient, enabled
  });
}

/** The card of one product already on the list (its versions and their stock), or null when it cannot be a gift now. */
export function useGiftCatalogProduct(client: ApiClient, listingId: string | null | undefined, locale: string) {
  const query = { ids: [listingId ?? ""], limit: 1, locale };
  return useQuery({
    queryKey: [...catalogKey(query), "one"] as const,
    queryFn: async ({ signal }) => (await client.request<GiftCatalogPage>(giftCatalogPath(query), { auth: false, signal })).items[0] ?? null,
    staleTime: 30_000, gcTime: 5 * 60_000, retry: retryTransient, enabled: Boolean(listingId)
  });
}

/** What is known of the photo of a partner's product: its address, `null` (it has none here) or still `undefined` (being read). */
export type GiftPhotos = ReadonlyMap<string, string | null>;

/**
 * AN-4 · the photos of the partner products of a list, `GIFT_CATALOG_IDS_MAX` per request instead of one request per product. The ids travel in
 * their own order, so moving a gift asks nothing. A product that cannot be a gift now is not in the answer: it is `null`, like all of them when the
 * read fails, and the row that shows it can still ask for its own.
 */
export function useGiftPhotos(client: ApiClient, listingIds: readonly (string | null | undefined)[], locale: string): GiftPhotos {
  const wanted = [...new Set(listingIds.filter((id): id is string => Boolean(id)))].sort().join(",");
  const groups = useMemo(() => {
    const ids = wanted ? wanted.split(",") : [];
    return Array.from({ length: Math.ceil(ids.length / GIFT_CATALOG_IDS_MAX) }, (_unused, index) => ids.slice(index * GIFT_CATALOG_IDS_MAX, (index + 1) * GIFT_CATALOG_IDS_MAX));
  }, [wanted]);
  return useQueries({
    queries: groups.map((ids) => ({
      queryKey: ["providers", "gift-photos", ids.join(","), locale] as const,
      queryFn: async ({ signal }: { readonly signal: AbortSignal }): Promise<readonly (readonly [string, string | null])[]> => {
        const page = await client.request<GiftCatalogPage>(giftCatalogPath({ ids, limit: GIFT_CATALOG_IDS_MAX, locale }), { auth: false, signal });
        const found = new Map(page.items.map((product) => [product.listingId, product.photo?.thumb ?? null]));
        return ids.map((id) => [id, found.get(id) ?? null] as const);
      },
      staleTime: 5 * 60_000, gcTime: 30 * 60_000, retry: false
    })),
    combine: useMemo(() => (results: readonly { readonly data?: readonly (readonly [string, string | null])[] | undefined; readonly isError: boolean }[]): GiftPhotos =>
      new Map(results.flatMap((result, index) => result.data ?? (result.isError ? (groups[index] ?? []).map((id) => [id, null] as const) : []))), [groups])
  });
}

/** Saves what changed of one gift. The list is read again after every answer: a conflict needs the version somebody else saved. */
export function useUpdateGiftItem(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    ...answerNow,
    mutationFn: ({ giftItemId, patch }: { readonly giftItemId: string; readonly patch: GiftItemPatch }) => giftApi(client).update(celebrationId, giftItemId, patch),
    onSettled: () => { void refetchList(queryClient, celebrationId); }
  });
}

/**
 * Saves the order of the list. The rows move at once and go back if the server refuses (somebody else ordered it first: the list is read again).
 * `itemIds` is the whole list, in the order the host wants it.
 */
export function useOrderGifts(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  const key = [...queryKeys.gift.list(celebrationId), "host"] as const;
  return useMutation({
    ...answerNow,
    mutationFn: ({ itemIds, orderVersion }: { readonly itemIds: readonly string[]; readonly orderVersion: number }) => giftApi(client).putOrder(celebrationId, { itemIds: [...itemIds], orderVersion }),
    onMutate: async ({ itemIds }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<GiftItemList>(key);
      if (before) {
        const place = new Map(itemIds.map((id, index) => [id, index]));
        queryClient.setQueryData<GiftItemList>(key, { ...before, items: [...before.items].sort((a, b) => (place.get(a.id) ?? itemIds.length) - (place.get(b.id) ?? itemIds.length)) });
      }
      return { before };
    },
    onSuccess: (order) => { queryClient.setQueryData<GiftItemList>(key, (list) => (list ? { ...list, orderVersion: order.orderVersion } : list)); },
    onError: (_error, _input, context) => { if (context?.before) queryClient.setQueryData(key, context.before); },
    onSettled: () => { void refetchList(queryClient, celebrationId); }
  });
}
