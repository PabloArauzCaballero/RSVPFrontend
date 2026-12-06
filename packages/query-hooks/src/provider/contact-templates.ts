import { useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import type { ProviderCatalogComponents } from "@rsvp/contracts";
import { formatEventDate, formatPrice, isMessageLocale, type MessageLocale, type MessageValues } from "@rsvp/forms/whatsapp";

/**
 * W5 · plan WhatsApp 04-12 §2.5 (6) and §2.6, flow (a): before a guest or a host writes to a provider, they pick one of the messages the provider
 * offers (at most 3) or DOne's, and read the final text. `GET /providers/{slug}/contact-templates` (provider-catalog 3.19.0, public) gives the
 * texts **unresolved**, with their `{variables}`: no number, no link, nobody's data. The link itself is always `/r/{listingId}` with `template=`,
 * so the lead is counted (D-10) and the provider's number never reaches the client. The preview is `renderMessage` of the shared core with the same
 * public values `/r` fills in (`inboundPreviewValues`), so what the person reads is what WhatsApp receives.
 */
export type ContactTemplates = ProviderCatalogComponents["schemas"]["ContactTemplates"];
export type InboundMessageCase = ContactTemplates["messageCase"];

/** The three cases a client writes to a provider in (contract `ContactTemplates.messageCase`). */
export const INBOUND_MESSAGE_CASES: readonly InboundMessageCase[] = ["PROVIDER_INBOUND_PRODUCT", "PROVIDER_INBOUND_SERVICE", "PROVIDER_INBOUND_GENERAL"];

/**
 * The reference of the provider's own default when it is not one of the offered templates (the offer's text or the provider's general one:
 * `default.templateRef` is null). It is shown as one more choice and means «send no `template`»: /r then writes that same default.
 */
export const PROVIDER_DEFAULT_REF = "default";

/** One option of the selector: what `MessagePicker` (app) and `MessageChoice` (seo-web) show. */
export interface ContactChoice {
  /** `own:<uuid>`, `done:<id>` or `PROVIDER_DEFAULT_REF`. */
  readonly ref: string;
  readonly source: "own" | "done";
  readonly name: string;
  /** Unresolved: with `{variables}`. */
  readonly text: string;
}

export interface ContactTemplatesQuery {
  /** The offer the person writes about; without it the case is PROVIDER_INBOUND_GENERAL. */
  readonly listingId?: string | undefined;
  /** Only PROVIDER_INBOUND_GENERAL (microsite, card); otherwise the listing type decides. */
  readonly messageCase?: "PROVIDER_INBOUND_GENERAL" | undefined;
  readonly locale: MessageLocale;
}

/** The query string of contact-templates, in a fixed order (it is part of the cache key). */
export function contactTemplatesPath(slug: string, query: ContactTemplatesQuery): string {
  const search = new URLSearchParams();
  if (query.listingId) search.set("listingId", query.listingId);
  if (query.messageCase) search.set("messageCase", query.messageCase);
  search.set("locale", query.locale);
  return `/providers/${encodeURIComponent(slug)}/contact-templates?${search.toString()}`;
}

/** GET /providers/{slug}/contact-templates (public). A 404 (unknown or not verified provider, listing of another one) is an error like any other. */
export function fetchContactTemplates(client: ApiClient, slug: string, query: ContactTemplatesQuery, signal?: AbortSignal): Promise<ContactTemplates> {
  return client.request<ContactTemplates>(contactTemplatesPath(slug, query), { auth: false, ...(signal ? { signal } : {}) });
}

/** The message language of a reader: es-BO, en-US or pt-BR (a guest language); anything else reads es-BO, as /r does. */
export function messageLocaleOf(locale: string | null | undefined): MessageLocale {
  if (isMessageLocale(locale)) return locale;
  const language = (locale ?? "").split("-")[0];
  return language === "en" ? "en-US" : language === "pt" ? "pt-BR" : "es-BO";
}

/**
 * The selector's options, in the order of §2.6 (the provider's first, then DOne's) and the one checked at the start: what /r sends with no `template`.
 * When that default is not one of the offered templates (the offer's own text, or the provider's general one), it is added first as `PROVIDER_DEFAULT_REF`
 * with `defaultName`, so the person always sees the text that goes when they change nothing.
 */
export function contactChoices(templates: ContactTemplates, defaultName: string): { readonly choices: readonly ContactChoice[]; readonly defaultRef: string } {
  const offered: ContactChoice[] = templates.items.map((item) => ({ ref: item.templateRef, source: item.source, name: item.name, text: item.text }));
  const defaultRef = templates.default.templateRef;
  if (defaultRef !== null && offered.some((choice) => choice.ref === defaultRef)) return { choices: offered, defaultRef };
  const implicit: ContactChoice = { ref: PROVIDER_DEFAULT_REF, source: "own", name: defaultName, text: templates.default.text };
  return { choices: [implicit, ...offered], defaultRef: PROVIDER_DEFAULT_REF };
}

/** The `template` of the /r link for a choice: none for the provider's own default (it is what /r sends anyway). */
export const templateParam = (ref: string | undefined): string | undefined => (ref && ref !== PROVIDER_DEFAULT_REF ? ref : undefined);

/** The public facts of the celebration /r reads from `celebrationSlug` (with `celebrationId`): never a guest's data. */
export interface PreviewCelebration {
  /** `content.title` of the public celebration view. */
  readonly title?: string | null | undefined;
  /** `content.eventDate` (an instant) and the celebration's zone: {fecha} is that day in the celebration's zone, in the reader's language. */
  readonly eventDate?: string | null | undefined;
  readonly timeZone?: string | null | undefined;
  /** The gift list's delivery notes ({entrega}, products only). */
  readonly deliveryNotes?: string | null | undefined;
}

export interface InboundPreviewInput {
  readonly locale: MessageLocale;
  /** The provider's (business) name: {proveedor}. */
  readonly providerName: string;
  /** The offer: its title ({producto} or {servicio}) and the price /r writes ({precio}), in minor units and the provider's currency. */
  readonly offer?: { readonly title: string; readonly priceMinor?: number | null | undefined; readonly currency?: string | null | undefined } | undefined;
  /** Products: units ({cantidad}, 1 by default as in /r). */
  readonly quantity?: number | undefined;
  readonly celebration?: PreviewCelebration | undefined;
  /** The city name of the celebration, when the link carries its slug ({ciudad}). */
  readonly city?: string | undefined;
}

/**
 * The values of the preview, the same ones `whatsappMessage` of provider-catalog (W2-5) fills: {proveedor}, {celebracion}, {fecha} and {ciudad} for
 * every case; {servicio} and {precio} for a service; {producto}, {precio}, {cantidad} and {entrega} for a product. {version} stays empty: the public
 * listing has no version names, so the preview leaves it out (renderMessage drops it with its brackets) and /r adds it (documented limit of W5).
 * `renderMessage` cleans and cuts every value, as the backend does.
 */
export function inboundPreviewValues(messageCase: InboundMessageCase, input: InboundPreviewInput): MessageValues {
  const { locale, celebration } = input;
  const common = {
    proveedor: input.providerName,
    celebracion: celebration?.title?.trim() ?? "",
    fecha: formatEventDate(celebration?.eventDate, celebration?.timeZone, locale) ?? "",
    ciudad: input.city ?? "",
  };
  if (messageCase === "PROVIDER_INBOUND_GENERAL") return common;
  const offer = input.offer;
  const precio = offer && typeof offer.priceMinor === "number" && offer.currency ? formatPrice(offer.priceMinor, offer.currency, locale) : "";
  if (messageCase === "PROVIDER_INBOUND_SERVICE") return { ...common, servicio: offer?.title ?? "", precio };
  const quantity = Number.isInteger(input.quantity) && (input.quantity ?? 0) > 0 ? (input.quantity as number) : 1;
  return { ...common, producto: offer?.title ?? "", precio, cantidad: String(quantity), entrega: celebration?.deliveryNotes?.trim() ?? "" };
}

/** Where the provider is: its public slug, or (gifts) only its id, from which `GET /providers/{id}` gives the slug and the business name. */
export type ContactProviderRef = { readonly slug: string; readonly providerId?: undefined } | { readonly slug?: undefined; readonly providerId: string };

const STALE = 60_000;

/** The public slug and business name of a provider by id (`GET /providers/{providerId}`, public); null without a slug. */
export function useProviderProfile(client: ApiClient, providerId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["providers", "public-profile", providerId ?? ""] as const,
    queryFn: async ({ signal }) => {
      const profile = await client.request<{ readonly slug?: string; readonly name?: string }>(`/providers/${encodeURIComponent(providerId ?? "")}`, { auth: false, signal });
      return profile.slug ? { slug: profile.slug, name: profile.name ?? "" } : null;
    },
    enabled: enabled && Boolean(providerId), staleTime: 5 * 60_000, retry: false,
  });
}

