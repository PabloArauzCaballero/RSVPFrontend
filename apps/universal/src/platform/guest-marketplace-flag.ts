/**
 * Build-time switch the host's «Ver proveedores como mis invitados» entry still reads (`src/host/guest-providers-entry.tsx`), written as a literal
 * `process.env.EXPO_PUBLIC_*` read so Expo inlines it. Off unless it is "on", "true" or "1". Read at call time, so a test can stub the variable.
 * The guest no longer has a marketplace (owner's decision, 2026-12-01: providers are for the host), so no guest screen reads it. Its last reader
 * is that host entry, which the host's own «Proveedores para tu evento» replaces; when that lands, this file, the Docker argument, the compose
 * line and the EAS values go with it (docs/progress/p3-sin-marketplace-invitado.md).
 */
export function guestMarketplaceEnabled(): boolean {
  const raw = process.env.EXPO_PUBLIC_GUEST_MARKETPLACE?.trim().toLowerCase();
  return raw === "on" || raw === "true" || raw === "1";
}
