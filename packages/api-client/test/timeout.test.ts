import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient, DEFAULT_TIMEOUTS } from "../src/client.js";
import { ApiError, RequestTimeoutError } from "../src/errors.js";

/** A fetch that never answers unless its signal aborts, like a request lost on a mobile network. */
const hungFetch = () => vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
  init?.signal?.addEventListener("abort", () => reject(init.signal?.reason ?? new DOMException("Aborted", "AbortError")));
}));
const tokenStore = { getAccessToken: async () => "token", getRefreshToken: async () => "refresh", setTokens: vi.fn(), clear: vi.fn() };
const client = (fetchFn: typeof fetch, timeouts?: Parameters<typeof createApiClient>[0]["timeouts"]) =>
  createApiClient({ baseUrl: "https://api.test", tokenStore, refreshSession: { refresh: vi.fn() }, fetchFn, ...(timeouts ? { timeouts } : {}) });

describe("request deadlines (M1)", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("ends a read the network never answers with a RequestTimeoutError at the read deadline, and aborts the fetch", async () => {
    const fetchFn = hungFetch();
    const pending = client(fetchFn as unknown as typeof fetch).request("/celebrations");
    const outcome = expect(pending).rejects.toBeInstanceOf(RequestTimeoutError);
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUTS.read - 1);
    let settled = false; void pending.then(() => { settled = true; }, () => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await outcome;
    await expect(pending).rejects.toMatchObject({ name: "RequestTimeoutError", path: "/celebrations", timeoutMs: DEFAULT_TIMEOUTS.read });
    expect((fetchFn.mock.calls[0]?.[1] as RequestInit).signal?.aborted).toBe(true);
  });

  it("is not an ApiError, so it never ends a session and React Query treats it as transient", async () => {
    const pending = client(hungFetch() as unknown as typeof fetch).request("/celebrations");
    const caught = pending.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUTS.read);
    const error = await caught;
    expect(error).toBeInstanceOf(RequestTimeoutError);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(tokenStore.clear).not.toHaveBeenCalled();
  });

  it("gives writes and CSV exports their own, longer deadlines", async () => {
    const write = client(hungFetch() as unknown as typeof fetch).request("/celebrations", { method: "POST", body: {} }).catch((error: unknown) => error);
    const csv = client(hungFetch() as unknown as typeof fetch).request("/report.csv", { responseType: "text" }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUTS.write);
    expect(await write).toMatchObject({ timeoutMs: DEFAULT_TIMEOUTS.write });
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUTS.export - DEFAULT_TIMEOUTS.write);
    expect(await csv).toMatchObject({ timeoutMs: DEFAULT_TIMEOUTS.export });
    expect(DEFAULT_TIMEOUTS.read).toBeLessThan(DEFAULT_TIMEOUTS.write);
  });

  it("ends the wait even when the fetch implementation ignores the abort signal", async () => {
    const deaf = vi.fn(() => new Promise<Response>(() => undefined));
    const caught = client(deaf as unknown as typeof fetch, { read: 500 }).request("/celebrations").catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(500);
    expect(await caught).toBeInstanceOf(RequestTimeoutError);
  });

  it("covers a body that stalls after the headers arrive", async () => {
    const stalled = vi.fn(async () => new Response(new ReadableStream({ start() { /* never enqueues, never closes */ } }), { status: 200 }));
    const caught = client(stalled as unknown as typeof fetch, { read: 500 }).request("/celebrations").catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(500);
    expect(await caught).toBeInstanceOf(RequestTimeoutError);
  });

  it("keeps a cancellation by the caller (React Query) as an abort, not a timeout", async () => {
    const controller = new AbortController();
    const caught = client(hungFetch() as unknown as typeof fetch).request("/celebrations", { signal: controller.signal }).catch((error: unknown) => error);
    controller.abort();
    const error = await caught;
    expect(error).not.toBeInstanceOf(RequestTimeoutError);
    expect((error as Error).name).toBe("AbortError");
  });

  it("answers normally and clears its timer when the server answers in time; timeoutMs 0 waits without a deadline", async () => {
    const ok = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    await expect(client(ok as unknown as typeof fetch).request("/celebrations")).resolves.toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
    const pending = client(hungFetch() as unknown as typeof fetch).request("/slow", { timeoutMs: 0 });
    let settled = false; void pending.then(() => { settled = true; }, () => { settled = true; });
    await vi.advanceTimersByTimeAsync(10 * DEFAULT_TIMEOUTS.export);
    expect(settled).toBe(false);
  });

  it("still parses a problem body under the deadline", async () => {
    const problem = vi.fn(async () => new Response(JSON.stringify({ title: "Nope", status: 404, code: "NOT_FOUND" }), { status: 404, headers: { "content-type": "application/problem+json" } }));
    await expect(client(problem as unknown as typeof fetch).request("/celebrations/x")).rejects.toMatchObject({ status: 404, problem: { code: "NOT_FOUND" } });
  });
});
