/** One line the detail of a gift leaves for the list it goes back to («Quitaste …»). In memory only: it is never part of an address. */
let pending: { readonly celebrationId: string; readonly removed: string } | null = null;
export const leaveGiftNotice = (celebrationId: string, removed: string): void => { pending = { celebrationId, removed }; };
/** Reads it once. */
export function takeGiftNotice(celebrationId: string): string | null {
  if (pending?.celebrationId !== celebrationId) return null;
  const { removed } = pending;
  pending = null;
  return removed;
}
