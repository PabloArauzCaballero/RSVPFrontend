import type { ApiClient } from "@rsvp/api-client";
import type { ProviderCard, ProviderDiscoveryQuery, ProviderPage, Availability, Booking, BookingPage, BookingRequestInput, BookingStatus, Calendar, CreateListingInput, Lead, ListingHit, ListingSummary, LeadConfig, Metrics, OfferCategory, OwnListing, Provider, QuoteAccess, QuoteInput, QuoteReceipt, ProviderQuote, ProviderQuotePage, RegisterProviderInput, UpdateProviderInput, Microsite, MicrositeInput, ProviderDocument, DocumentInput, DocumentRegistration, DocumentDownload } from "./types.js";
import { pageCount } from "./directory.js";

const qs = (params: Record<string, string | number | undefined>): string => {
  const entries = Object.entries(params).filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== "");
  return entries.length ? `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)]))}` : "";
};
const PRODUCT = "PRODUCT";
/** `GET /listings` answers at most 50 hits (provider-catalog `limit` maximum). */
const MAX_LISTING_SEARCH = 50;
/** Bookings per page (the catalog accepts 1 to 100). */
export const BOOKINGS_PAGE_SIZE = 50;
const MAX_DIRECTORY_PAGE_SIZE = 50;
type ListingSearchItem = ListingHit & Pick<ProviderCard, "priceFrom">;

