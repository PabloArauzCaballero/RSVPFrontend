import { homeGroupFor, isOrganizer, safeReturnTo, canAccessRoute, type Role, type RouteGroup } from "@rsvp/auth";

/** Public URLs of the auth group and the landing page of every private group (expo-router groups are not part of the path). */
export const AUTH_ROUTES = { login: "/login", register: "/registro", recover: "/recuperar", welcome: "/bienvenida" } as const;
/**
 * The (account) group: pages for ANY signed-in account, whatever its roles. `/cuenta/solicitud-partner` is the partner request
 * form (DPA-10): after DPA-1 a provider without a partner has no PROVIDER role, so the form cannot live under `/portal`.
 */
export const ACCOUNT_ROUTES = { partnerRequest: "/cuenta/solicitud-partner" } as const;
/** Where «Solicita ser partner» points (the directory CTA, the provider access notice and, later, FE #81's «Ver cómo empezar»). */
export const PARTNER_REQUEST_ROUTE = ACCOUNT_ROUTES.partnerRequest;
/**
 * Pages opened from account e-mails (B4). Public for everyone, signed in or not, so they belong to
 * the public group: a signed-out person can sign in and come back to them (`returnTo`).
 */
export const ACCOUNT_LINK_ROUTES = { reset: "/restablecer", verifyEmail: "/verificar-correo" } as const;
export const HOME_BY_GROUP: Readonly<Record<RouteGroup, string>> = { auth: AUTH_ROUTES.login, host: "/celebraciones", provider: "/portal", admin: "/admin", guest: "/invitacion", account: ACCOUNT_ROUTES.partnerRequest };

const ADMIN_PREFIX = "/admin";
const PROVIDER_PREFIX = "/portal";
const ACCOUNT_PREFIX = "/cuenta";
/**
 * The public group: no sign-in. `/c/{slug}/rsvp/{token}` is the canonical personal link and `/rsvp/{token}` the legacy one;
 * `/proveedores` and `/p/{slug}` mirror the public site's directory and partner microsites; `/r/{listingId}` hands a partner link to its redirector.
 */
const GUEST_PREFIXES = ["/invitacion", "/rsvp", "/c", "/proveedores", "/p", "/r", ACCOUNT_LINK_ROUTES.reset, ACCOUNT_LINK_ROUTES.verifyEmail] as const;
const AUTH_PATHS: readonly string[] = Object.values(AUTH_ROUTES);

function startsWithSegment(path: string, prefix: string): boolean { return path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`); }

/** Which route group serves a path. Host screens (celebraciones, editor, publicar…) are the default. */
export function groupOfPath(path: string): RouteGroup {
  if (AUTH_PATHS.some((candidate) => startsWithSegment(path, candidate))) return "auth";
  if (startsWithSegment(path, ADMIN_PREFIX)) return "admin";
  if (startsWithSegment(path, PROVIDER_PREFIX)) return "provider";
  if (startsWithSegment(path, ACCOUNT_PREFIX)) return "account";
  // `/rsvp/reporte` is the host's report; every other `/rsvp/*` is a guest link.
  if (startsWithSegment(path, "/rsvp/reporte")) return "host";
  if (GUEST_PREFIXES.some((prefix) => startsWithSegment(path, prefix))) return "guest";
  return "host";
}

export function homeFor(roles: readonly Role[]): string | null {
  const group = homeGroupFor(roles);
  return group ? HOME_BY_GROUP[group] : null;
}

/** Where a person lands after signing in: the page they came from if their role may open it, otherwise their own space. */
export function destinationAfterSignIn(roles: readonly Role[], returnTo: string | null | undefined): string {
  const requested = safeReturnTo(returnTo);
  if (requested && groupOfPath(requested) !== "auth" && canAccessRoute(roles, groupOfPath(requested))) return requested;
  return homeFor(roles) ?? HOME_BY_GROUP.guest;
}

export function loginHref(returnTo: string | null): string {
  const safe = safeReturnTo(returnTo);
  return safe && groupOfPath(safe) !== "auth" ? `${AUTH_ROUTES.login}?returnTo=${encodeURIComponent(safe)}` : AUTH_ROUTES.login;
}

/** P1: the first step of a new organizer, the sign-up of its provider profile in «Organizadores de eventos». */
export const ORGANIZER_FIRST_STEP = "/portal/alta";

/**
 * Where a brand-new account lands: the next best step for its role. Hosts start the invitation (the three-step setup),
 * organizers (PLANNER + PROVIDER, P1) create their provider profile, providers open their portal. A planner without
 * PROVIDER (an Identity older than 2.6.0) still starts the invitation, as before. Anyone else goes to their usual home.
 */
export function firstStepFor(roles: readonly Role[]): string | null {
  if (isOrganizer(roles)) return ORGANIZER_FIRST_STEP;
  const group = homeGroupFor(roles);
  if (group === "host") return "/onboarding/1";
  return group ? HOME_BY_GROUP[group] : null;
}
