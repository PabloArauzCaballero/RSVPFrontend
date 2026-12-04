import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import type { ProviderCatalogComponents, ProviderCatalogOperations } from "@rsvp/contracts";
import { retryTransient } from "../policy.js";

/**
 * P2 · «Proveedores para tu evento»: the host's own marketplace, inside the host's app (Inicio section, full screen, provider sheet, «Pedir
 * cotización», «Mis cotizaciones»). It reads the catalogue with `view=host` (Provider Catalog 3.17.0, BE #213): the same selection and ordering as the guest
 * marketplace, but it is not the guest tab, so the deployment's GUEST_MARKETPLACE switch does not turn it off. The reads are public and carry nothing
 * of the host; only «Mis cotizaciones» (GET /providers/me/quotes) is signed in, and it answers the caller's own requests only.
 *
 * Consumer contract: provider-catalog **3.17.0** (BE #213, merged as f2922e75; 3.16.0 is P1's and has neither `view=host` nor `/providers/me/quotes`).
 * The lock (`packages/contracts/backend.lock.json`) is pinned to that commit, and `HostProviderContractChecks` below makes `tsc` fail if the
 * contract drops or renames a field these screens read.
 */

/** A category of the host's marketplace (GET /providers/categories?view=host): only categories with providers, in the order of the event type. */
export interface HostProviderCategory {
  readonly code: string;
  readonly slug: string;
  readonly name: string;
  /** 1-based position for the requested event type. */
  readonly order: number;
  /** Providers with an eligible offer (in the city, when one was asked). */
  readonly count: number;
}

/**
 * One card of GET /providers?view=host&groupBy=provider (one provider, its best offer) as the screens get it: always with a slug, because the host opens the
 * provider's sheet by it (`/evento/proveedores/{slug}`). The wire card may have none (`HostProviderCardWire`); those are dropped on read (`withSlug`).
 */
export interface HostProviderCard {
  readonly listingId: string;
  readonly providerId?: string;
  readonly providerSlug: string;
  readonly providerName?: string;
  readonly name: string;
  readonly category: string;
  readonly sponsored?: boolean;
  readonly city: string;
  readonly department: string;
  readonly verified: boolean;
  readonly summary?: string;
  readonly priceFrom?: { readonly amountMinor: number; readonly currency: string };
  readonly imageUrl?: string;
  readonly logoUrl?: string;
}
/** The card as the contract sends it: `providerSlug` is nullable (CanonicalCompatProviderCard). */
export type HostProviderCardWire = Omit<HostProviderCard, "providerSlug"> & { readonly providerSlug: string | null };
export interface HostProviderPage { readonly items: readonly HostProviderCard[]; readonly total: number; readonly page: number; readonly pageSize: number }
type HostProviderPageWire = Omit<HostProviderPage, "items"> & { readonly items?: readonly HostProviderCardWire[] };

/** One row of «Mis cotizaciones» (GET /providers/me/quotes). `status` is open: a state this app does not know yet reads as sent. */
export interface MyQuote {
  readonly id: string;
  readonly providerId: string;
  readonly providerName: string;
  readonly providerSlug: string;
  readonly status: string;
  readonly listings: readonly { readonly listingId: string; readonly title: string | null }[];
  readonly eventDate: string;
  readonly guestCount: number;
  readonly budget: { readonly amountMinor: number; readonly currency: string } | null;
  readonly eventCity: string | null;
  readonly createdAt: string;
}
export interface MyQuotePage { readonly items: readonly MyQuote[]; readonly nextCursor: string | null }

export const HOST_PROVIDERS_PAGE_SIZE = 12;
export const MY_QUOTES_PAGE_SIZE = 20;
/** The contract's ceiling for `pageSize` on GET /providers. */
const MAX_PAGE_SIZE = 50;
/** How many cards the Inicio row asks for: the paid plans come first in the catalogue's ranking, so one page holds them, even after dropping the ones without a photo. */
export const FEATURED_PROVIDERS_ASKED = 12;
/** How many featured providers the Inicio row shows at most. */
export const FEATURED_PROVIDERS_SHOWN = 6;
const EVENT_TYPE = /^[A-Z][A-Z0-9_]{1,59}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CODE_OR_SLUG = /^[A-Za-z0-9]+([_-][A-Za-z0-9]+)*$/;
/** The two languages the catalogue names offers in (the contract's `locale` enum on these reads). */
const isHostLocale = (locale: string | undefined): locale is "es-BO" | "en-US" => locale === "es-BO" || locale === "en-US";

