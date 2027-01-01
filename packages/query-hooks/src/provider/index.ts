import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import { providerService } from "./api.js";
import type { UpdateProviderInput, DocumentInput, MicrositeInput, Availability, BookingRequestInput, BookingStatus, CreateListingInput, LeadConfig, QuoteInput, RegisterProviderInput } from "./types.js";
export * from "./types.js";
export { BOOKINGS_PAGE_SIZE, providerService } from "./api.js";
import { cachePolicy, retryTransient } from "../policy.js";
import { providerSearchPath, type DirectoryQuery } from "./directory.js";
import { queryKeys } from "../keys.js";
import { invalidation } from "../invalidation.js";
import { providerApi } from "../domains.js";
import type { LeadFilters } from "./lead-report.js";

const refetchAll = (queryClient: ReturnType<typeof useQueryClient>, keys: readonly (readonly unknown[])[]) => Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));

export function useProviders<T>(client: ApiClient, query: Record<string, string | undefined> = {}) {
  const search = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => entry[1] !== undefined)).toString();
  return useQuery({ queryKey: queryKeys.provider.search(search), queryFn: () => providerApi(client).get("/providers", { query: query as never, auth: false }) as Promise<T>, ...cachePolicy.provider });
}
export function useProviderCalendar<T>(client: ApiClient, providerId: string) {
  return useQuery({ queryKey: queryKeys.provider.calendar(providerId), queryFn: () => providerApi(client).get("/providers/{providerId}/calendar", { path: { providerId }, auth: false }) as Promise<T>, ...cachePolicy.provider, enabled: Boolean(providerId) });
}
export function useRegisterProvider<TResponse, TInput>(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: TInput) => providerApi(client).post("/providers", { body: input as never }) as Promise<TResponse>, onSuccess: () => refetchAll(queryClient, invalidation.providerChanged()) });
}
export function useVerifyProvider<TResponse>(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (providerId: string) => providerApi(client).post("/providers/{providerId}/verify", { path: { providerId } }) as Promise<TResponse>, onSuccess: () => refetchAll(queryClient, invalidation.providerChanged()) });
}
export function useCreateListing<TResponse, TInput>(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: TInput) => providerApi(client).post("/providers/{providerId}/listings", { path: { providerId }, body: input as never }) as Promise<TResponse>, onSuccess: () => refetchAll(queryClient, invalidation.providerChanged()) });
}
export function useRequestQuote<TResponse, TInput>(client: ApiClient, providerId: string) {
  return useMutation({ mutationFn: (input: TInput) => providerApi(client).post("/providers/{providerId}/quotes", { path: { providerId }, body: input as never }) as Promise<TResponse> });
}
export function useRequestBooking<TResponse, TInput>(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: TInput) => providerApi(client).post("/providers/{providerId}/bookings", { path: { providerId }, body: input as never }) as Promise<TResponse>, onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.provider.calendar(providerId) }) });
}

// ---- Typed provider flows (F26 quotes and schedule, F28 portal, F23 listing picker). Contract: provider-catalog 2.0.0. ----
const P = (providerId: string, ...rest: readonly unknown[]) => ["providers", providerId, ...rest] as const;
const live = { staleTime: 15_000, gcTime: 5 * 60_000 } as const;

export function useListingSearch(client: ApiClient, q: string, locale = "es-BO") {
  return useQuery({ queryKey: ["providers", "listing-search", q, locale] as const, queryFn: () => providerService(client).searchListings(q, locale), staleTime: 30_000, enabled: q.trim().length >= 2 || q === "" });
}

/** Public catalog metadata, shared by gift cards and cached across the list and detail page. Never sends the guest credential. */
export function usePublicListing(client: ApiClient, listingId: string | undefined) {
  const service = providerService(client);
  const cache = { staleTime: 5 * 60_000, retry: false } as const;
  const listing = useQuery({
    queryKey: ["providers", "public-listing", listingId],
    queryFn: () => service.publicListing(listingId ?? ""),
    enabled: Boolean(listingId),
    ...cache
  });
  const summary = listing.data;
  // An explicit empty array means the listing has no usable destination.
  const lookupDirectory = !listing.isError && summary?.id === listingId && summary?.published &&
    summary.providerStatus === "VERIFIED" && summary.destinationTypes === undefined;
  const providerId = lookupDirectory ? summary.providerId : undefined;
  const directory = useQuery({
    queryKey: ["providers", "public-directory-offers", providerId],
    queryFn: () => service.publicDirectoryOffers(providerId ?? ""),
    enabled: Boolean(providerId),
    ...cache
  });
  const offer = directory.isError ? undefined : directory.data?.find((card) => card.listingId === listingId);
  if (!summary || !lookupDirectory || !Array.isArray(offer?.destinations)) return listing;
  // The older PRODUCT_PAGE redirect can reject the gift surface context. The detail endpoint confirms that capability.
  const destinationTypes = offer.destinations.filter((destination) => destination !== "PRODUCT_PAGE");
  return { ...listing, data: { ...summary, destinationTypes } };
}

