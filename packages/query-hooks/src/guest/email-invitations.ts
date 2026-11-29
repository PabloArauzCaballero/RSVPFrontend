import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ApiClient } from "@rsvp/api-client";
import { cachePolicy, retryTransient } from "../policy.js";
import { queryKeys } from "../keys.js";

/**
 * Invitation by e-mail (decisions 14 and 15), host surface of the notification service:
 * `/celebrations/{celebrationId}/invitations/email/{preview|send|status}`.
 *
 * INTERIM TYPES: the backend has not published its OpenAPI for these three operations yet, so the shapes below are
 * written from the agreed contract and must be replaced by `NotificationComponents["schemas"]` as soon as
 * `packages/contracts` carries them (the screens only import these names, never the shapes).
 */

/** Gateway prefix of the service that owns the operations; one place to change if the published contract routes them elsewhere. */
export const EMAIL_INVITATION_PREFIX = "/notifications";

export type EmailAudience = "ALL" | "PENDING" | "SELECTED";
/** Who a send or a preview is about. `guestIds` is required for SELECTED and never sent for the other audiences. */
export interface EmailInvitationTarget { readonly audience: EmailAudience; readonly guestIds?: readonly string[] }

export interface EmailInvitationSkipped { readonly noEmail: number; readonly unsubscribed: number; readonly bounced: number; readonly limitReached: number; readonly alreadySentRecently: number }
export interface EmailInvitationRecipient { readonly guestId: string; readonly displayName: string; /** Masked by the server (`a***@example.com`): the full address never reaches this screen. */ readonly emailMasked: string }
export interface EmailInvitationLimits { readonly perCelebrationRemaining: number; readonly perDayRemaining: number; readonly resendCooldownSeconds: number }
export interface EmailInvitationPreview {
  readonly total: number; readonly eligible: number; readonly skipped: EmailInvitationSkipped;
  readonly recipients: readonly EmailInvitationRecipient[]; readonly limits: EmailInvitationLimits;
}
export interface EmailInvitationBatch { readonly batchId: string; readonly queued: number }

export type EmailDeliveryStatus = "NONE" | "QUEUED" | "SENT" | "DELIVERED" | "BOUNCED" | "FAILED" | "UNSUBSCRIBED";
export interface EmailInvitationStatus { readonly guestId: string; readonly status: EmailDeliveryStatus; readonly lastSentAt: string | null; readonly sendCount: number }

/** Problem code the server answers (403) when the host has not verified their own e-mail. Decision 15: only sending needs it. */
export const EMAIL_NOT_VERIFIED = "EMAIL_NOT_VERIFIED";
export const isEmailNotVerified = (error: unknown): boolean => error instanceof ApiError && error.status === 403 && error.problem?.code === EMAIL_NOT_VERIFIED;

const base = (celebrationId: string): string => `${EMAIL_INVITATION_PREFIX}/celebrations/${encodeURIComponent(celebrationId)}/invitations/email`;
const bodyOf = (target: EmailInvitationTarget): { audience: EmailAudience; guestIds?: string[] } => (target.audience === "SELECTED" ? { audience: "SELECTED", guestIds: [...(target.guestIds ?? [])] } : { audience: target.audience });

export function emailInvitationsApi(client: ApiClient) {
  return {
    preview: (celebrationId: string, target: EmailInvitationTarget, signal?: AbortSignal) => client.request<EmailInvitationPreview, ReturnType<typeof bodyOf>>(`${base(celebrationId)}/preview`, { method: "POST", body: bodyOf(target), ...(signal ? { signal } : {}) }),
    /** 202: the batch is queued, not delivered. The key makes a retry of the same intent harmless (PF-4). */
    send: (celebrationId: string, target: EmailInvitationTarget, idempotencyKey: string) => client.request<EmailInvitationBatch, ReturnType<typeof bodyOf> & { idempotencyKey: string }>(`${base(celebrationId)}/send`, { method: "POST", body: { ...bodyOf(target), idempotencyKey } }),
    status: (celebrationId: string, signal?: AbortSignal) => client.request<readonly EmailInvitationStatus[]>(`${base(celebrationId)}/status`, signal ? { signal } : {})
  } as const;
}

