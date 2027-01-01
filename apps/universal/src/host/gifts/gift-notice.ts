import { useEffect, useState } from "react";

/**
 * One line the detail of a gift leaves for the list it goes back to («Quitaste …»). In memory only: it is never part of an address. The list may still be
 * mounted under the detail (the app's stack) or mount later (a link opened the detail), so it listens and also reads what is waiting.
 */
interface Pending { readonly celebrationId: string; readonly removed: string }
let pending: Pending | null = null;
const listeners = new Set<() => void>();

export function leaveGiftNotice(celebrationId: string, removed: string): void {
  pending = { celebrationId, removed };
  listeners.forEach((listener) => listener());
}

/** The title of the gift that was just removed, and how to change it; each notice is read once. */
export function useRemovedGift(celebrationId: string): readonly [string | null, (title: string | null) => void] {
  const [removed, setRemoved] = useState<string | null>(null);
  useEffect(() => {
    const read = (): void => {
      if (pending?.celebrationId !== celebrationId) return;
      setRemoved(pending.removed);
      pending = null;
    };
    read();
    listeners.add(read);
    return () => { listeners.delete(read); };
  }, [celebrationId]);
  return [removed, setRemoved];
}
