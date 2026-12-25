import { describe, expect, it, vi } from "vitest";
import { toApiError, type TokenPair } from "@rsvp/api-client";
import { SessionManager, createMemorySessionStore, sessionFromTokens, type IdentityApi } from "../src/index.js";
import { tokens } from "./helpers.js";

/** An Identity whose renewal the test answers when it wants. */
function world(exp = 1, transport: "body" | "cookie" = "body") {
  let answer!: (tokens: TokenPair) => void;
  let refuse!: (error: unknown) => void;
  const identity = {
    transport, login: vi.fn(), register: vi.fn(), verifyLoginDeviceCode: vi.fn(), logout: vi.fn(async () => undefined),
    refresh: vi.fn(() => new Promise<TokenPair>((resolve, reject) => { answer = resolve; refuse = reject; }))
  } as unknown as IdentityApi;
  const store = createMemorySessionStore(transport === "cookie" ? undefined : sessionFromTokens(tokens({ exp })));
  const manager = new SessionManager(store, identity);
  return { manager, store, identity, answer: (pair: TokenPair) => answer(pair), refuse: (error: unknown) => refuse(error) };
}

describe("carril A · the stored session opens the app without waiting for its renewal", () => {
  it("is signed in while the renewal is still on its way", async () => {
    const { manager, identity } = world();
    void manager.restore();
    await vi.waitFor(() => expect(identity.refresh).toHaveBeenCalledOnce());
    expect(manager.getState().status).toBe("authenticated");
  });

  it("a renewal that fails without an answer keeps the session; one refused with 401 ends it", async () => {
    const lost = world();
    const restored = lost.manager.restore();
    await vi.waitFor(() => expect(lost.identity.refresh).toHaveBeenCalled());
    lost.refuse(new TypeError("Network request failed"));
    expect((await restored).status).toBe("authenticated");
    expect(await lost.store.getSession()).not.toBeNull();

    const refused = world();
    const ended = refused.manager.restore();
    await vi.waitFor(() => expect(refused.identity.refresh).toHaveBeenCalled());
    refused.refuse(toApiError(401, "c"));
    expect((await ended).status).toBe("anonymous");
    expect(await refused.store.getSession()).toBeNull();
  });

  it("signing out while the renewal is on its way is final: the late answer does not bring the session back", async () => {
    const { manager, store, identity, answer } = world();
    const restored = manager.restore();
    await vi.waitFor(() => expect(identity.refresh).toHaveBeenCalled());
    await manager.logout();
    answer(tokens({ exp: Math.floor(Date.now() / 1000) + 900 }));
    await restored;
    expect(manager.getState().status).toBe("anonymous");
    expect(await store.getSession()).toBeNull();
  });

  it.each(["body", "cookie"] as const)("a start-up refused with 401 does not take out who signed in meanwhile (%s)", async (transport) => {
    const { manager, store, identity, refuse } = world(1, transport);
    const restored = manager.restore();
    await vi.waitFor(() => expect(identity.refresh).toHaveBeenCalled());
    await manager.establish(sessionFromTokens(tokens({ exp: Math.floor(Date.now() / 1000) + 900, sub: "u-new" })));
    refuse(toApiError(401, "c"));
    expect((await restored).session?.userId).toBe("u-new");
    expect((await store.getSession())?.userId).toBe("u-new");
  });

  it.each([["signing in as someone else", "u-new"], ["signing out", undefined]])("%s during a slow keychain write has the last word", async (_how, user) => {
    const { manager, store, identity, answer } = world();
    const write = store.setSession.bind(store);
    let release!: () => void;
    const slow = vi.spyOn(store, "setSession").mockImplementationOnce(async (session) => { await new Promise<void>((resolve) => { release = resolve; }); await write(session); });
    const restored = manager.restore();
    await vi.waitFor(() => expect(identity.refresh).toHaveBeenCalled());
    const exp = Math.floor(Date.now() / 1000) + 900;
    answer(tokens({ exp }));
    await vi.waitFor(() => expect(slow).toHaveBeenCalledOnce());
    const change = user ? manager.establish(sessionFromTokens(tokens({ exp, sub: user }))) : manager.logout();
    release();
    await Promise.all([restored, change]);
    expect((await store.getSession())?.userId).toBe(user);
    expect(manager.getState().session?.userId).toBe(user);
  });
});
