import type { IllustrationName } from "@rsvp/ui";
import { readLocal, writeLocal } from "../platform/local-store";

/**
 * M5 · the first-launch welcome. It is shown once per device: the flag lives in the device's local store (the keychain wrapper
 * on iOS/Android, localStorage on the web) and is written as soon as the welcome opens, so closing the app halfway never shows
 * it a second time. Nothing else depends on it: losing the flag only means the welcome shows once more.
 */
export const WELCOME_SEEN_KEY = "done.welcome.v1";

/** The pages, in order: one idea each, with a drawing of DOne's own set (`@rsvp/ui` illustrations), never a new style. */
export const WELCOME_SLIDES = [
  { id: "create", illustration: "landingCreate" },
  { id: "template", illustration: "templatePick" },
  { id: "guests", illustration: "welcomeGuest" },
  { id: "gifts", illustration: "giftsVendors" },
  { id: "start", illustration: "welcomeHost" }
] as const satisfies readonly { readonly id: string; readonly illustration: IllustrationName }[];
export type WelcomeSlideId = (typeof WELCOME_SLIDES)[number]["id"];

let pending: Promise<boolean> | null = null;

/** Whether this device already saw the welcome. The read starts once and is shared, so the entry screen does not wait twice. */
export function hasSeenWelcome(): Promise<boolean> {
  pending ??= readLocal(WELCOME_SEEN_KEY).then((value) => value !== null);
  return pending;
}

export async function markWelcomeSeen(): Promise<void> {
  pending = Promise.resolve(true);
  await writeLocal(WELCOME_SEEN_KEY, "1");
}

/** Tests: forget the cached answer so the next read goes to the store again. */
export function resetWelcomeCache(): void { pending = null; }
