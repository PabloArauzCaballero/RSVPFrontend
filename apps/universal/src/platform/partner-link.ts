import { Linking } from "react-native";
import { publicSiteOrigin } from "./site-origin";
import type { WhatsappOpenResult } from "./whatsapp";

/** An event type code (WEDDING, BABY_SHOWER): the same shape the redirector of the public site accepts; anything else is not sent. */
const EVENT_TYPE_SHAPE = /^[A-Z][A-Z0-9_]{1,59}$/;
const LISTING_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * W5-4 (provider-catalog 3.19.0, `template` of GET /r): the message the sender picked, `done:<library id>` or `own:<uuid>`, at most 120
 * characters. It picks among texts the provider or DOne stored and never carries text, so the shape is all that is checked here; anything
 * else is not sent (the backend would ignore it and use the default, so the redirect always lands).
 */
const TEMPLATE_REF = /^(?:done:[a-z0-9.]{1,115}|own:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
/** W5-4: the only `messageCase` a link asks for (the card or the microsite, no specific offer); otherwise the listing type decides. */
export type PartnerMessageCase = "PROVIDER_INBOUND_GENERAL";

/** The message a contact link asks /r for (W5-4). Only meaningful with `destination=WHATSAPP`; never text, never the sender's data. */
export interface PartnerMessageChoice {
  /** `done:<id>` or `own:<uuid>` of `GET /providers/{slug}/contact-templates`; absent: the provider's default. */
  readonly template?: string | null;
  readonly messageCase?: PartnerMessageCase;
}

/**
 * A `ctx` (the member's signed lead context) is only valid with the celebration it was signed for, so the type demands `celebrationId`
 * whenever `ctx` is a value.
 */
export interface GiftLinkContext {
  /** Public slug of the celebration: with `celebrationId` (and only then) it fills {celebracion}, {fecha} and {entrega} of the WhatsApp message. Always send both. */
  readonly celebrationSlug?: string;
  /** The gift of the guest's list the click comes from; stored with the lead, never shown to the provider. */
  readonly giftItemId?: string;
  /** The product version (the gift's `variantCode`): {version} and the price of the message. */
  readonly variant?: string | null;
  /** Units the guest wants (a positive integer): {cantidad} of the message. */
  readonly quantity?: number;
  /** City slug of the celebration, when it is known: {ciudad}. */
  readonly city?: string;
  /** Event type code of the celebration (`eventType.code` of its public view): the provider reports break leads down by it. */
  readonly eventType?: string;
}
export type PartnerLinkContext =
  | ({ readonly celebrationId: string; readonly ctx?: string | null } & GiftLinkContext)
  | { readonly celebrationId?: undefined; readonly ctx?: undefined };

/**
 * The only way the app points at a partner: the redirector of the public site, `/r/{listingId}`, which records the lead and answers 302.
 * It lives on the public site (`publicSiteOrigin`), never on the app's own domain, which has no `/r` route.
 * Same rule as `PartnerLink` in ui-web; it takes a listing id, so a direct partner URL cannot be built here.
 *
 * With `ctx` the URL is a bearer (whoever holds it clicks for free in the member's name): it is handed to `Linking.openURL` and never shown, copied
 * or shared. `surface: "PREVIEW"` depends on the backend: on provider-catalog 3.8.0 (BE b44a5cb3) a PREVIEW click without a token was recorded as an invalid
 * lead with reason `PREVIEW`; since R6b (BE #166, in the official branch, `lead-policy.ts`) `surface=PREVIEW` without a portal `ctx` is ignored and counts as a normal
 * visitor, and only a `ctx` issued by the portal or by moderation for that listing makes it an invalid `PREVIEW` lead (seen in the real walkthrough).
 */
export function partnerRedirectUrl(listingId: string, options: { readonly destination?: string; readonly surface: string; /** es-BO, en-US or pt-BR (3.19.0): picks the language of the provider's template. */ readonly locale?: string } & PartnerMessageChoice & PartnerLinkContext): string {
  if (!LISTING_ID.test(listingId)) throw new Error("partnerRedirectUrl needs a listing id (UUID), never a partner URL");
  const query = new URLSearchParams();
  if (options.destination) query.set("destination", options.destination);
  query.set("surface", options.surface);
  if (options.celebrationId) {
    query.set("celebrationId", options.celebrationId);
    // R5: what the redirector needs to resolve the WhatsApp message on the server. The guest's name, phone or id never go in the link (PF-1).
    if (options.celebrationSlug) query.set("celebrationSlug", options.celebrationSlug);
    if (options.giftItemId) query.set("giftItemId", options.giftItemId);
    if (options.variant) query.set("variant", options.variant);
    if (Number.isInteger(options.quantity) && (options.quantity ?? 0) > 0) query.set("quantity", String(options.quantity));
    if (options.city) query.set("city", options.city);
    if (options.eventType && EVENT_TYPE_SHAPE.test(options.eventType)) query.set("eventType", options.eventType);
  }
  if (options.locale) query.set("locale", options.locale);
  // W5-4: which stored message /r writes into WhatsApp. A malformed reference is not sent (the default applies), never a failed redirect.
  if (options.template && TEMPLATE_REF.test(options.template)) query.set("template", options.template);
  if (options.messageCase === "PROVIDER_INBOUND_GENERAL") query.set("messageCase", options.messageCase);
  // R6a: the member's signed lead context (opaque, ~5 min).
  if (options.ctx) query.set("ctx", options.ctx);
  return `${publicSiteOrigin()}/r/${encodeURIComponent(listingId)}?${query.toString()}`;
}

/** W5-4: whether a template reference has the shape `/r` accepts (`done:<id>` or `own:<uuid>`). */
export const isTemplateRef = (value: unknown): value is string => typeof value === "string" && TEMPLATE_REF.test(value);

/**
 * R6b · a link the provider portal opens on one of the provider's own listings. `ctx` is the signed one of `POST /providers/{id}/lead-context`: `PROVIDER_OWNER`
 * makes the click `PROVIDER_SELF` (M-1) and `PREVIEW` makes `surface=PREVIEW` count (M-2); the surface follows the relation, so a preview never claims to be
 * the public site. The URL is a bearer for 15 minutes (whoever holds it clicks for free on that provider's listings): it goes to `Linking.openURL` and is
 * never rendered, copied, shared or stored.
 */
export function portalRedirectUrl(listingId: string, options: { readonly relation: "PROVIDER_OWNER" | "PREVIEW"; readonly ctx: string; readonly destination?: string }): string {
  if (!LISTING_ID.test(listingId)) throw new Error("portalRedirectUrl needs a listing id (UUID), never a partner URL");
  if (!options.ctx) throw new Error("portalRedirectUrl needs the ctx of lead-context");
  const query = new URLSearchParams();
  if (options.destination) query.set("destination", options.destination);
  query.set("surface", options.relation === "PREVIEW" ? "PREVIEW" : "PUBLIC_SITE");
  query.set("ctx", options.ctx);
  return `${publicSiteOrigin()}/r/${encodeURIComponent(listingId)}?${query.toString()}`;
}

/** Only a link this module built: the public site's redirector. Anything else is refused before it reaches the system. */
function isPartnerRedirect(url: string): boolean {
  return url.startsWith(`${publicSiteOrigin()}/r/`);
}

/**
 * W5-5 (plan WhatsApp 04-12 §2.7): the one way the app opens a contact of a provider. `Linking.openURL` inside try/catch: a refusal is `false`
 * and the screen says so (never a silence). Nothing is logged: the URL may carry the member's `ctx` (a bearer).
 */
export async function openPartnerLink(url: string): Promise<boolean> {
  if (!isPartnerRedirect(url)) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * W5 · flow (a): WhatsApp through `/r` with the chosen template. «opened» only means the system took the link (PF-2): /r answers the `wa.me`
 * of the provider with the message, so nobody here knows the number (`phoneE164` is null) and nothing can tell whether a message was sent.
 */
export async function openPartnerWhatsapp(url: string, text: string): Promise<WhatsappOpenResult> {
  return { outcome: (await openPartnerLink(url)) ? "opened" : "failed", text, phoneE164: null };
}
