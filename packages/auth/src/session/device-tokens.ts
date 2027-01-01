import type { SecureKeyValueStore } from "./stores.js";

/**
 * The tokens of the devices a person already verified with an e-mailed code (sign-in from a new device). Native keeps them in the
 * keychain/keystore next to the session; the web has none because Identity sets the `rsvp_device` cookie (httpOnly) itself.
 * They outlive a sign-out on purpose: that is what "remember this device" means.
 */
export interface DeviceTokenStore {
  get(email: string): Promise<string | null>;
  set(email: string, token: string): Promise<void>;
  /** Forgets the token of `email` (Identity revoked every device: password changed or reset without «remember»). */
  remove(email: string): Promise<void>;
}

const STORAGE_KEY = "rsvp.device-tokens";
const normalize = (email: string): string => email.trim().toLowerCase();

async function readAll(storage: SecureKeyValueStore): Promise<Record<string, string>> {
  try {
    const raw = await storage.getItemAsync(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch { return {}; }
}

/** One keychain entry holding a token per e-mail; a corrupt value reads as "no known device" instead of crashing. */
export function createNativeDeviceTokenStore(storage: SecureKeyValueStore): DeviceTokenStore {
  return {
    get: async (email) => (await readAll(storage))[normalize(email)] ?? null,
    set: async (email, token) => { await storage.setItemAsync(STORAGE_KEY, JSON.stringify({ ...(await readAll(storage)), [normalize(email)]: token })); },
    remove: async (email) => {
      const { [normalize(email)]: _gone, ...rest } = await readAll(storage);
      await storage.setItemAsync(STORAGE_KEY, JSON.stringify(rest));
    }
  };
}

/** Web: nothing to keep in JavaScript, the browser sends the cookie by itself. */
export function createCookieDeviceTokenStore(): DeviceTokenStore { return { get: async () => null, set: async () => undefined, remove: async () => undefined }; }
