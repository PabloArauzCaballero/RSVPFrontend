import { personalLinkOrigin, publicSiteOrigin as resolvePublicSiteOrigin } from "@rsvp/auth";

/**
 * THE place where the app reads its public origins. One variable is enough: `EXPO_PUBLIC_RSVP_ORIGIN` and `EXPO_PUBLIC_SITE_URL`
 * fall back to each other (the order lives in `@rsvp/auth`, shared with the web), and a production build with neither fails with
 * `MissingPublicOriginError`. Two domains are still possible: set both. Never read these variables anywhere else.
 * The reads are literal `process.env.EXPO_PUBLIC_*` so Expo inlines them.
 */
const environment = (): Record<string, string | undefined> => ({
  EXPO_PUBLIC_RSVP_ORIGIN: process.env.EXPO_PUBLIC_RSVP_ORIGIN,
  EXPO_PUBLIC_SITE_URL: process.env.EXPO_PUBLIC_SITE_URL
});

/** Origin of the guests' personal links (`${origin}/c/{slug}/rsvp/{token}`): where the RSVP link must open. */
export const siteOrigin = (): string => personalLinkOrigin(environment());

/**
 * Origin of the public site (seo-web): it serves the partner redirector `/r/{listingId}` and the indexable pages. It is
 * EXPO_PUBLIC_SITE_URL; without it the RSVP origin is used (right when one domain serves both).
 */
export const publicSiteOrigin = (): string => resolvePublicSiteOrigin(environment());

/**
 * Origin of the web app itself (this Expo web build), or null when the build does not say it: «Abrir el editor en la web» of the
 * native editor opens `/diseno` there, in the system browser. It fails closed (PF-7): the public site's origin is NOT a fallback,
 * because the site has no `/diseno` and the link would end in a 404 wherever the app and the site live on different domains.
 */
export const webAppOrigin = (): string | null => {
  const app = process.env.EXPO_PUBLIC_APP_URL?.trim();
  if (!app) return null;
  try { const url = new URL(app); return url.protocol === "https:" || url.protocol === "http:" ? app.replace(/\/+$/, "") : null; } catch { return null; }
};
