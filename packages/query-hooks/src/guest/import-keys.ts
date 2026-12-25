import { newIdempotencyKey } from "./rsvp-flow.js";

/**
 * V4-d (PF-4) · the `Idempotency-Key` of an import (guest-rsvp 1.18.0). One key per list: sending the same list again after a lost answer
 * repeats its key, so the server answers the first report instead of saving everybody twice, also while it is still saving them. A changed
 * list gets another key. `reset` ends the intent once it is known how it finished: the same list sent later on purpose is a new import.
 * It lives in component memory only, because what tells two lists apart is the list itself (names and phones, PF-1).
 */
export interface ImportKeys {
  readonly keyFor: (csv: string) => string;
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
    reset: () => { keys.clear(); }
  };
}
