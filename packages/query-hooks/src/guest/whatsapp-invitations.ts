import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, createContractClient, type ApiClient } from "@rsvp/api-client";
import type { GuestRsvpComponents, GuestRsvpPaths } from "@rsvp/contracts";
import { isMessageLocale, libraryDefault, renderMessage, whatsappLink, whatsappPhoneOf } from "@rsvp/forms/whatsapp";
import { retryTransient } from "../policy.js";
import { queryKeys } from "../keys.js";

/**
 * W6-1, W6-2 and W6-6 (plan WhatsApp 04-12 §2.5 and §2.7, guest-rsvp 1.16.0): the host invites or reminds guests from their own WhatsApp.
 * guest-rsvp builds every link: it holds the guest's encrypted phone and derives the personal-link credential from each send, so the
 * credential never goes through a render on this side (§2.1 b).
 *
 * Privacy (PF-1):
 * - the preview and the links are never cached beyond the screen that asked for them (gcTime 0) and never persisted: a link carries the
 *   guest's phone and a credential to their RSVP. The caller keeps the batch in component memory and drops it when the queue closes;
 * - nothing here logs or reports a URL, a phone, a name or a text, and no query key carries one (the guest id and the template ref only).
 *
 * PF-2: «Abierto en WhatsApp» (`…/opened`) only says the app handed the link to the system. Nothing here can say «sent».
 * PF-4: one `Idempotency-Key` per intent, the same on every retry of that intent (the server replays the first answer).
 */

type Schemas = GuestRsvpComponents["schemas"];
export type WhatsappPreviewRequest = Schemas["WhatsappPreviewRequest"];
export type WhatsappPreview = Schemas["WhatsappPreview"];
export type WhatsappLinksRequest = Schemas["WhatsappLinksRequest"];
export type WhatsappLinksBatch = Schemas["WhatsappLinksBatch"];
export type WhatsappLinkItem = Schemas["WhatsappLinkItem"];
export type WhatsappSkipReason = Schemas["WhatsappSkipReason"];
export type WhatsappGuestStatus = Schemas["WhatsappGuestStatus"];
export type WhatsappSendCase = Schemas["HostMessageCase"];
export type InvitationAudience = Schemas["InvitationAudience"];

const HOST_PREFIX = "/guests";

export function whatsappInvitationsApi(client: ApiClient) {
  const api = createContractClient<GuestRsvpPaths>(client, HOST_PREFIX);
  return {
    preview: (celebrationId: string, body: WhatsappPreviewRequest, signal?: AbortSignal) =>
      api.post("/celebrations/{celebrationId}/invitations/whatsapp/preview", { path: { celebrationId }, body, signal }),
    links: (celebrationId: string, body: WhatsappLinksRequest, idempotencyKey: string) =>
      api.post("/celebrations/{celebrationId}/invitations/whatsapp/links", { path: { celebrationId }, body, headers: { "idempotency-key": idempotencyKey } }),
    opened: (celebrationId: string, sendId: string) =>
      api.post("/celebrations/{celebrationId}/invitations/whatsapp/sends/{sendId}/opened", { path: { celebrationId, sendId } })
  } as const;
}

/** What the host chose: a template (own or DOne's) or a text edited for this send only (never both, never stored). */
export type WhatsappChoice = { readonly templateRef: string; readonly text?: undefined } | { readonly text: string; readonly templateRef?: undefined };

export function choiceBody(choice: WhatsappChoice): { templateRef?: string; text?: string } {
  return choice.text !== undefined ? { text: choice.text } : { templateRef: choice.templateRef };
}

/**
 * POST …/whatsapp/preview: the exact text the guest will receive, with the personal link shown as `…/rsvp/•••`. `null` = closed (no request).
 * Never kept after the sheet closes (gcTime 0): it carries the guest's name.
 */
export function useWhatsappPreview(client: ApiClient, celebrationId: string, request: { readonly messageCase: WhatsappSendCase; readonly choice: WhatsappChoice; readonly guestId?: string | null } | null) {
  const body: WhatsappPreviewRequest | null = request ? { case: request.messageCase, ...choiceBody(request.choice), ...(request.guestId ? { guestId: request.guestId } : {}) } : null;
  return useQuery({
    // The key names the case, the template ref and the guest id; an edited text is keyed by its length and a hash, never by itself.
    queryKey: ["guests", celebrationId, "whatsapp-preview", body?.case ?? "closed", body?.templateRef ?? null, body?.text !== undefined && body.text !== null ? textKey(body.text) : null, body?.guestId ?? null],
    queryFn: body ? ({ signal }) => whatsappInvitationsApi(client).preview(celebrationId, body, signal) : skipToken,
    staleTime: 0, gcTime: 0, retry: retryTransient, refetchOnWindowFocus: false
  });
}

