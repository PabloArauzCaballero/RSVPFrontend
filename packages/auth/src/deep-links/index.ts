export interface MagicLink { token: string; url: string; }

/**
 * THE personal-link format (one helper for web, app, AASA/assetlinks and the parser):
 * `${origin}/c/{slug}/rsvp/{token}`. The slug is public; the token is the only credential.
 */
export const PERSONAL_LINK_SEGMENT = "rsvp";
/** Path patterns of the personal links: the canonical link first, the legacy token-only form second. */
export const PERSONAL_LINK_PATHS: readonly string[] = ["/c/*/rsvp/*", "/rsvp/*"];
/**
 * Every path the app opens as a universal / app link (the AASA and the Android intent filters of `app.config.ts` are built from this one list): the personal links plus the public pages the app mirrors (the guest's «Proveedores para mi evento», the partner
 * microsites and the directory). `/r/*` is NOT here on purpose: the partner redirector must stay in the browser, or the redirect to
 * the partner would open the app again.
 */
export const APP_LINK_PATHS: readonly string[] = [...PERSONAL_LINK_PATHS, "/c/*/proveedores", "/p/*", "/proveedores", "/proveedores/*"];
/** @deprecated Legacy token-only prefix. Kept so links already sent keep opening the app/web fallback. */
export const MAGIC_LINK_PATH = "/rsvp";

/** Only a development or test build may fall back to the local site (PF-7: no localhost fallback in production). */
const LOCAL_ORIGIN = "http://localhost:3000";
const LOCAL_BUILDS: readonly string[] = ["development", "test"];
const trimSlash = (value: string): string => value.replace(/\/+$/, "");

/** A production bundle was built without the public origin of personal links: no guest link can be issued. */
export class MissingPublicOriginError extends Error {
  constructor() {
    super("Missing public origin for personal links: set EXPO_PUBLIC_RSVP_ORIGIN or EXPO_PUBLIC_SITE_URL (app) / NEXT_PUBLIC_SITE_URL (web) at build time.");
    this.name = "MissingPublicOriginError";
  }
}

/**
 * The ONE order in which the origin variables are read, by every surface (app, web, scripts), so that a single variable is enough:
 * the explicit variable of the origin first, then the other origin's. `RSVP_PUBLIC_ORIGIN` / `EXPO_PUBLIC_RSVP_ORIGIN` name the
 * origin of personal links; `NEXT_PUBLIC_SITE_URL` / `EXPO_PUBLIC_SITE_URL` the public site (which also serves `/r/{listingId}`).
 */
const RSVP_ORIGIN_KEYS = ["RSVP_PUBLIC_ORIGIN", "EXPO_PUBLIC_RSVP_ORIGIN"] as const;
const SITE_ORIGIN_KEYS = ["NEXT_PUBLIC_SITE_URL", "EXPO_PUBLIC_SITE_URL"] as const;

function firstConfigured(environment: Record<string, string | undefined>, keys: readonly string[]): string | undefined {
  return keys.map((key) => environment[key]?.trim()).find(Boolean);
}

function localOrFail(nodeEnv: string | undefined): string {
  if (nodeEnv && LOCAL_BUILDS.includes(nodeEnv)) return LOCAL_ORIGIN;
  throw new MissingPublicOriginError();
}

/**
 * The public origin of personal links; configurable per environment (never hardcoded in screens). The RSVP-origin variables win;
 * if neither is set, the site variables are used (one domain serving both). Without any, a development or test build uses the
 * local site and any other build fails closed instead of sending guests to localhost. `nodeEnv` defaults to the
 * bundler-inlined `process.env.NODE_ENV` (Metro and Next both replace it).
 */
export function personalLinkOrigin(environment: Record<string, string | undefined>, nodeEnv: string | undefined = process.env.NODE_ENV): string {
  const configured = firstConfigured(environment, [...RSVP_ORIGIN_KEYS, ...SITE_ORIGIN_KEYS]);
  return configured ? trimSlash(configured) : localOrFail(nodeEnv);
}

/**
 * The origin of the public site (the pages the app mirrors and the partner redirector `/r/{listingId}`). The site variables win; if
 * neither is set it falls back to the personal-link origin (right when one domain serves both). Same failure rule as `personalLinkOrigin`.
 */
export function publicSiteOrigin(environment: Record<string, string | undefined>, nodeEnv: string | undefined = process.env.NODE_ENV): string {
  const configured = firstConfigured(environment, [...SITE_ORIGIN_KEYS, ...RSVP_ORIGIN_KEYS]);
  return configured ? trimSlash(configured) : localOrFail(nodeEnv);
}

export function personalLinkPath(slug: string, token: string): string {
  return `/c/${encodeURIComponent(slug)}/${PERSONAL_LINK_SEGMENT}/${encodeURIComponent(token)}`;
}

/** Canonical personal link of a guest. */
export function personalLinkUrl(origin: string, slug: string, token: string): MagicLink {
  return { token, url: `${trimSlash(origin)}${personalLinkPath(slug, token)}` };
}

/** @deprecated Token-only form (`/rsvp/{token}`): cannot be resolved without the slug. Use `personalLinkUrl`. */
export function magicLinkUrl(origin: string, token: string): MagicLink { return { token, url: `${trimSlash(origin)}${MAGIC_LINK_PATH}/${encodeURIComponent(token)}` }; }

/** The native custom-scheme form that opens the installed app when no verified domain is configured. */
export function nativeMagicLink(token: string, slug?: string): string {
  return slug ? `rsvp://c/${encodeURIComponent(slug)}/${PERSONAL_LINK_SEGMENT}/${encodeURIComponent(token)}` : `rsvp://rsvp/${encodeURIComponent(token)}`;
}

export interface ParsedPersonalLink { readonly token: string; /** null for the legacy token-only forms. */ readonly slug: string | null; }

const decode = (part: string): string => decodeURIComponent(part);

/**
 * Accepts, from any origin on http(s) or the `rsvp:` scheme: `/c/{slug}/rsvp/{token}` (canonical) and the
 * legacy `/rsvp/{token}` and `rsvp://rsvp/{token}`. Anything else (or a malformed URL) is null.
 */
export function parsePersonalLink(url: string): ParsedPersonalLink | null {
  // By hand, not `new URL`: Hermes does not implement hostname/pathname for custom schemes and Node (the tests) does.
  const match = /^([a-z][a-z0-9+.-]*):(?:\/\/)?([^?#]*)/i.exec(url.trim());
  if (!match) return null;
  const scheme = match[1]!.toLowerCase();
  const native = scheme === "rsvp";
  if (!native && scheme !== "https" && scheme !== "http") return null;
  // rsvp://c/{slug}/rsvp/{token}: the "c" is the URL host; rsvp://rsvp/{token}: the host is "rsvp". On http(s) the authority is dropped.
  const rest = native ? match[2]! : match[2]!.replace(/^[^/]*/, "");
  const parts = rest.split("/").filter(Boolean);
  try {
    if (parts[0] === "c" && parts[2] === PERSONAL_LINK_SEGMENT && parts[1] && parts[3]) return { slug: decode(parts[1]), token: decode(parts[3]) };
    if (parts[0] === PERSONAL_LINK_SEGMENT && parts[1]) return { slug: null, token: decode(parts[1]) };
    return null;
  } catch { return null; }
}

/** The token of any supported personal link (compatible with every link format issued so far). */
export function parseMagicLink(url: string): string | null { return parsePersonalLink(url)?.token ?? null; }
