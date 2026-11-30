import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ApiClient } from "@rsvp/api-client";
import { cachePolicy, retryTransient } from "../policy.js";
import { useScreenActive } from "../screen-activity.js";
import { queryKeys } from "../keys.js";

/**
 * Invitation by e-mail (decisions 14 and 15), host surface of guest-rsvp 1.14.0:
 * `/celebrations/{celebrationId}/invitations/email/{preview|send|status}`, reached through Kong's `/guests` prefix like every host call of this service.
 *
 * INTERIM TYPES: `packages/contracts/backend.lock.json` pins the DEPLOYED backend, which does not carry guest-rsvp 1.14.0 yet, so these three
 * operations cannot be generated. The shapes below are checked against a vendored copy of the real OpenAPI operations
 * (`packages/testing/src/fixtures/invitation-email.openapi.json`, backend commit 4ff17f0a) by `apps/universal/test/invitation-email-contract.test.ts`.
 * When the lock moves to a backend that carries 1.14.0, replace them with `GuestRsvpComponents["schemas"]`, route through `hostGuestsApi` and delete the fixture.
 */

/** Same gateway prefix as every other host call of guest-rsvp (see api.ts `HOST_PREFIX`; Kong strips it). */
export const EMAIL_INVITATION_PREFIX = "/guests";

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

/** Problem codes of the send: 409 (invitation not published) and 429 (quota left no room). The 403 «verify your e-mail» is `isEmailVerificationRequired` of `@rsvp/auth`, the one guard of the app (see `useEmailGate`). */
export const EMAIL_NOT_PUBLISHED = "CELEBRATION_NOT_PUBLISHED";
export const EMAIL_LIMIT_REACHED = "INVITATION_LIMIT_REACHED";
export const isEmailNotPublished = (error: unknown): boolean => error instanceof ApiError && error.status === 409 && error.problem?.code === EMAIL_NOT_PUBLISHED;
export const isEmailLimitReached = (error: unknown): boolean => error instanceof ApiError && error.status === 429 && error.problem?.code === EMAIL_LIMIT_REACHED;
/** Problem code the server answers (403) when the host has not verified their own e-mail. Decision 15: only SENDING needs it (the access token must carry `email_verified`). */

const base = (celebrationId: string): string => `${EMAIL_INVITATION_PREFIX}/celebrations/${encodeURIComponent(celebrationId)}/invitations/email`;
const bodyOf = (target: EmailInvitationTarget): { audience: EmailAudience; guestIds?: string[] } => (target.audience === "SELECTED" ? { audience: "SELECTED", guestIds: [...(target.guestIds ?? [])] } : { audience: target.audience });

export function emailInvitationsApi(client: ApiClient) {
  return {
    preview: (celebrationId: string, target: EmailInvitationTarget, signal?: AbortSignal) => client.request<EmailInvitationPreview, ReturnType<typeof bodyOf>>(`${base(celebrationId)}/preview`, { method: "POST", body: bodyOf(target), ...(signal ? { signal } : {}) }),
    /** 202: the batch is queued, not delivered. The key makes a retry of the same intent harmless (PF-4). */
    send: (celebrationId: string, target: EmailInvitationTarget, idempotencyKey: string) => client.request<EmailInvitationBatch, ReturnType<typeof bodyOf> & { idempotencyKey: string }>(`${base(celebrationId)}/send`, { method: "POST", body: { ...bodyOf(target), idempotencyKey } }),
    /** One page of the status: `limit` 1-5000 (default 1000), `offset` from 0; one row per live guest ordered by guestId. */
    status: (celebrationId: string, page: { readonly limit: number; readonly offset: number }, signal?: AbortSignal) => client.request<readonly EmailInvitationStatus[]>(`${base(celebrationId)}/status?limit=${page.limit}&offset=${page.offset}`, signal ? { signal } : {})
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

/** Rows asked per page and how many pages are read before the list is declared truncated (so a huge celebration never means an endless loop). */
export const STATUS_PAGE = 1000;
export const STATUS_MAX_PAGES = 20;
export interface EmailInvitationStatusPage {
  readonly rows: readonly EmailInvitationStatus[];
  /** False when the page cap cut the read: a guest without a row is then UNKNOWN, never «Sin enviar». */
  readonly complete: boolean;
}

/** Reads every page of the status (the server answers one row per live guest, so a short page is the last). */
export async function readAllEmailStatus(client: ApiClient, celebrationId: string, signal?: AbortSignal): Promise<EmailInvitationStatusPage> {
  const rows: EmailInvitationStatus[] = [];
  for (let page = 0; page < STATUS_MAX_PAGES; page += 1) {
    const chunk = await emailInvitationsApi(client).status(celebrationId, { limit: STATUS_PAGE, offset: page * STATUS_PAGE }, signal);
    rows.push(...chunk);
    if (chunk.length < STATUS_PAGE) return { rows, complete: true };
  }
  return { rows, complete: false };
}

/**
 * The e-mail invitation is OFF on this deployment: guest-rsvp answers its three routes 503 (fails closed: no link key, BE #192 in TEST) with the problem
 * code `DependencyUnavailable`, and a backend older than the feature answers 404. Either way the screen must look exactly as it did before the feature
 * (no button, no per-row line, no notice, no polling). Any other failure (a 500, a 502/504, a 503 without that code, no network) is a real, transient
 * failure and is reported. KNOWN LIMIT: the backend uses the same code for «celebration service down», so a transient outage of that service is read as
 * «off» until the next reload; the list itself would fail first in that case. A dedicated code from the backend would remove the ambiguity.
 */
export const EMAIL_FEATURE_OFF_CODE = "DependencyUnavailable";
export const isEmailInvitationOff = (error: unknown): boolean => error instanceof ApiError && (error.status === 404 || (error.status === 503 && error.problem?.code === EMAIL_FEATURE_OFF_CODE));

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

/** GET .../status, every page: one row per live guest (`NONE` included). Without `complete`, a guest with no row is unknown. */
export function useEmailInvitationStatus(client: ApiClient, celebrationId: string, enabled = true) {
  const active = useScreenActive();
  return useQuery({
    subscribed: active,
    queryKey: queryKeys.guest.emailStatus(celebrationId),
    queryFn: ({ signal }) => readAllEmailStatus(client, celebrationId, signal),
    enabled: Boolean(celebrationId) && enabled, ...cachePolicy.notification,
    // «Off» is an answer, not an accident: it is neither retried nor polled.
    retry: (count, error) => !isEmailInvitationOff(error) && retryTransient(count, error),
    refetchInterval: (query) => emailStatusPollInterval(query.state.data?.rows, query.state.dataUpdateCount, Boolean(query.state.error)),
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
