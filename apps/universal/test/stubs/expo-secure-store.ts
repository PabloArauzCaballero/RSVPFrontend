/** Test stub: an in-memory keychain shared by the whole test file (reset with `resetSecureStore`). */
const data = new Map<string, string>();
let failReads = false;
/** A keychain that cannot be read (locked device, corrupted store): every read rejects until switched off. */
export const failSecureStoreReads = (on: boolean): void => { failReads = on; };
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 6;
export const getItemAsync = async (key: string, _options?: unknown): Promise<string | null> => { if (failReads) throw new Error("keychain unavailable"); return data.get(key) ?? null; };
export const setItemAsync = async (key: string, value: string, _options?: unknown): Promise<void> => { data.set(key, value); };
export const deleteItemAsync = async (key: string, _options?: unknown): Promise<void> => { data.delete(key); };
export const resetSecureStore = (): void => { data.clear(); failReads = false; };
export const secureStoreSnapshot = (): ReadonlyMap<string, string> => data;
