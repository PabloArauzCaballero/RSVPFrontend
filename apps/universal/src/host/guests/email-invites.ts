import type { EmailDeliveryStatus, EmailInvitationStatus } from "@rsvp/query-hooks";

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
