/** Test stub: an in-memory keychain shared by the whole test file (reset with `resetSecureStore`). */
const data = new Map<string, string>();
let failReads = false;
/** A keychain that cannot be read (locked device, corrupted store): every read rejects until switched off. */
export const failSecureStoreReads = (on: boolean): void => { failReads = on; };
export const getItemAsync = async (key: string): Promise<string | null> => { if (failReads) throw new Error("keychain unavailable"); return data.get(key) ?? null; };
export const setItemAsync = async (key: string, value: string): Promise<void> => { data.set(key, value); };
export const deleteItemAsync = async (key: string): Promise<void> => { data.delete(key); };
export const resetSecureStore = (): void => { data.clear(); failReads = false; };
export const secureStoreSnapshot = (): ReadonlyMap<string, string> => data;
