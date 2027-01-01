import * as SecureStore from "expo-secure-store";
import { File, Paths } from "expo-file-system";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";
import { FORMAT_VERSION, KEY_BYTES, open, PREFIX_BYTES, seal } from "./cipher";
import { systemRandom } from "./random";

/** Where one account's copies rest. One account at a time: opening another one's removes the previous. */
export interface OfflineVault {
  read(userId: string): Promise<string | null>;
  /** `current` is asked right before the file is written: a sign-out that arrived while encrypting leaves nothing behind. */
  write(userId: string, text: string, current: () => boolean): Promise<void>;
  clear(): Promise<void>;
}

/** `<account>.<key in hex>`. The key only opens files of the account it was made for. */
const KEY_NAME = "rsvp.offline.key";
const FILE_NAME = `rsvp-offline-v${FORMAT_VERSION}.bin`;
/** The key never leaves this phone (no iCloud Keychain, no backup), so a copy of the file in a backup cannot be opened. */
const KEYCHAIN = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
/** The account as the file and the keychain name it: not the id itself. */
export const accountTag = (userId: string): string => bytesToHex(sha256(utf8ToBytes(`done-offline|${userId}`))).slice(0, 32);

const fileOf = (): File => new File(Paths.document, FILE_NAME);
function removeFile(): void { const file = fileOf(); if (file.exists) file.delete(); }

async function keyOf(tag: string): Promise<Uint8Array | null> {
  const [owner, hex] = (await SecureStore.getItemAsync(KEY_NAME, KEYCHAIN))?.split(".") ?? [];
  if (owner !== tag || !hex || !/^[0-9a-f]+$/.test(hex) || hex.length !== KEY_BYTES * 2) return null;
  return hexToBytes(hex);
}

/** Native: an encrypted file in the app's own folder and its key in the keychain (iOS) or keystore (Android). The web has no vault (`vault.web.ts`). */
export const offlineVault: OfflineVault | null = {
  async read(userId) {
    const tag = accountTag(userId);
    const file = fileOf();
    if (!file.exists) return null;
    const key = await keyOf(tag);
    const text = key ? await open(await file.bytes(), key, tag) : null;
    // Damaged, of another version or of another account: it will never open, so it does not stay.
    if (text === null) removeFile();
    return text;
  },
  async write(userId, text, current) {
    const tag = accountTag(userId);
    let key = await keyOf(tag);
    if (!key) {
      key = systemRandom(KEY_BYTES);
      if (!key || !current()) return;
      await SecureStore.setItemAsync(KEY_NAME, `${tag}.${bytesToHex(key)}`, KEYCHAIN);
    }
    const prefix = systemRandom(PREFIX_BYTES);
    if (!prefix) return;
    const sealed = await seal(text, key, tag, prefix);
    if (current()) fileOf().write(sealed);
  },
  async clear() {
    // Either one is enough to make the data unreadable, so a failure of the first never skips the second.
    try { removeFile(); } finally { await SecureStore.deleteItemAsync(KEY_NAME, KEYCHAIN); }
  }
};