/** A short, non-reversible stand-in for an edited text in a query key (FNV-1a): the key never carries the words. */
export function textKey(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${text.length}:${hash.toString(36)}`;
}

export interface RequestWhatsappLinksVariables {
  readonly messageCase: WhatsappSendCase;
  readonly choice: WhatsappChoice;
  readonly audience: InvitationAudience;
  /** Only with SELECTED. */
  readonly guestIds?: readonly string[];
  /** One per intent (the host's tap), reused on every retry of it. */
  readonly idempotencyKey: string;
}

export function linksBody({ messageCase, choice, audience, guestIds }: Omit<RequestWhatsappLinksVariables, "idempotencyKey">): WhatsappLinksRequest {
  return { case: messageCase, audience, ...choiceBody(choice), ...(audience === "SELECTED" ? { guestIds: [...(guestIds ?? [])] } : {}) };
}

/**
 * POST …/whatsapp/links. The answer lives only in the caller's state; the mutation is forgotten as soon as nobody watches it (gcTime 0).
 * Not retried by itself: the caller retries with the same key, and the server replays the first answer.
 */
export function useRequestWhatsappLinks(client: ApiClient, celebrationId: string) {
  return useMutation({
    mutationFn: ({ idempotencyKey, ...rest }: RequestWhatsappLinksVariables) => whatsappInvitationsApi(client).links(celebrationId, linksBody(rest), idempotencyKey),
    retry: false,
    gcTime: 0
  });
}

/** POST …/sends/{sendId}/opened (idempotent). The list and the detail read `whatsappStatus` again afterwards. */
export function useMarkWhatsappOpened(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sendId: string) => whatsappInvitationsApi(client).opened(celebrationId, sendId),
    // Idempotent on the server: a transient failure is worth one more try; a 4xx is final.
    retry: retryTransient,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.guest.lists(celebrationId) })
  });
}

/** Problem codes the screens explain in their own words. */
export const WHATSAPP_PROBLEMS = {
  notPublished: "CELEBRATION_NOT_PUBLISHED", limit: "INVITATION_LIMIT_REACHED", emailVerification: "EMAIL_VERIFICATION_REQUIRED",
  /** guest-rsvp answers 503 with this code when the server has no key for personal links (`GUEST_INVITATION_LINK_KEY`): WhatsApp is off there. */
  disabled: "WHATSAPP_INVITATIONS_DISABLED", unknownTemplate: "UNKNOWN_TEMPLATE"
} as const;

/**
 * Why `…/whatsapp/preview` could not confirm the text, so the picker says the right thing (build 38 said «Revisa tu conexión» for every
 * failure, a 503 or a refused text included):
 * - "connection": no answer at all (network down, timeout). Only this one talks about the connection;
 * - "unavailable": the server answered with an error of its own (5xx, 429): try again in a moment;
 * - "disabled": WhatsApp invitations are off on this server (503 WHATSAPP_INVITATIONS_DISABLED): retrying does not help;
 * - "notPublished" (409), "template" (422 UNKNOWN_TEMPLATE), "text" (another 422: the edited text), "missing" (404: the guest or the
 *   celebration is gone), "forbidden" (403: read-only collaborator), "session" (401 after the refresh failed).
 */
export type WhatsappPreviewProblem = "connection" | "unavailable" | "disabled" | "notPublished" | "template" | "text" | "missing" | "forbidden" | "session";

export function whatsappPreviewProblem(error: unknown): WhatsappPreviewProblem {
  if (!(error instanceof ApiError)) return "connection";
  const code = error.problem?.code;
  if (error.status === 401) return "session";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "missing";
  if (error.status === 409 && code === WHATSAPP_PROBLEMS.notPublished) return "notPublished";
  if (error.status === 422) return code === WHATSAPP_PROBLEMS.unknownTemplate ? "template" : "text";
  if (error.status === 503 && code === WHATSAPP_PROBLEMS.disabled) return "disabled";
  return "unavailable";
}

/** Only a missing answer or a passing server error is worth «Confirmar de nuevo»; a refusal gives the same answer every time. */
export const isTransientPreviewProblem = (problem: WhatsappPreviewProblem): boolean => problem === "connection" || problem === "unavailable";
export const isWhatsappNotPublished = (error: unknown): boolean => error instanceof ApiError && error.status === 409 && error.problem?.code === WHATSAPP_PROBLEMS.notPublished;
export const isWhatsappLimitReached = (error: unknown): boolean => error instanceof ApiError && error.status === 429 && error.problem?.code === WHATSAPP_PROBLEMS.limit;

/** The text inside a `https://wa.me/…?text=…` link (what the fallback shows and copies), or "" without one. */
export function whatsappLinkText(url: string | null | undefined): string {
  if (!url) return "";
  const index = url.indexOf("?text=");
  if (index < 0) return "";
  try { return decodeURIComponent(url.slice(index + "?text=".length)); } catch { return ""; }
}

/** The recipient of a `https://wa.me/<digits>` link in E.164, or null (a link without a number). */
export function whatsappLinkPhone(url: string | null | undefined): string | null {
  const match = /^https:\/\/wa\.me\/([1-9]\d{6,14})(?:\?|$)/u.exec(url ?? "");
  return match ? `+${match[1]}` : null;
}

/** True once the earliest personal link of the batch stopped working: the links must be asked again, as a new intent. */
export function batchExpired(batch: Pick<WhatsappLinksBatch, "expiresAt">, now: number): boolean {
  return batch.expiresAt !== null && Date.parse(batch.expiresAt) <= now;
}

// ---- The queue (W6-2): one guest at a time, never a mass send (§2.7). Pure, so it is tested without a screen. ----

export type QueueEntryState = "waiting" | "opened" | "skipped" | "failed";
export interface QueueEntry { readonly item: WhatsappLinkItem; readonly state: QueueEntryState }
export interface WhatsappQueue {
  readonly entries: readonly QueueEntry[];
  /** Index of the guest whose chat opens next, or -1 when every one was handled. */
  readonly current: number;
  /** Who was left out, and why (NO_PHONE, OPTED_OUT, LIMIT, BOUNCED). */
  readonly leftOut: readonly WhatsappLinkItem[];
}

export function createQueue(batch: Pick<WhatsappLinksBatch, "items">): WhatsappQueue {
  const entries = batch.items.filter((item) => item.whatsappUrl !== null && item.sendId !== null).map((item) => ({ item, state: "waiting" as const }));
  return { entries, current: entries.length ? 0 : -1, leftOut: batch.items.filter((item) => item.whatsappUrl === null || item.sendId === null) };
}

const nextWaiting = (entries: readonly QueueEntry[], from: number): number => {
  for (let index = from + 1; index < entries.length; index += 1) if (entries[index]?.state === "waiting") return index;
  return -1;
};

/** The current guest's chat was handed to WhatsApp ("opened") or could not open ("failed"); the queue stays on that guest. */
export function markCurrent(queue: WhatsappQueue, state: "opened" | "failed"): WhatsappQueue {
  if (queue.current < 0) return queue;
  return { ...queue, entries: queue.entries.map((entry, index) => (index === queue.current ? { ...entry, state } : entry)) };
}

/** «Siguiente» (after opening) or «Saltar» (without opening): moves on to the next guest still waiting. */
export function advance(queue: WhatsappQueue, skip: boolean): WhatsappQueue {
  if (queue.current < 0) return queue;
  const entries = queue.entries.map((entry, index) => (index === queue.current && skip && entry.state !== "opened" ? { ...entry, state: "skipped" as const } : entry));
  return { ...queue, entries, current: nextWaiting(entries, queue.current) };
}

/** A fresh batch (the links expired and were asked again) keeps what already happened to each guest. */
export function refreshQueue(queue: WhatsappQueue, batch: Pick<WhatsappLinksBatch, "items">): WhatsappQueue {
  const fresh = new Map(batch.items.map((item) => [item.guestId, item]));
  const entries = queue.entries.map((entry) => { const item = fresh.get(entry.item.guestId); return item && item.whatsappUrl && item.sendId ? { ...entry, item } : entry; });
  return { ...queue, entries };
}

export function queueCounts(queue: WhatsappQueue): Readonly<Record<QueueEntryState, number>> & { readonly total: number } {
  const count = (state: QueueEntryState) => queue.entries.filter((entry) => entry.state === state).length;
  return { total: queue.entries.length, opened: count("opened"), skipped: count("skipped"), failed: count("failed"), waiting: count("waiting") };
}

/**
 * W6-5 · the guest writes to the host (GUEST_TO_HOST, DOne's library only): the published host phone (only with the hosts' consent, read by
 * `readContent`) and DOne's default greeting in the guest's language with the celebration's title. The guest writes the rest in WhatsApp.
 * Null when there is no number that WhatsApp can open (never a guessed country). Carries nothing of the guest (PF-1).
 */
export function guestToHostMessage(phone: string | null | undefined, title: string, locale: string): { readonly url: string; readonly text: string; readonly phoneE164: string } | null {
  const phoneE164 = whatsappPhoneOf(phone);
  if (!phoneE164) return null;
  const template = libraryDefault("GUEST_TO_HOST").text[isMessageLocale(locale) ? locale : "es-BO"];
  const text = renderMessage(template, { celebracion: title }, "GUEST_TO_HOST");
  return { url: whatsappLink({ phone: phoneE164, text }), text, phoneE164 };
}