export interface HostProviderQuery {
  /** Category code or slug; absent = every category. */
  readonly category?: string;
  /** City slug; filters strictly. Absent = all of Bolivia. */
  readonly city?: string;
  /** The celebration's event type: orders the categories and breaks ties, never filters. */
  readonly eventType?: string;
  /** Price ceiling in minor units: offers whose «desde» price is at or under it. */
  readonly maxPriceMinor?: number;
  /** The app's language (es-BO | en-US): the catalogue names the offers in it. Native clients send no Accept-Language, so it is always sent. */
  readonly locale?: string;
  readonly page?: number;
  /** Cards per page (the contract allows 1 to 50); absent = HOST_PROVIDERS_PAGE_SIZE. */
  readonly pageSize?: number;
}

/** GET /providers/categories?view=host. A malformed filter is dropped, never sent. */
export function hostCategoriesPath(query: Pick<HostProviderQuery, "city" | "eventType"> & { readonly locale?: string }): string {
  const params = new URLSearchParams({ view: "host" });
  if (query.eventType && EVENT_TYPE.test(query.eventType)) params.set("eventType", query.eventType);
  if (query.city && SLUG.test(query.city)) params.set("city", query.city);
  if (isHostLocale(query.locale)) params.set("locale", query.locale);
  return `/providers/categories?${params.toString()}`;
}

/** GET /providers?view=host&groupBy=provider: one card per provider. A malformed filter is dropped, never sent. */
export function hostProvidersPath(query: HostProviderQuery): string {
  const params = new URLSearchParams({ view: "host", groupBy: "provider" });
  if (query.category && CODE_OR_SLUG.test(query.category)) params.set("category", query.category);
  if (query.city && SLUG.test(query.city)) params.set("city", query.city);
  if (query.eventType && EVENT_TYPE.test(query.eventType)) params.set("eventType", query.eventType);
  if (query.maxPriceMinor !== undefined && Number.isSafeInteger(query.maxPriceMinor) && query.maxPriceMinor >= 0) params.set("maxPriceMinor", String(query.maxPriceMinor));
  if (isHostLocale(query.locale)) params.set("locale", query.locale);
  params.set("page", String(Math.max(1, Math.trunc(query.page ?? 1))));
  const pageSize = query.pageSize !== undefined && Number.isSafeInteger(query.pageSize) ? Math.min(MAX_PAGE_SIZE, Math.max(1, query.pageSize)) : HOST_PROVIDERS_PAGE_SIZE;
  params.set("pageSize", String(pageSize));
  return `/providers?${params.toString()}`;
}

/**
 * GET /providers/me/quotes, newest first. A cursor is opaque: it is only ever the previous page's `nextCursor`. `locale` names the offer titles in
 * the app's language (the contract's override of Accept-Language); any other value is dropped, never sent.
 */
export function myQuotesPath(cursor?: string, limit = MY_QUOTES_PAGE_SIZE, locale?: string): string {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor && /^[A-Za-z0-9_-]{1,200}$/.test(cursor)) params.set("cursor", cursor);
  if (isHostLocale(locale)) params.set("locale", locale);
  return `/providers/me/quotes?${params.toString()}`;
}

/** The categories in the catalogue's own order (`order`, 1-based); a tie keeps the arrival order. Never reordered by name or count. */
export function sortHostCategories<T extends Pick<HostProviderCategory, "order">>(items: readonly T[]): readonly T[] {
  return items.map((item, index) => ({ item, index })).sort((a, b) => a.item.order - b.item.order || a.index - b.index).map((entry) => entry.item);
}

export function useHostProviderCategories(client: ApiClient, query: Pick<HostProviderQuery, "city" | "eventType"> & { readonly locale?: string }, enabled = true) {
  const path = hostCategoriesPath(query);
  return useQuery({
    queryKey: ["providers", "host", "categories", path] as const,
    queryFn: async ({ signal }) => sortHostCategories((await client.request<{ readonly items?: readonly HostProviderCategory[] }>(path, { auth: false, signal })).items ?? []),
    placeholderData: keepPreviousData, staleTime: 60_000, retry: retryTransient, enabled
  });
}

