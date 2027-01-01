import { sha256 } from "@noble/hashes/sha2";
import { utf8ToBytes } from "@noble/hashes/utils";

interface RandomSources { readonly crypto?: { getRandomValues?: (bytes: Uint8Array) => Uint8Array }; readonly expo?: { uuidv4?: () => string } }

/** 122 random bits per UUID: three of them hold more than the 256 bits that come out. */
const UUIDS = 3;

/**
 * Random bytes (up to 32) of the operating system's generator, or `null` when this binary offers none: then nothing is kept on the phone.
 * Hermes has no `crypto`. The Expo runtime every build already carries has `expo.uuidv4()`, which is `UUID()` on iOS and
 * `UUID.randomUUID()` on Android (both the system's secure generator); SHA-256 gathers its bits. `Math.random` is never used.
 */
export function systemRandom(size: number, sources: RandomSources = globalThis as unknown as RandomSources): Uint8Array | null {
  if (typeof sources.crypto?.getRandomValues === "function") return sources.crypto.getRandomValues(new Uint8Array(size));
  if (typeof sources.expo?.uuidv4 !== "function" || size > 32) return null;
  const uuids = Array.from({ length: UUIDS }, () => sources.expo?.uuidv4?.() ?? "");
  if (new Set(uuids).size !== UUIDS || uuids.some((uuid) => uuid.length !== 36)) return null;
  return sha256(utf8ToBytes(uuids.join("|"))).slice(0, size);
}
