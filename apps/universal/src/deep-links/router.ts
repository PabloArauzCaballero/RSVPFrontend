import { parsePersonalLink, personalLinkPath } from "@rsvp/auth";

/**
 * F1 · deep link router. Maps any incoming URL (verified https link, `rsvp://` scheme, legacy token-only form)
 * to an in-app route, or null when the link is not ours. Pure so it is tested without a device.
 *
 * Besides the personal links it resolves the public pages the app mirrors, so a universal link opens the same screen as the web:
 * `/c/{slug}/proveedores`, `/p/{slug}[/…]`, `/proveedores[/…]` and `/r/{listingId}` (the partner redirector, handed to the site).
 */
export const GUEST_RSVP_ROUTE = "/c/[slug]/rsvp/[token]";

/** Mirrored public paths, by their first segment: how many more segments are allowed and the shape of the route. */
const MIRRORED: readonly RegExp[] = [
  /^\/c\/[^/]+\/proveedores$/,
  /^\/p\/[^/]+(\/[^/]+){0,2}$/,
  /^\/proveedores(\/[^/]+){0,2}$/,
  /^\/r\/[^/]+$/
];

/**
 * Splits a URL by hand: Hermes' `URL` does not implement `hostname`/`pathname` for custom schemes, and Node (where the tests run)
 * does, so a `new URL` here would pass the tests and break on the phone. In `rsvp://c/x/proveedores` the first segment is the host.
 */
function splitUrl(url: string): { scheme: string; path: string; search: string } | null {
  const match = /^([a-z][a-z0-9+.-]*):(?:\/\/)?([^?#]*)(\?[^#]*)?(?:#.*)?$/i.exec(url.trim());
  if (!match) return null;
  const scheme = match[1]!.toLowerCase();
  let rest = match[2]!;
  if (scheme === "https" || scheme === "http") rest = rest.replace(/^[^/]*/, ""); // drop the authority
  const path = `/${rest.replace(/^\/+/, "")}`.replace(/\/+$/, "") || "/";
  return { scheme, path, search: match[3] ?? "" };
}

/** Native-only screens a `rsvp://` link may open directly (the editor); every other path must be a mirrored public page. */
const NATIVE_ROUTES: readonly RegExp[] = [/^\/diseno$/];

function mirroredRoute(url: string): string | null {
  const parts = splitUrl(url);
  if (!parts) return null;
  const native = parts.scheme === "rsvp";
  if (!native && parts.scheme !== "https" && parts.scheme !== "http") return null;
  const allowed = MIRRORED.some((shape) => shape.test(parts.path)) || (native && NATIVE_ROUTES.some((shape) => shape.test(parts.path)));
  return allowed ? `${parts.path}${parts.search}` : null;
}

export function resolveDeepLink(url: string): string | null {
  const link = parsePersonalLink(url);
  if (link) return link.slug ? personalLinkPath(link.slug, link.token) : `/rsvp/${encodeURIComponent(link.token)}`;
  return mirroredRoute(url);
}