/** The cards that can be opened: a slug the sheet's route accepts. A card without one (the contract allows `null`) is dropped, never linked to `/null`. */
export function withSlug<T extends { readonly providerSlug: string | null }>(cards: readonly T[]): readonly (T & { readonly providerSlug: string })[] {
  return cards.filter((card): card is T & { readonly providerSlug: string } => typeof card.providerSlug === "string" && SLUG.test(card.providerSlug));
}

async function readHostPage(client: ApiClient, path: string, signal: AbortSignal | undefined): Promise<HostProviderPage> {
  const page = await client.request<HostProviderPageWire>(path, { auth: false, ...(signal ? { signal } : {}) });
  return { ...page, items: withSlug(page.items ?? []) };
}

/** Page after page, in the catalogue's own order (featured first by its ranking). A filter change keeps the list on screen until the new one arrives. */
export function useHostProviderSearch(client: ApiClient, query: Omit<HostProviderQuery, "page">, enabled = true) {
  const base = hostProvidersPath(query);
  return useInfiniteQuery({
    queryKey: ["providers", "host", "search", base] as const,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => readHostPage(client, hostProvidersPath({ ...query, page: pageParam }), signal),
    getNextPageParam: (last) => (last.page * (last.pageSize || 1) < last.total && last.items.length > 0 ? last.page + 1 : undefined),
    placeholderData: keepPreviousData, staleTime: 60_000, retry: retryTransient, enabled
  });
}

/**
 * V19 · «Destacados» of Inicio (decision of Pablo, 2026-12-04): only providers with a paid plan (`sponsored: true`, FEATURED or PREMIUM) and a photo of their
 * work, in the catalogue's own order, at most FEATURED_PROVIDERS_SHOWN. The photo is a cover uploaded as a file: since provider-catalog 3.17.1 (BE #223) the
 * catalogue sends no other address. The order is never changed here.
 */
export function featuredWithPhoto<T extends Pick<HostProviderCard, "imageUrl" | "providerSlug" | "sponsored">>(cards: readonly T[], limit = FEATURED_PROVIDERS_SHOWN): readonly T[] {
  const seen = new Set<string>();
  const shown: T[] = [];
  for (const card of cards) {
    if (shown.length >= limit) break;
    if (card.sponsored !== true || !card.imageUrl?.trim() || seen.has(card.providerSlug)) continue;
    seen.add(card.providerSlug);
    shown.push(card);
  }
  return shown;
}

type FeaturedQuery = Pick<HostProviderQuery, "city" | "eventType" | "locale">;

function useFeaturedPage(client: ApiClient, query: FeaturedQuery, enabled: boolean) {
  const path = hostProvidersPath({ ...query, page: 1, pageSize: FEATURED_PROVIDERS_ASKED });
  return useQuery({
    queryKey: ["providers", "host", "featured", path] as const,
    queryFn: async ({ signal }) => featuredWithPhoto((await readHostPage(client, path, signal)).items),
    staleTime: 60_000, retry: retryTransient, enabled
  });
}

/** «Destacados» as the Inicio row reads it: the cards and whether they came from the whole country because the city had none (`widened`). */
export interface HostFeaturedProviders { readonly data: readonly HostProviderCard[] | undefined; readonly widened: boolean }

/**
 * «Destacados» for the Inicio row (same read as the full screen, smaller page; public, carries nothing of the host). In the celebration's city first; when the
 * city has none, the whole country, and `widened` says so (the screen then names the categories from the country's list). When neither has one, `data` is
 * empty and the row is not drawn.
 */
export function useHostFeaturedProviders(client: ApiClient, query: FeaturedQuery, enabled = true): HostFeaturedProviders {
  const local = useFeaturedPage(client, query, enabled);
  const widened = Boolean(query.city) && local.isSuccess && local.data.length === 0;
  const { city: _city, ...countryWide } = query;
  const country = useFeaturedPage(client, countryWide, enabled && widened);
  return { data: widened ? country.data : local.data, widened };
}

export const MY_QUOTES_KEY = ["providers", "me", "quotes"] as const;

