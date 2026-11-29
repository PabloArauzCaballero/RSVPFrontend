import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient, toApiError } from "@rsvp/api-client";
import * as hooks from "../src/index.js";

/** Decisions 14 and 15: the three operations under /guests/celebrations/{id}/invitations/email, through the real client. */
interface Seen { readonly method: string; readonly path: string; readonly body: unknown }
function harness(respond: (seen: Seen) => { status?: number; body?: unknown; problem?: Record<string, unknown> }) {
  const calls: Seen[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const seen: Seen = { method: init?.method ?? "GET", path: `${url.pathname}${url.search}`, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(seen);
    const { status = 200, body = {}, problem } = respond(seen);
    return new Response(JSON.stringify(problem ? { title: "x", status, ...problem } : body), { status, headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json" } });
  }) as unknown as typeof fetch;
  const client = createApiClient({ baseUrl: "http://gw.test", fetchFn, refreshSession: { refresh: async () => { throw new Error("no refresh"); } }, tokenStore: { getAccessToken: async () => "session", getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  return { client, calls, wrapper, queryClient };
}
const PREVIEW = { total: 2, eligible: 1, skipped: { noEmail: 1, unsubscribed: 0, bounced: 0, limitReached: 0, alreadySentRecently: 0 }, recipients: [{ guestId: "g1", displayName: "Ana", emailMasked: "a***@example.com" }], limits: { perCelebrationRemaining: 10, perDayRemaining: 5, resendCooldownSeconds: 600 } };
const row = (status: hooks.EmailDeliveryStatus, lastSentAt: string | null = null): hooks.EmailInvitationStatus => ({ guestId: "g1", status, lastSentAt, sendCount: lastSentAt ? 1 : 0 });
afterEach(() => { vi.useRealTimers(); });

describe("routes and bodies", () => {
  it("preview sends the audience (guestIds only for SELECTED), never caches, and remembers the cooldown for the list", async () => {
    const h = harness(() => ({ body: PREVIEW }));
    const view = renderHook(() => hooks.useEmailInvitationPreview(h.client, "c-1", { audience: "PENDING", guestIds: ["ignored"] }), { wrapper: h.wrapper });
    await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
    expect(h.calls[0]).toEqual({ method: "POST", path: "/guests/celebrations/c-1/invitations/email/preview", body: { audience: "PENDING" } });
    const cooldown = renderHook(() => hooks.useEmailResendCooldown("c-1"), { wrapper: h.wrapper });
    expect(cooldown.result.current).toBe(600);
    const picked = harness(() => ({ body: PREVIEW }));
    renderHook(() => hooks.useEmailInvitationPreview(picked.client, "c-1", { audience: "SELECTED", guestIds: ["g2", "g1"] }), { wrapper: picked.wrapper });
    await waitFor(() => expect(picked.calls).toHaveLength(1));
    expect(picked.calls[0]?.body).toEqual({ audience: "SELECTED", guestIds: ["g2", "g1"] });
  });

  it("a closed summary (null target) makes no request", async () => {
    const h = harness(() => ({ body: PREVIEW }));
    renderHook(() => hooks.useEmailInvitationPreview(h.client, "c-1", null), { wrapper: h.wrapper });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(h.calls).toHaveLength(0);
  });

  it("send posts the idempotency key in the body, expects 202, and refreshes the statuses", async () => {
    const h = harness((seen) => (seen.path.includes("/send") ? { status: 202, body: { batchId: "b-1", queued: 1 } } : { body: [row("QUEUED", "2026-12-04T12:00:00Z")] }));
    const status = renderHook(() => hooks.useEmailInvitationStatus(h.client, "c-1"), { wrapper: h.wrapper });
    await waitFor(() => expect(status.result.current.isSuccess).toBe(true));
    const send = renderHook(() => hooks.useSendEmailInvitations(h.client, "c-1"), { wrapper: h.wrapper });
    let batch: hooks.EmailInvitationBatch | undefined;
    await act(async () => { batch = await send.result.current.mutateAsync({ target: { audience: "ALL" }, idempotencyKey: "00000000-0000-4000-8000-0000000000aa" }); });
    expect(batch).toEqual({ batchId: "b-1", queued: 1 });
    const post = h.calls.find((call) => call.method === "POST");
    expect(post).toEqual({ method: "POST", path: "/guests/celebrations/c-1/invitations/email/send", body: { audience: "ALL", idempotencyKey: "00000000-0000-4000-8000-0000000000aa" } });
    await waitFor(() => expect(h.calls.filter((call) => call.method === "GET").length).toBeGreaterThanOrEqual(2));
  });

  it("the e-mail invitation is OFF only for a 404 or a 503 with the DependencyUnavailable code; every other failure is a real one", () => {
    const off = (status: number, code?: string): boolean => hooks.isEmailInvitationOff(toApiError(status, "c", { title: "x", status, ...(code ? { code } : {}) }));
    expect(off(503, "DependencyUnavailable")).toBe(true);
    expect(off(404)).toBe(true);
    expect(off(503)).toBe(false); // the gateway's own 503
    expect(off(500, "Internal")).toBe(false);
    expect(off(502)).toBe(false);
    expect(off(504)).toBe(false);
    expect(off(403, "DependencyUnavailable")).toBe(false);
    expect(hooks.isEmailInvitationOff(new TypeError("Failed to fetch"))).toBe(false);
  });

  it("an OFF status is neither retried nor polled; a 500 is retried once", async () => {
    const off = harness(() => ({ status: 503, problem: { code: "DependencyUnavailable" } }));
    const view = renderHook(() => hooks.useEmailInvitationStatus(off.client, "c-1"), { wrapper: off.wrapper });
    await waitFor(() => expect(view.result.current.isError).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(off.calls).toHaveLength(1);
    const broken = harness(() => ({ status: 500, problem: { code: "Internal" } }));
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    renderHook(() => hooks.useEmailInvitationStatus(broken.client, "c-2"), { wrapper });
    await waitFor(() => expect(broken.calls.length).toBeGreaterThanOrEqual(2), { timeout: 4000 });
  });
});

describe("polling: slow, growing, paused in the background, stopped when nothing is queued", () => {
  it("grows from 5 s to a 60 s ceiling and stops without queued rows or after a failure", () => {
    const queued = [row("QUEUED")];
    expect(hooks.emailStatusPollInterval(queued, 1, false)).toBe(5_000);
    expect(hooks.emailStatusPollInterval(queued, 2, false)).toBe(7_500);
    expect(hooks.emailStatusPollInterval(queued, 100, false)).toBe(60_000);
    expect(hooks.emailStatusPollInterval([row("SENT"), row("DELIVERED")], 1, false)).toBe(false);
    expect(hooks.emailStatusPollInterval(undefined, 1, false)).toBe(false);
    expect(hooks.emailStatusPollInterval(queued, 1, true)).toBe(false);
  });

  it("the query polls while something is queued, never in the background, and stops once it is delivered", async () => {
    let state: hooks.EmailDeliveryStatus = "QUEUED";
    const h = harness(() => ({ body: [row(state)] }));
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    const view = renderHook(() => hooks.useEmailInvitationStatus(h.client, "c-1"), { wrapper: h.wrapper });
    await vi.waitFor(() => expect(h.calls).toHaveLength(1));
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
    expect(h.calls).toHaveLength(2);
    state = "DELIVERED";
    await act(async () => { await vi.advanceTimersByTimeAsync(7_500); });
    expect(h.calls).toHaveLength(3);
    await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
    expect(h.calls).toHaveLength(3); // nothing queued: no more requests
    const observer = h.queryClient.getQueryCache().find({ queryKey: hooks.queryKeys.guest.emailStatus("c-1") })?.observers[0]?.options;
    expect(observer?.refetchIntervalInBackground).toBe(false);
    view.unmount();
  });

  it("a failing read stops the polling instead of hammering a service that is down", async () => {
    let fail = false;
    const h = harness(() => (fail ? { status: 503, problem: {} } : { body: [row("QUEUED")] }));
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    renderHook(() => hooks.useEmailInvitationStatus(h.client, "c-1"), { wrapper: h.wrapper });
    await vi.waitFor(() => expect(h.calls).toHaveLength(1));
    fail = true;
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
    expect(h.calls).toHaveLength(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(300_000); });
    expect(h.calls.length).toBeLessThanOrEqual(3); // one transient retry at most, then silence
  });
});

describe("resend cooldown", () => {
  const sentAt = "2026-12-04T12:00:00.000Z";
  const at = (seconds: number): number => Date.parse(sentAt) + seconds * 1000;
  it("counts down from the server's cooldown and is zero when unknown, expired or never sent", () => {
    expect(hooks.resendWaitMs(row("SENT", sentAt), 600, at(60))).toBe(540_000);
    expect(hooks.resendWaitMs(row("SENT", sentAt), 600, at(600))).toBe(0);
    expect(hooks.resendWaitMs(row("SENT", sentAt), null, at(1))).toBe(0);
    expect(hooks.resendWaitMs(row("NONE"), 600, at(1))).toBe(0);
    expect(hooks.resendWaitMs(undefined, 600, at(1))).toBe(0);
  });
  it("indexes the rows by guest; a guest without a row is NONE", () => {
    const map = hooks.emailStatusByGuest([row("SENT", sentAt)]);
    expect(map.get("g1")?.status).toBe("SENT");
    expect(map.get("g2")).toBeUndefined();
    expect(hooks.NO_EMAIL_STATUS.status).toBe("NONE");
  });
});

describe("status is paged (limit 1000, offset) and says when it was cut", () => {
  const page = (from: number, count: number): hooks.EmailInvitationStatus[] => Array.from({ length: count }, (_, n) => ({ guestId: `g${from + n}`, status: "NONE" as const, lastSentAt: null, sendCount: 0 }));
  it("reads pages until a short one and reports complete", async () => {
    const h = harness((seen) => { const offset = Number(new URL(`http://x${seen.path}`).searchParams.get("offset")); return { body: offset === 0 ? page(0, 1000) : offset === 1000 ? page(1000, 1000) : page(2000, 250) }; });
    const result = await hooks.readAllEmailStatus(h.client, "c-1");
    expect(result.rows).toHaveLength(2250);
    expect(result.complete).toBe(true);
    expect(h.calls.map((call) => call.path)).toEqual([0, 1000, 2000].map((offset) => `/guests/celebrations/c-1/invitations/email/status?limit=1000&offset=${offset}`));
  });
  it("stops at the page cap and reports it was NOT complete, so nobody is assumed unsent", async () => {
    const h = harness(() => ({ body: page(0, 1000) }));
    const result = await hooks.readAllEmailStatus(h.client, "c-1");
    expect(h.calls).toHaveLength(hooks.STATUS_MAX_PAGES);
    expect(result.complete).toBe(false);
  });
});

describe("problem codes of the send", () => {
  it("recognises the quota and the unpublished invitation by status AND code", () => {
    expect(hooks.isEmailLimitReached(toApiError(429, "c", { title: "x", status: 429, code: "INVITATION_LIMIT_REACHED" }))).toBe(true);
    expect(hooks.isEmailLimitReached(toApiError(429, "c", { title: "x", status: 429 }))).toBe(false); // Kong's own rate limit
    expect(hooks.isEmailNotPublished(toApiError(409, "c", { title: "x", status: 409, code: "CELEBRATION_NOT_PUBLISHED" }))).toBe(true);
    expect(hooks.isEmailNotPublished(toApiError(409, "c", { title: "x", status: 409, code: "OTHER" }))).toBe(false);
  });
});
