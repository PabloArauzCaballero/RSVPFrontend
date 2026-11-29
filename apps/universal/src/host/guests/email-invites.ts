import type { EmailDeliveryStatus, EmailInvitationStatus } from "@rsvp/query-hooks";
import { readLocal, writeLocal } from "../../platform/local-store";

/** What each delivery state looks like: an icon and a word, never the colour alone. `tone` maps to the kit's chip tones. */
export const EMAIL_STATUS_VIEW: Readonly<Record<EmailDeliveryStatus, { readonly icon: string; readonly tone: "yes" | "maybe" | "wait" | "no" }>> = {
  NONE: { icon: "invitation", tone: "wait" },
  QUEUED: { icon: "clock", tone: "maybe" },
  SENT: { icon: "arrow", tone: "maybe" },
  DELIVERED: { icon: "check", tone: "yes" },
  BOUNCED: { icon: "close", tone: "no" },
  FAILED: { icon: "refresh", tone: "no" },
  UNSUBSCRIBED: { icon: "close", tone: "no" }
};

export type RowAction =
  | { readonly kind: "send" | "resend" | "retry" }
  /** Nothing to press: the reason is shown instead, as text (never a silent disabled button). */
  | { readonly kind: "blocked"; readonly reason: "noEmail" | "BOUNCED" | "UNSUBSCRIBED" | "QUEUED" }
  | { readonly kind: "waiting"; readonly waitMs: number };

/** The one action a guest's row offers, from what the server said last: send the first time, retry a failure, resend with a cooldown. */
export function rowAction(hasEmail: boolean, row: Pick<EmailInvitationStatus, "status"> | undefined, waitMs: number): RowAction {
  const status = row?.status ?? "NONE";
  if (!hasEmail && status === "NONE") return { kind: "blocked", reason: "noEmail" };
  if (status === "BOUNCED" || status === "UNSUBSCRIBED" || status === "QUEUED") return { kind: "blocked", reason: status };
  if (status === "NONE") return { kind: "send" };
  if (status === "FAILED") return { kind: "retry" };
  return waitMs > 0 ? { kind: "waiting", waitMs } : { kind: "resend" };
}

/** A wait as one figure and its unit (seconds under a minute, minutes under an hour), rounded up so «0 s» is never shown while still waiting. */
export function waitParts(ms: number): { readonly unit: "s" | "min" | "h"; readonly count: number } {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 60) return { unit: "s", count: seconds };
  if (seconds < 3600) return { unit: "min", count: Math.ceil(seconds / 60) };
  return { unit: "h", count: Math.ceil(seconds / 3600) };
}

/**
 * The host picked people or an audience, then was sent to verify their e-mail (decision 15). The pick is kept so coming back
 * reopens the summary where it was left. Guest ids only (no contacts), kept 30 minutes in this device's local store.
 */
export interface SendIntent { readonly audience: "ALL" | "PENDING" | "SELECTED"; readonly guestIds: readonly string[]; readonly at: number }
const INTENT_TTL_MS = 30 * 60_000;
const intentKey = (celebrationId: string): string => `rsvp.email-intent.${celebrationId.replace(/[^A-Za-z0-9._-]/g, "")}`;

export async function rememberSendIntent(celebrationId: string, intent: Omit<SendIntent, "at">, now = Date.now()): Promise<void> {
  await writeLocal(intentKey(celebrationId), JSON.stringify({ ...intent, at: now }));
}
export async function takeSendIntent(celebrationId: string, now = Date.now()): Promise<SendIntent | null> {
  const raw = await readLocal(intentKey(celebrationId));
  await writeLocal(intentKey(celebrationId), "");
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SendIntent>;
    const valid = (value.audience === "ALL" || value.audience === "PENDING" || value.audience === "SELECTED") && Array.isArray(value.guestIds) && value.guestIds.every((id) => typeof id === "string") && typeof value.at === "number";
    return valid && now - (value.at as number) < INTENT_TTL_MS ? (value as SendIntent) : null;
  } catch { return null; }
}