/** Provider Catalog through Kong (`/providers`, `/r`). Public reads use auth:false; the portal uses the PROVIDER session. */
export function providerService(client: ApiClient) {
  const base = (providerId: string) => `/providers/${providerId}`;
  const discover = (query: ProviderDiscoveryQuery, locale = "es-BO") =>
    client.request<ProviderPage>(`/providers${qs({ ...query, locale })}`, { auth: false });
  return {
    publicListing: (listingId: string) => client.request<ListingSummary>(`/listings/${encodeURIComponent(listingId)}`, { auth: false }),
    /** Public offer cards for older catalogs that omit contact channels from the listing detail. */
    publicDirectoryOffers: async (providerId: string): Promise<readonly ProviderCard[]> => {
      const provider = await client.request<Pick<Provider, "id" | "slug" | "status">>(base(encodeURIComponent(providerId)), { auth: false });
      if (provider.id !== providerId || provider.status !== "VERIFIED" || !provider.slug) return [];

      const query = { slug: provider.slug, pageSize: MAX_DIRECTORY_PAGE_SIZE };
      const first = await discover({ ...query, page: 1 });
      const offers = [...first.items];
      const pages = pageCount(first);
      for (let page = 2; page <= pages; page += 1) {
        const result = await discover({ ...query, page });
        if (result.items.length === 0) break;
        offers.push(...result.items);
      }
      return offers.filter((offer) => offer.verified && offer.providerId === providerId);
    },
    register: (body: RegisterProviderInput) => client.request<Provider, RegisterProviderInput>("/providers", { method: "POST", body }),
    /** With the owner's session a DRAFT/PENDING provider is readable; anonymous callers only see VERIFIED ones (404 otherwise). */
    get: (providerId: string) => client.request<Provider>(base(providerId)),
    /** GET /providers (public, VERIFIED only): the discovery the host panel uses to pick partners (REQ-F23-05). */
    discover,
    /** GET /providers/mine (provider-catalog 2.1.0): every provider the caller owns, in any status, oldest first. */
    mine: () => client.request<{ items: readonly Provider[] }>("/providers/mine"),
    /** GET/PUT /providers/{id}/microsite: version 0 until first saved; `If-Match` carries the version loaded (409 MICROSITE_VERSION_CONFLICT otherwise). */
    microsite: (providerId: string) => client.request<Microsite>(`${base(providerId)}/microsite`),
    saveMicrosite: (providerId: string, body: MicrositeInput, version: number) => client.request<Microsite, MicrositeInput>(`${base(providerId)}/microsite`, { method: "PUT", body, headers: { "if-match": String(version) } }),
    /** Verification documents: (1) register, (2) PUT the bytes to the presigned URL (no bearer), (3) complete. */
    documents: (providerId: string) => client.request<{ items: readonly ProviderDocument[] }>(`${base(providerId)}/documents`),
    registerDocument: (providerId: string, body: DocumentInput) => client.request<DocumentRegistration, DocumentInput>(`${base(providerId)}/documents`, { method: "POST", body }),
    completeDocument: (providerId: string, documentId: string) => client.request<ProviderDocument>(`${base(providerId)}/documents/${documentId}/complete`, { method: "POST" }),
    downloadDocument: (providerId: string, documentId: string) => client.request<DocumentDownload>(`${base(providerId)}/documents/${documentId}/download`),
    /** PATCH /providers/{id} (owner or admin): rename. A listing cannot be edited after creation: the contract has no such route. */
    update: (providerId: string, body: UpdateProviderInput) => client.request<Provider, UpdateProviderInput>(base(providerId), { method: "PATCH", body }),
    /** DELETE /providers/{id}/documents/{documentId} answers 204 (also when the document did not exist). */
    deleteDocument: (providerId: string, documentId: string) => client.request<undefined>(`${base(providerId)}/documents/${documentId}`, { method: "DELETE" }),
    submit: (providerId: string) => client.request<Provider>(`${base(providerId)}/submit`, { method: "POST" }),
    configureLeads: (providerId: string, body: LeadConfig) => client.request<Provider, LeadConfig>(`${base(providerId)}/lead-config`, { method: "PUT", body }),
    ownListings: (providerId: string, locale: string) => client.request<{ items: readonly OwnListing[] }>(`${base(providerId)}/listings${qs({ locale })}`),
    categories: (locale: string) => client.request<{ items: readonly OfferCategory[] }>(`/providers/categories${qs({ locale })}`, { auth: false }),
    createListing: (providerId: string, body: CreateListingInput, locale: string) => client.request<OwnListing, CreateListingInput>(`${base(providerId)}/listings${qs({ locale })}`, { method: "POST", body }),
    publishListing: (providerId: string, listingId: string, locale: string) => client.request<OwnListing>(`${base(providerId)}/listings/${listingId}/publish${qs({ locale })}`, { method: "POST" }),
    leads: (providerId: string, limit = 50, offset = 0, filters: { readonly month?: string; readonly listingId?: string; readonly destination?: string; readonly locale?: string } = {}) => client.request<{ items: readonly Lead[]; total?: number }>(`${base(providerId)}/leads${qs({ limit, offset, month: filters.month, listingId: filters.listingId, destination: filters.destination, locale: filters.locale })}`),
    metrics: (providerId: string, from: string, to: string, groupBy?: string) => client.request<Metrics>(`${base(providerId)}/metrics${qs({ from, to, groupBy })}`),
    availability: (providerId: string) => client.request<Availability>(`${base(providerId)}/availability`),
    setAvailability: (providerId: string, body: Omit<Availability, "timeZone" | "providerId" | "version">) => client.request<Availability, typeof body>(`${base(providerId)}/availability`, { method: "PUT", body }),
    calendar: (providerId: string, month: string) => client.request<Calendar>(`${base(providerId)}/calendar${qs({ month })}`, { auth: false }),
    /** One page of the owner's bookings; pass the previous page's `nextCursor` to read the next one (L4). */
    bookings: (providerId: string, status?: BookingStatus, cursor?: string, limit = BOOKINGS_PAGE_SIZE) => client.request<BookingPage>(`${base(providerId)}/bookings${qs({ status, limit, cursor })}`),
    myBookings: (cursor?: string, limit = BOOKINGS_PAGE_SIZE) => client.request<BookingPage>(`/providers/me/bookings${qs({ limit, cursor })}`),
    requestBooking: (providerId: string, body: BookingRequestInput) => client.request<Booking, BookingRequestInput>(`${base(providerId)}/bookings`, { method: "POST", body }),
    decideBooking: (providerId: string, bookingId: string, action: "confirm" | "reject" | "cancel") => client.request<Booking>(`${base(providerId)}/bookings/${bookingId}/${action}`, { method: "POST" }),
    /** GET /providers/{id}/quotes (provider-catalog 2.5.0, owner only): newest first; `cursor` is the previous page's nextCursor. */
    quotes: (providerId: string, limit = 20, cursor?: string) => client.request<ProviderQuotePage>(`${base(providerId)}/quotes${qs({ limit, cursor })}`),
    /** GET /providers/{id}/quotes/{quoteId}: the contact the requester gave, to answer them. */
    quote: (providerId: string, quoteId: string) => client.request<ProviderQuote>(`${base(providerId)}/quotes/${encodeURIComponent(quoteId)}`),
    /** GET /providers/quote-access (3.15.0): public. A fresh challenge every call; it is solved once. */
    quoteAccess: () => client.request<QuoteAccess>("/providers/quote-access", { auth: false, cache: "no-store" }),
    requestQuote: (providerId: string, body: QuoteInput, locale: string) => client.request<QuoteReceipt, QuoteInput>(`${base(providerId)}/quotes${qs({ locale })}`, { method: "POST", body }),
    /**
     * GET /listings?q=&type=PRODUCT (host picker for cataloged gifts, A27/A28). This is the only source: when it fails the
     * error reaches the screen, which offers «Reintentar»; there is no alternative source. Fails closed: only a hit whose
     * `type` is PRODUCT is kept (provider-catalog 3.4.0 always sends it); one without a type or with SERVICE is dropped,
     * because only products can become gifts (D-10 decision 7). At most `limit` (50) hits: the category filter of the
     * screen narrows these on the client; the server-side filter and the recommendation arrive in R3.
     */
    searchListings: async (q: string, locale = "es-BO", limit = MAX_LISTING_SEARCH): Promise<{ items: readonly ListingHit[] }> => {
      const result = await client.request<{ items: readonly ListingSearchItem[] }>(`/listings${qs({ q, type: PRODUCT, limit, locale })}`, { auth: false });
      const items = result.items
        .filter((item) => item.type === PRODUCT)
        .map(({ priceFrom, ...item }): ListingHit => priceFrom
          ? { ...item, priceFromMinor: priceFrom.amountMinor, currency: priceFrom.currency }
          : item);
      return { items };
    },
    /**
     * GET /providers/categories?type=PRODUCT (M23): the product categories, named in `locale`, read from the catalog
     * instead of a list fixed in the app. Categories for both offer types (`listingType: null`) count as product ones;
     * the filter on `listingType` also holds against a catalog that still ignores `type`.
     */
    productCategories: async (locale: string): Promise<{ items: readonly OfferCategory[] }> => {
      const result = await client.request<{ items: readonly OfferCategory[] }>(`/providers/categories${qs({ type: PRODUCT, locale })}`, { auth: false });
      return { items: result.items.filter((category) => category.listingType === undefined || category.listingType === null || category.listingType === PRODUCT) };
    }
  } as const;
}
export type { ListingSummary };