/**
 * What the person may pick before writing to a provider. Lazy: `enabled` is on only while the selector is open, so a page with many contact buttons
 * makes no request until one is used. Cached for a minute, like the response (`Cache-Control: public, max-age=60`).
 */
export function useContactTemplates(client: ApiClient, provider: ContactProviderRef | undefined, query: ContactTemplatesQuery, enabled = true) {
  const byId = provider?.slug === undefined ? provider?.providerId : undefined;
  const slugQuery = useProviderProfile(client, byId, enabled);
  const slug = provider?.slug ?? slugQuery.data?.slug;
  const templates = useQuery({
    queryKey: ["providers", "contact-templates", slug ?? "", query.listingId ?? "", query.messageCase ?? "", query.locale] as const,
    queryFn: ({ signal }) => fetchContactTemplates(client, slug ?? "", query, signal),
    enabled: enabled && Boolean(slug), staleTime: STALE, retry: false,
  });
  // A provider given by an empty id (a gift whose listing could not be read) or whose profile has no slug cannot offer templates: an error, never a wait.
  const slugFailed = byId !== undefined && (byId === "" || slugQuery.isError || slugQuery.data === null);
  return {
    data: templates.data,
    /** The business name, when the provider was given by id ({proveedor} of the preview). */
    providerName: slugQuery.data?.name,
    isPending: !slugFailed && !templates.data && !templates.isError,
    isError: slugFailed || templates.isError,
    refetch: () => (slugFailed ? slugQuery.refetch() : templates.refetch()),
  };
}
