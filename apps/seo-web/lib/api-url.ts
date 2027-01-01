/**
 * The one place that knows where the API gateway is. `RSVP_API_URL` (server only, read at runtime) wins over `NEXT_PUBLIC_API_URL`
 * (also reachable from the browser, baked at build time); the local gateway is only the development default.
 * `process.env.NEXT_PUBLIC_API_URL` is written out in full on purpose: Next.js inlines it into the browser bundle only in that form.
 */
export const LOCAL_API_URL = "http://localhost:8000";
const BUILD_PHASE = "phase-production-build";

const warned = new Set<string>();

/** A deployed server that falls back to localhost would answer every public page with "unavailable": say so once in the log instead of failing silently. The build itself must still succeed without the variable. */
export function warnOnProductionFallback(variables: string, fallback: string): void {
  if (warned.has(variables) || process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === BUILD_PHASE || typeof window !== "undefined") return;
  warned.add(variables);
  console.error(`[seo-web] ${variables} not set: falling back to ${fallback}`);
}

/** Server-side base URL (public reads from pages, the sitemap and route handlers). */
export function serverApiUrl(): string {
  const configured = process.env.RSVP_API_URL || process.env.NEXT_PUBLIC_API_URL;
  if (configured) return configured;
  warnOnProductionFallback("RSVP_API_URL / NEXT_PUBLIC_API_URL", LOCAL_API_URL);
  return LOCAL_API_URL;
}

/** Browser-side base URL (RSVP, quotes): only the public variable is available there. */
export function browserApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (configured) return configured;
  warnOnProductionFallback("NEXT_PUBLIC_API_URL", LOCAL_API_URL);
  return LOCAL_API_URL;
}