/** M23 · product categories (and the ones shared by both offer types), named in `locale`. */
export function useProductCategories(client: ApiClient, locale: string) {
  return useQuery({ queryKey: ["providers", "product-categories", locale] as const, queryFn: () => providerService(client).productCategories(locale), ...cachePolicy.provider });
}
export function useOfferCategories(client: ApiClient, locale: string) {
  return useQuery({ queryKey: ["providers", "offer-categories", locale] as const, queryFn: () => providerService(client).categories(locale), ...cachePolicy.provider });
}
export function useMonthCalendar(client: ApiClient, providerId: string | undefined, month: string) {
  return useQuery({ queryKey: P(providerId ?? "", "calendar", month), queryFn: () => providerService(client).calendar(providerId ?? "", month), ...live, enabled: Boolean(providerId) });
}
export function useQuote(client: ApiClient, providerId: string, locale: string) {
  return useMutation({ mutationFn: (input: QuoteInput) => providerService(client).requestQuote(providerId, input, locale) });
}
export function useBookDate(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: BookingRequestInput) => providerService(client).requestBooking(providerId, input), onSettled: () => queryClient.invalidateQueries({ queryKey: P(providerId, "calendar") }) });
}
export function useRegisterProviderAccount(client: ApiClient) {
  return useMutation({ mutationFn: (input: RegisterProviderInput) => providerService(client).register(input) });
}
export function useProviderProfile(client: ApiClient, providerId: string | undefined) {
  return useQuery({ queryKey: P(providerId ?? "", "profile"), queryFn: () => providerService(client).get(providerId ?? ""), ...live, enabled: Boolean(providerId) });
}
export function useSubmitProvider(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: () => providerService(client).submit(providerId), onSuccess: () => queryClient.invalidateQueries({ queryKey: P(providerId) }) });
}
export function useOwnListings(client: ApiClient, providerId: string | undefined, locale: string) {
  return useQuery({ queryKey: P(providerId ?? "", "listings", locale), queryFn: () => providerService(client).ownListings(providerId ?? "", locale), ...live, enabled: Boolean(providerId) });
}
export function useCreateOwnListing(client: ApiClient, providerId: string, locale: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: CreateListingInput) => providerService(client).createListing(providerId, input, locale), onSuccess: () => queryClient.invalidateQueries({ queryKey: P(providerId, "listings") }) });
}
export function usePublishListing(client: ApiClient, providerId: string, locale: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (listingId: string) => providerService(client).publishListing(providerId, listingId, locale), onSuccess: () => queryClient.invalidateQueries({ queryKey: P(providerId, "listings") }) });
}
/** PATCH /providers/{id}: the owner renames the business; the cached profile is replaced by the answer. */
export function useUpdateProvider(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: UpdateProviderInput) => providerService(client).update(providerId, input), onSuccess: (saved) => { queryClient.setQueryData(P(providerId, "profile"), saved); void queryClient.invalidateQueries({ queryKey: ["providers", "mine"] }); } });
}
export function useLeads(client: ApiClient, providerId: string | undefined) {
  return useQuery({ queryKey: P(providerId ?? "", "leads"), queryFn: () => providerService(client).leads(providerId ?? ""), ...live, enabled: Boolean(providerId) });
}
export const LEADS_PAGE_SIZE = 50;
/** Leads in pages of 50 (`limit`/`offset`, the server allows up to 200); `total` tells whether there is another page. */
export function useInfiniteLeads(client: ApiClient, providerId: string | undefined, filters: LeadFilters = {}) {
  return useInfiniteQuery({
    queryKey: P(providerId ?? "", "leads", "pages", filters.month ?? "", filters.listingId ?? "", filters.destination ?? "", filters.locale ?? ""), initialPageParam: 0, ...live, enabled: Boolean(providerId),
    /** A filter change keeps the previous list on screen until the new one arrives, so the filters never lose focus behind a skeleton. */
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam }) => providerService(client).leads(providerId ?? "", LEADS_PAGE_SIZE, pageParam, filters),
    getNextPageParam: (last, pages) => { const loaded = pages.reduce((sum, page) => sum + page.items.length, 0); return last.items.length === LEADS_PAGE_SIZE && (last.total === undefined || loaded < last.total) ? loaded : undefined; }
  });
}
export const QUOTES_PAGE_SIZE = 20;
/** B11 · The provider's quote inbox, newest first, page by page (keyset cursor). */
export function useInfiniteProviderQuotes(client: ApiClient, providerId: string | undefined) {
  return useInfiniteQuery({
    queryKey: P(providerId ?? "", "quotes", "pages"), initialPageParam: undefined as string | undefined, ...live, enabled: Boolean(providerId),
    queryFn: ({ pageParam }) => providerService(client).quotes(providerId ?? "", QUOTES_PAGE_SIZE, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined
  });
}
/** One quote request with the requester's contact; loaded only when the provider opens it. */
export function useProviderQuote(client: ApiClient, providerId: string | undefined, quoteId: string | undefined) {
  return useQuery({ queryKey: P(providerId ?? "", "quotes", quoteId ?? ""), queryFn: () => providerService(client).quote(providerId ?? "", quoteId ?? ""), ...live, enabled: Boolean(providerId && quoteId) });
}
export function useMetrics(client: ApiClient, providerId: string | undefined, from: string, to: string, groupBy?: string) {
  return useQuery({ queryKey: P(providerId ?? "", "metrics", from, to, groupBy ?? ""), queryFn: () => providerService(client).metrics(providerId ?? "", from, to, groupBy), ...live, enabled: Boolean(providerId) });
}
export function useAvailability(client: ApiClient, providerId: string | undefined) {
  return useQuery({ queryKey: P(providerId ?? "", "availability"), queryFn: () => providerService(client).availability(providerId ?? ""), ...live, enabled: Boolean(providerId) });
}
export function useSetAvailability(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: Pick<Availability, "capacityPerDay" | "rules" | "blackouts">) => providerService(client).setAvailability(providerId, input as never), onSuccess: () => queryClient.invalidateQueries({ queryKey: P(providerId) }) });
}
/** The owner's bookings in keyset pages of 50: `hasNextPage` follows the server's `nextCursor` (L4: the catalog no longer cuts at 200 in silence). */
export function useProviderBookings(client: ApiClient, providerId: string | undefined, status?: BookingStatus) {
  return useInfiniteQuery({
    queryKey: P(providerId ?? "", "bookings", status ?? "all"), initialPageParam: undefined as string | undefined, ...live, enabled: Boolean(providerId),
    queryFn: ({ pageParam }) => providerService(client).bookings(providerId ?? "", status, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined
  });
}
export function useDecideBooking(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ bookingId, action }: { bookingId: string; action: "confirm" | "reject" | "cancel" }) => providerService(client).decideBooking(providerId, bookingId, action), onSettled: () => queryClient.invalidateQueries({ queryKey: P(providerId) }) });
}
export function useConfigureLeads(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: LeadConfig) => providerService(client).configureLeads(providerId, input), onSuccess: () => queryClient.invalidateQueries({ queryKey: P(providerId) }) });
}

