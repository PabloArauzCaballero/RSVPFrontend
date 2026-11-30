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
 * Origin of the web app itself (this Expo web build): «Más opciones en la web» of the native editor opens the web editor there, in
 * the system browser, for the tools the phone does not have yet. Set it with EXPO_PUBLIC_APP_URL; without it the RSVP origin is
 * used, right only when one domain serves the app and the site.
 */
export const appOrigin = (): string => {
  const app = process.env.EXPO_PUBLIC_APP_URL?.trim();
  return app ? app.replace(/\/+$/, "") : siteOrigin();
};
