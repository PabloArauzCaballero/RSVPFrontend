import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import { retryTransient } from "../policy.js";
import {
  marketplaceCategoriesPath, marketplaceSearchPath, sortMarketplaceCategories,
  type MarketplaceCategory, type MarketplacePage, type MarketplaceQuery
} from "./marketplace.js";

/**
 * Guest marketplace reads for the app («Proveedores para mi evento»). Same paths as the public site (`marketplaceCategoriesPath`,
 * `marketplaceSearchPath`): one place builds the query, so web and app ask the catalogue the same thing. Both are public reads and send nothing of the guest.
 * The catalogue answers 404 MARKETPLACE_DISABLED while its own switch is off; that is a final answer, never retried.
 */

type CategoriesQuery = Pick<MarketplaceQuery, "city" | "eventType"> & { readonly locale?: string };

/** GET /providers/categories?view=marketplace: only categories with providers, in the order of the event type. */
export function useMarketplaceCategories(client: ApiClient, query: CategoriesQuery, enabled = true) {
  const path = marketplaceCategoriesPath(query);
  return useQuery({
    queryKey: ["providers", "marketplace", "categories", path] as const,
    queryFn: async ({ signal }) => sortMarketplaceCategories((await client.request<{ readonly items?: readonly MarketplaceCategory[] }>(path, { auth: false, signal })).items ?? []),
    placeholderData: keepPreviousData, staleTime: 60_000, retry: retryTransient, enabled
  });
}

/** GET /providers?view=marketplace&groupBy=provider, page after page: `pages` keeps the catalogue's own order (featured first by its ranking). */
export function useMarketplaceSearch(client: ApiClient, query: Omit<MarketplaceQuery, "page">, enabled = true) {
  const base = marketplaceSearchPath(query);
  return useInfiniteQuery({
    queryKey: ["providers", "marketplace", "search", base] as const,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => client.request<MarketplacePage>(marketplaceSearchPath({ ...query, page: pageParam }), { auth: false, signal }),
    getNextPageParam: (last) => (last.page * (last.pageSize || 1) < last.total && last.items.length > 0 ? last.page + 1 : undefined),
    // A filter or category change keeps the list on screen until the new one arrives: the row and the filters never unmount mid-gesture.
    placeholderData: keepPreviousData, staleTime: 60_000, retry: retryTransient, enabled
  });
}