const previewKey = (celebrationId: string, target: EmailInvitationTarget): readonly unknown[] => ["guests", celebrationId, "email-preview", target.audience, target.audience === "SELECTED" ? [...(target.guestIds ?? [])].sort().join(",") : ""];
const cooldownKey = (celebrationId: string): readonly unknown[] => ["guests", celebrationId, "email-cooldown"];

/**
 * POST .../preview, run when the summary opens: who would receive it, who is skipped and why, and the limits left. `null` target = closed (no request).
 * Never cached (gcTime 0): a summary must describe the guests and limits of this moment. The cooldown it reports is remembered for the list's «Reenviar».
 */
export function useEmailInvitationPreview(client: ApiClient, celebrationId: string, target: EmailInvitationTarget | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: target ? previewKey(celebrationId, target) : ["guests", celebrationId, "email-preview", "closed"],
    queryFn: target ? async ({ signal }) => {
      const preview = await emailInvitationsApi(client).preview(celebrationId, target, signal);
      queryClient.setQueryData(cooldownKey(celebrationId), preview.limits.resendCooldownSeconds);
      return preview;
    } : skipToken,
    staleTime: 0, gcTime: 0, retry: retryTransient, refetchOnWindowFocus: false
  });
}

/** The resend cooldown the server last reported (seconds), or null until a summary has been opened in this session. */
export function useEmailResendCooldown(celebrationId: string): number | null {
  return useQuery({ queryKey: cooldownKey(celebrationId), queryFn: skipToken, staleTime: Infinity, gcTime: cachePolicy.guest.gcTime }).data as number | null | undefined ?? null;
}

export interface SendEmailInvitationsVariables { readonly target: EmailInvitationTarget; /** One key per intent, reused on every retry of the same confirmation. */ readonly idempotencyKey: string }
export function useSendEmailInvitations(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ target, idempotencyKey }: SendEmailInvitationsVariables) => emailInvitationsApi(client).send(celebrationId, target, idempotencyKey),
    retry: false,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.guest.emailStatus(celebrationId) })
  });
}

const POLL_FIRST_MS = 5_000;
const POLL_MAX_MS = 60_000;
const POLL_GROWTH = 1.5;
const POLL_STEPS_CAP = 8;

/**
 * While something is queued the list asks again, slowly and ever more slowly (5 s, 7.5 s, … 60 s); once nothing is queued it stops asking.
 * No timer runs in the background (the hook sets refetchIntervalInBackground false) and a failed read stops the polling until the person retries.
 */
export function emailStatusPollInterval(rows: readonly EmailInvitationStatus[] | undefined, updates: number, failed: boolean): number | false {
  if (failed || !rows?.some((row) => row.status === "QUEUED")) return false;
  // `updates` counts the answers received so far: the first answer waits POLL_FIRST_MS, each later one 1.5 times longer.
  return Math.min(POLL_MAX_MS, Math.round(POLL_FIRST_MS * POLL_GROWTH ** Math.min(Math.max(0, updates - 1), POLL_STEPS_CAP)));
}

/** GET .../status: one row per guest that has ever been sent to; a guest without a row is `NONE`. */
export function useEmailInvitationStatus(client: ApiClient, celebrationId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.guest.emailStatus(celebrationId),
    queryFn: ({ signal }) => emailInvitationsApi(client).status(celebrationId, signal),
    enabled: Boolean(celebrationId) && enabled, ...cachePolicy.notification, retry: retryTransient,
    refetchInterval: (query) => emailStatusPollInterval(query.state.data, query.state.dataUpdateCount, Boolean(query.state.error)),
    refetchIntervalInBackground: false
  });
}

export const NO_EMAIL_STATUS: Omit<EmailInvitationStatus, "guestId"> = { status: "NONE", lastSentAt: null, sendCount: 0 };
export function emailStatusByGuest(rows: readonly EmailInvitationStatus[] | undefined): ReadonlyMap<string, EmailInvitationStatus> {
  return new Map((rows ?? []).map((row) => [row.guestId, row]));
}

/** Milliseconds left before this guest may be sent again, or 0. Computed from the server's own cooldown; the server still decides. */
export function resendWaitMs(row: Pick<EmailInvitationStatus, "lastSentAt" | "status"> | undefined, cooldownSeconds: number | null, now: number): number {
  if (!row?.lastSentAt || cooldownSeconds === null || cooldownSeconds <= 0 || row.status === "NONE") return 0;
  return Math.max(0, Date.parse(row.lastSentAt) + cooldownSeconds * 1000 - now);
}
