import { safeReturnTo } from "@rsvp/auth";
import { readLocal, writeLocal } from "./local-store";

/**
 * Where to go back after the host verifies their e-mail (decision 15). The verification link opens a fresh page (often another tab),
 * so the place the host came from is kept in this device's local store (a path only, never a token) and read when the link is confirmed.
 */
const KEY = "rsvp.verify-return";
export const rememberVerifyReturn = (path: string): Promise<void> => writeLocal(KEY, path);
export async function peekVerifyReturn(): Promise<string | null> { return safeReturnTo(await readLocal(KEY)); }
export const clearVerifyReturn = (): Promise<void> => writeLocal(KEY, "");
