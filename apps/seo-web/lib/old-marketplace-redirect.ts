import { isGuestLocale } from "@rsvp/i18n/server";

/**
 * `/c/{slug}/proveedores` was the guest's «Proveedores para mi evento». Providers are for the host now (owner's decision, 2026-12-01), so the
 * guest has no marketplace: an old link (shared, bookmarked, a cached page, the app's deep link) lands on the invitation, never on a «not found».
 * The guest's language survives; the old filters (`categoria`, `ciudad`, `pagina`) mean nothing on the invitation and are dropped.
 */
export const OLD_MARKETPLACE_REDIRECT_STATUS = 308;

/** The invitation's address, relative (right behind any proxy) and ASCII-safe (the slug is encoded, so a header never carries raw text). */
export function invitationAddressFor(slug: string, lang: string | null): string {
  return `/c/${encodeURIComponent(slug)}${isGuestLocale(lang) ? `?lang=${lang}` : ""}`;
}

/** Never cached: next.config.js also answers this path with no-store, no-referrer and noindex. */
export function oldMarketplaceRedirect(slug: string, requestUrl: string): Response {
  const lang = new URL(requestUrl).searchParams.get("lang");
  return new Response(null, { status: OLD_MARKETPLACE_REDIRECT_STATUS, headers: { Location: invitationAddressFor(slug, lang), "Cache-Control": "no-store" } });
}
