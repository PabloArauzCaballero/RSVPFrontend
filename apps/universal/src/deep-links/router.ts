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

function mirroredRoute(url: string): string | null {
  let parsed: URL;
  try { parsed = new URL(url); } catch { return null; }
  const native = parsed.protocol === "rsvp:";
  if (!native && parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  // rsvp://r/{id}: the first segment is the URL host.
  const path = `${native ? `/${parsed.hostname}` : ""}${parsed.pathname}`.replace(/\/+$/, "") || "/";
  return MIRRORED.some((shape) => shape.test(path)) ? `${path}${parsed.search}` : null;
}

export function resolveDeepLink(url: string): string | null {
  const link = parsePersonalLink(url);
  if (link) return link.slug ? personalLinkPath(link.slug, link.token) : `/rsvp/${encodeURIComponent(link.token)}`;
  return mirroredRoute(url);
}
