import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "../keys.js";
import { newIdempotencyKey } from "./rsvp-flow.js";

/**
 * V4-d (PF-4) · the `Idempotency-Key` of an import (guest-rsvp 1.18.0). One key per list: sending the same list again after a lost answer
 * repeats its key, so the server answers the first report instead of saving everybody twice, also while it is still saving them. A changed
 * list gets another key. A key is forgotten once the host knows how ITS list finished: the same list sent later on purpose is a new import.
 * Never of another list: that one may still be without an answer.
 * Memory only, because what tells two lists apart is the list itself (names and phones, PF-1).
 */
export interface ImportKeys {
  readonly keyFor: (csv: string) => string;
  /** This list finished and the host was told. */
  readonly forget: (csv: string) => void;
  /** Every list is settled. */
  readonly reset: () => void;
}
export function createImportKeys(newKey: () => string = newIdempotencyKey): ImportKeys {
  const keys = new Map<string, string>();
  return {
    keyFor: (csv) => {
      const known = keys.get(csv);
      if (known !== undefined) return known;
      const key = newKey();
      keys.set(csv, key);
      return key;
    },
    forget: (csv) => { keys.delete(csv); },
    reset: () => { keys.clear(); }
  };
}

/**
 * The keys of one celebration for as long as the app is open: leaving the import screen and coming back with the same file still repeats its key.
 * They live in the session's query cache, so signing out or changing account empties them with everything else of that person (`session-scope.ts`).
 */
export function sessionImportKeys(queryClient: QueryClient, celebrationId: string): ImportKeys {
  const queryKey = queryKeys.guest.importKeys(celebrationId);
  const known = queryClient.getQueryData<ImportKeys>(queryKey);
  if (known) return known;
  const keys = createImportKeys();
  queryClient.setQueryDefaults(queryKey, { gcTime: Infinity });
  queryClient.setQueryData(queryKey, keys);
  return keys;
}