/** «Mis cotizaciones»: signed in; the catalogue answers the caller's own requests only, with the offer titles in `locale`. */
export function useMyQuotes(client: ApiClient, locale?: string, enabled = true) {
  return useInfiniteQuery({
    // Under MY_QUOTES_KEY, so a sent request invalidates every language's copy.
    queryKey: [...MY_QUOTES_KEY, isHostLocale(locale) ? locale : ""] as const,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => client.request<MyQuotePage>(myQuotesPath(pageParam, MY_QUOTES_PAGE_SIZE, locale), { signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 15_000, retry: retryTransient, enabled
  });
}

const LOCAL_DAY = /^(\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]))(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?$/;

/**
 * The calendar day of the event in the celebration's own zone (never the device's): a wall-clock value («2027-03-14T19:00») is already local; an instant
 * with an offset is read in `timeZone`. Anything else is no date, and the form asks for it.
 */
export function eventDayOf(value: unknown, timeZone: string): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const local = LOCAL_DAY.exec(value.trim());
  if (local) return local[1];
  const instant = Date.parse(value);
  if (!Number.isFinite(instant)) return undefined;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
    const part = (type: string): string => parts.find((entry) => entry.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  } catch { return undefined; }
}

/**
 * How many people to quote for, from the guest list (guest-rsvp summary): everyone invited plus the companions they bring; at least 1 (the contract's
 * minimum). No list yet gives nothing, and the host types it.
 */
export function approximateGuestCount(summary: { readonly total: number; readonly companions?: number } | undefined): number | undefined {
  if (!summary) return undefined;
  const count = Math.trunc(summary.total) + Math.max(0, Math.trunc(summary.companions ?? 0));
  return count > 0 ? count : undefined;
}

/** What «Pedir cotización» fills in from the celebration: the day, the city (when the app knows it) and the guests. Everything stays editable. */
export interface QuoteDefaults { readonly eventDate?: string; readonly eventCity?: string; readonly guestCount?: number }
export function hostQuoteDefaults(input: { readonly eventDate?: unknown; readonly timeZone: string; readonly city?: string; readonly guests?: { readonly total: number; readonly companions?: number } }): QuoteDefaults {
  const eventDate = eventDayOf(input.eventDate, input.timeZone);
  const guestCount = approximateGuestCount(input.guests);
  return { ...(eventDate ? { eventDate } : {}), ...(input.city && SLUG.test(input.city) ? { eventCity: input.city } : {}), ...(guestCount ? { guestCount } : {}) };
}

/* ---- Compile-time conformance with the vendored contract (provider-catalog 3.17.0). Nothing here runs. ---- */
type P = ProviderCatalogComponents["schemas"];
type Equal<A, B> = (<X>() => X extends A ? 1 : 2) extends (<X>() => X extends B ? 1 : 2) ? true : false;
type Expect<V extends true> = V;
type FieldsExist<Hand, Contract> = Exclude<keyof Hand, keyof Contract> extends never ? true : Exclude<keyof Hand, keyof Contract>;
type QueryOf<Op extends keyof ProviderCatalogOperations> = NonNullable<ProviderCatalogOperations[Op]["parameters"]["query"]>;
type LocaleParam = NonNullable<QueryOf<"listMyQuotes">["locale"]>;
type SearchLocaleParam = NonNullable<QueryOf<"searchProviders">["locale"]>;
export type HostProviderContractChecks = [
  Expect<FieldsExist<MyQuote, P["RequesterQuote"]>>,
  Expect<FieldsExist<MyQuotePage, P["RequesterQuotePage"]>>,
  Expect<FieldsExist<MyQuote["listings"][number], P["RequesterQuote"]["listings"][number]>>,
  // «Mis cotizaciones» asks for the titles in the app's language: the contract must accept both.
  Expect<Equal<LocaleParam, "es-BO" | "en-US">>,
  // The search names the offers in the app's language too.
  Expect<Equal<SearchLocaleParam, "es-BO" | "en-US">>,
  // `view=host` must be a value the contract accepts on both reads (it is not in 3.16.0: there this line fails).
  Expect<"host" extends NonNullable<QueryOf<"searchProviders">["view"]> ? true : false>,
  Expect<"host" extends NonNullable<QueryOf<"listCategories">["view"]> ? true : false>,
  // The wire card's slug is as nullable as the contract's, so a card without one is handled (dropped), never typed away.
  Expect<Equal<HostProviderCardWire["providerSlug"], P["CanonicalCompatProviderCard"]["providerSlug"]>>
];
