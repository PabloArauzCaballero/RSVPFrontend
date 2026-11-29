/**
 * Build-time switch of «Proveedores para mi evento» in the app: the same decision as the public site's `GUEST_MARKETPLACE=on` (decision 3 of the
 * design report), written as a literal `process.env.EXPO_PUBLIC_*` read so Expo inlines it. Off unless it is "on", "true" or "1".
 * Read at call time, so a test can stub the variable. It is only half of the rule: the entry also needs providers in the catalogue
 * (see `useMarketplaceEntry`), and the catalogue answers 404 MARKETPLACE_DISABLED while its own switch is off.
 */
export function guestMarketplaceEnabled(): boolean {
  const raw = process.env.EXPO_PUBLIC_GUEST_MARKETPLACE?.trim().toLowerCase();
  return raw === "on" || raw === "true" || raw === "1";
}
