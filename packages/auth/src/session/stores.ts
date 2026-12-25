import type { Session, SessionStore } from "./types.js";

/** Platform adapter at the app boundary: expo-secure-store on iOS and Android. */
export interface SecureKeyValueStore { getItemAsync(key: string): Promise<string | null>; setItemAsync(key: string, value: string): Promise<void>; deleteItemAsync(key: string): Promise<void>; }

const STORAGE_KEY = "rsvp.session";

function isSession(value: unknown): value is Session {
  const candidate = value as Partial<Session> | null;
  return typeof candidate === "object" && candidate !== null && typeof candidate.accessToken === "string" && typeof candidate.refreshToken === "string" && Array.isArray(candidate.roles);
}

function storeOver(read: () => Promise<Session | null>, write: (session: Session) => Promise<void>, remove: () => Promise<void>): SessionStore {
  return {
    getSession: read,
    getAccessToken: async () => (await read())?.accessToken ?? null,
    getRefreshToken: async () => (await read())?.refreshToken ?? null,
    setSession: write,
    setTokens: async (tokens) => { const current = await read(); if (current) await write({ ...current, ...tokens, refreshToken: tokens.refreshToken ?? current.refreshToken }); },
    clear: remove
  };
}

/**
 * Tokens in the device keychain/keystore. A corrupt or foreign value reads as signed out instead of crashing the app.
 * Every request asks for the access token, so the keychain (a decryption by the system) is read once and the session is then served
 * from memory, as on the web. This store is the only writer of its key: memory changes only after the keychain accepted the write,
 * and a read that fails is not remembered (the next caller asks again).
 */
export function createNativeSessionStore(storage: SecureKeyValueStore): SessionStore {
  let loaded: Promise<Session | null> | undefined;
  const load = async (): Promise<Session | null> => {
    const raw = await storage.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    try { const parsed: unknown = JSON.parse(raw); return isSession(parsed) ? parsed : null; } catch { return null; }
  };
  const read = (): Promise<Session | null> => {
    if (loaded) return loaded;
    const attempt = load();
    loaded = attempt;
    // Only this attempt is forgotten: a write that finished meanwhile keeps its value.
    attempt.catch(() => { if (loaded === attempt) loaded = undefined; });
    return attempt;
  };
  return storeOver(
    read,
    async (session) => { await storage.setItemAsync(STORAGE_KEY, JSON.stringify(session)); loaded = Promise.resolve(session); },
    // Signing out empties memory first: even if the keychain refuses, this run no longer sends the token.
    async () => { loaded = Promise.resolve(null); await storage.deleteItemAsync(STORAGE_KEY); }
  );
}

/** Tokens held in memory only: nothing is written where page scripts could read it. */
export function createMemorySessionStore(initial: Session | null = null): SessionStore {
  let current = initial;
  return storeOver(async () => current, async (session) => { current = session; }, async () => { current = null; });
}

/**
 * Web session: only the short-lived access token, in memory, never in localStorage. The refresh
 * token is an httpOnly cookie that Identity sets (`IdentityClient` with the "cookie" transport), so
 * a reload restores the session with a silent refresh instead of reading anything from storage.
 */
export function createWebSessionStore(): SessionStore { return createMemorySessionStore(); }
