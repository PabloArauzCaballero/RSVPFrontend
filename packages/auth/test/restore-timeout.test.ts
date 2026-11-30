import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient, DEFAULT_TIMEOUTS } from "@rsvp/api-client";
import { IdentityClient, SessionManager, createMemorySessionStore, sessionFromTokens } from "../src/index.js";
import { tokens } from "./helpers.js";

/** Identity that never answers (lost request on a mobile network): the fetch only ends if its signal aborts. */
const hung = () => vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
  init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
}));
const identityOver = (fetchFn: ReturnType<typeof hung>, transport: "body" | "cookie") => new IdentityClient(createApiClient({
  baseUrl: "https://api.test", fetchFn: fetchFn as unknown as typeof fetch,
  tokenStore: { getAccessToken: async () => null, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined },
  refreshSession: { refresh: async () => { throw new Error("Identity calls are anonymous"); } }
}), transport);

afterEach(() => { vi.useRealTimers(); });

describe("M1 · the app never stays on «Abriendo tu espacio…» when Identity does not answer at start-up", () => {
  it("native: an expired session whose renewal hangs is kept after the write deadline, so the app opens", async () => {
    vi.useFakeTimers();
    const fetchFn = hung();
    const store = createMemorySessionStore(sessionFromTokens(tokens({ exp: 1 })));
    const manager = new SessionManager(store, identityOver(fetchFn, "body"));
    const restored = manager.restore();
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUTS.write);
    expect((await restored).status).toBe("authenticated");
    expect(fetchFn).toHaveBeenCalledOnce();
    expect(await store.getSession()).not.toBeNull(); // a timeout is not a rejected token: nobody is signed out
  });

  it("web: a reload whose cookie renewal hangs ends in «unavailable» (which offers a retry), not in an endless loading state", async () => {
    vi.useFakeTimers();
    const manager = new SessionManager(createMemorySessionStore(), identityOver(hung(), "cookie"));
    const restored = manager.restore();
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUTS.write);
    expect((await restored).status).toBe("unavailable");
  });
});