/** GET /providers/mine: replaces the id remembered on the device. */
export function useMyProviders(client: ApiClient, enabled = true) {
  return useQuery({ queryKey: ["providers", "mine"] as const, queryFn: () => providerService(client).mine(), ...live, enabled });
}
export function useMicrosite(client: ApiClient, providerId: string | undefined) {
  return useQuery({ queryKey: P(providerId ?? "", "microsite"), queryFn: () => providerService(client).microsite(providerId ?? ""), ...live, enabled: Boolean(providerId) });
}
export function useSaveMicrosite(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ input, version }: { input: MicrositeInput; version: number }) => providerService(client).saveMicrosite(providerId, input, version), onSuccess: (saved) => { queryClient.setQueryData(P(providerId, "microsite"), saved); } });
}
export function useDeleteDocument(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (documentId: string) => providerService(client).deleteDocument(providerId, documentId), onSettled: () => queryClient.invalidateQueries({ queryKey: P(providerId, "documents") }) });
}
/** GET .../documents/{id}/download: a short-lived presigned URL, requested only when the owner asks to open the file. */
export function useDocumentDownload(client: ApiClient, providerId: string) {
  return useMutation({ mutationFn: (documentId: string) => providerService(client).downloadDocument(providerId, documentId) });
}
export function useProviderDocuments(client: ApiClient, providerId: string | undefined) {
  return useQuery({ queryKey: P(providerId ?? "", "documents"), queryFn: () => providerService(client).documents(providerId ?? ""), ...live, enabled: Boolean(providerId) });
}
/**
 * Three steps: register the metadata, PUT the file bytes to the presigned URL (no bearer, exactly the headers returned), then complete.
 * `put` is injected so the screen decides how to read the file (File on web, a blob on native).
 */
export function useUploadDocument(client: ApiClient, providerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ input, put }: { input: DocumentInput; put: (upload: { url: string; headers: Readonly<Record<string, string>> }) => Promise<void> }) => {
      const registered = await providerService(client).registerDocument(providerId, input);
      await put({ url: registered.upload.url, headers: registered.upload.headers });
      return providerService(client).completeDocument(providerId, registered.id);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: P(providerId, "documents") })
  });
}

export * from "./directory.js";
export * from "./marketplace.js";
export * from "./marketplace-hooks.js";
export * from "./contact-templates.js";
export * from "./host-providers.js";
export * from "./partner.js";

/** GET /providers for the directory (search, category and city pages), public; keyed by the exact query path. */
export function useDirectorySearch<TPage>(client: ApiClient, query: DirectoryQuery, enabled = true) {
  const path = providerSearchPath(query);
  return useQuery({ queryKey: ["providers", "directory", path] as const, queryFn: ({ signal }) => client.request<TPage>(path, { auth: false, signal }), staleTime: 60_000, retry: retryTransient, enabled });
}
export * from "./partner-requests.js";
export * from "./product-sheet.js";
export * from "./lead-report.js";
export * from "./recommendations.js";
export * from "./product-sheet-hooks.js";
export * from "./provider-media.js";
export * from "./provider-media-hooks.js";
