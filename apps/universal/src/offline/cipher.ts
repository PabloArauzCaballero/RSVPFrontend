import { xchacha20poly1305 } from "@noble/ciphers/chacha";
import { concatBytes, utf8ToBytes } from "@noble/hashes/utils";

/**
 * The sealed file: `DONE` + format version, a random 20-byte prefix and the text in pieces, each one XChaCha20-Poly1305 under
 * nonce = prefix + piece number. What is authenticated with every piece ties it to this format, this account and its place among the others, so
 * a piece cannot be moved, dropped or read as another account's.
 *
 * It is JavaScript (audited `@noble/ciphers`) because the binary on people's phones has no encryption module and this has to reach them as an
 * update. In pieces so the screen can draw between one and the next: Hermes has no JIT.
 */
export const FORMAT_VERSION = 1;
export const KEY_BYTES = 32;
export const PREFIX_BYTES = 20;
const MAGIC = utf8ToBytes("DONE");
const HEADER_BYTES = MAGIC.length + 1 + PREFIX_BYTES;
const TAG_BYTES = 16;
export const PIECE_BYTES = 8 * 1024;
const SEALED_PIECE = PIECE_BYTES + TAG_BYTES;

export type Pause = () => Promise<void>;
/** Lets the frame in progress finish. */
export const nextTask: Pause = () => new Promise((resolve) => { setTimeout(resolve, 0); });

function nonceOf(prefix: Uint8Array, index: number): Uint8Array {
  const nonce = new Uint8Array(24);
  nonce.set(prefix);
  new DataView(nonce.buffer).setUint32(PREFIX_BYTES, index);
  return nonce;
}
const contextOf = (account: string, index: number, pieces: number): Uint8Array => utf8ToBytes(`${FORMAT_VERSION}|${account}|${index}|${pieces}`);

export async function seal(text: string, key: Uint8Array, account: string, prefix: Uint8Array, pause: Pause = nextTask): Promise<Uint8Array> {
  if (key.length !== KEY_BYTES || prefix.length !== PREFIX_BYTES) throw new Error("Wrong key or nonce size");
  const plain = utf8ToBytes(text);
  const pieces = Math.max(1, Math.ceil(plain.length / PIECE_BYTES));
  const parts: Uint8Array[] = [MAGIC, Uint8Array.of(FORMAT_VERSION), prefix];
  for (let index = 0; index < pieces; index++) {
    parts.push(xchacha20poly1305(key, nonceOf(prefix, index), contextOf(account, index, pieces)).encrypt(plain.subarray(index * PIECE_BYTES, (index + 1) * PIECE_BYTES)));
    await pause();
  }
  return concatBytes(...parts);
}

/** The text, or `null` when the file is damaged, of another version, of another account or sealed with another key. Never throws. */
export async function open(file: Uint8Array, key: Uint8Array, account: string, pause: Pause = nextTask): Promise<string | null> {
  if (file.length < HEADER_BYTES + TAG_BYTES || MAGIC.some((byte, index) => file[index] !== byte) || file[MAGIC.length] !== FORMAT_VERSION) return null;
  const prefix = file.slice(MAGIC.length + 1, HEADER_BYTES);
  const body = file.subarray(HEADER_BYTES);
  const pieces = Math.ceil(body.length / SEALED_PIECE);
  const parts: Uint8Array[] = [];
  try {
    for (let index = 0; index < pieces; index++) {
      parts.push(xchacha20poly1305(key, nonceOf(prefix, index), contextOf(account, index, pieces)).decrypt(body.subarray(index * SEALED_PIECE, (index + 1) * SEALED_PIECE)));
      await pause();
    }
    return new TextDecoder().decode(concatBytes(...parts));
  } catch { return null; }
}
