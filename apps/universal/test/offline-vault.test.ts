import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@rsvp/query-hooks";
import { FORMAT_VERSION, open, PIECE_BYTES, seal } from "../src/offline/cipher";
import { OfflineKeeper, READ_AGAIN_MS, TOUCH_AFTER_MS, WRITE_AFTER_MS } from "../src/offline/keeper";
import { systemRandom } from "../src/offline/random";
import { accountTag, offlineVault, type OfflineVault } from "../src/offline/vault";
import { offlineVault as webVault } from "../src/offline/vault.web";
import { failSecureStoreReads, resetSecureStore, secureStoreSnapshot } from "./stubs/expo-secure-store";
import { writtenBytes } from "./stubs/expo-file-system";

const vault = offlineVault as OfflineVault;
const FILE = `file:///document/rsvp-offline-v${FORMAT_VERSION}.bin`;
const now = (): Promise<void> => Promise.resolve();
const key = new Uint8Array(32).fill(7);
const prefix = new Uint8Array(20).fill(9);
const yes = (): boolean => true;
const FRESH = { updatedAt: null, lastEventAt: null, pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 };
const PHONE = "+59170012345";
const EMAIL = "rosa@example.invalid";
const TOKEN = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1In0.c2lnbmF0dXJlLXNpZ25hdHVyZQ";
const page = (offset: number, total: number, size = 50) => ({ total, limit: size, offset, freshness: FRESH, items: Array.from({ length: Math.min(size, total - offset) }, (_, i) => ({ guestId: `g-${offset + i}`, celebrationId: "c-1", name: `Invitada Número ${offset + i} ${PHONE}`, email: EMAIL, phone: PHONE, token: TOKEN, locale: "es-BO", groupId: "gr-1", status: "PENDING", allowedCompanions: 1, requestedCompanions: 0, approvedCompanions: 0 })) });

beforeEach(() => { resetSecureStore(); writtenBytes.clear(); });
afterEach(() => { vi.useRealTimers(); });

describe("carril A · the sealed file", () => {
  it("opens with its key and account, across several pieces and with accents", async () => {
    const text = "Ñandú · José · 🎉 ".repeat(4_000);
    const file = await seal(text, key, "cuenta", prefix, now);
    expect(await open(file, key, "cuenta", now)).toBe(text);
    expect(await open(await seal("", key, "cuenta", prefix, now), key, "cuenta", now)).toBe("");
    expect(new TextDecoder("latin1").decode(file)).not.toContain("Jos");
  });

  it("does not open damaged, cut, with pieces swapped, of another version, of another account or with another key", async () => {
    const file = await seal("x".repeat(40_000), key, "cuenta", prefix, now);
    const changed = (edit: (bytes: Uint8Array) => Uint8Array | void): Uint8Array => { const copy = file.slice(); return edit(copy) ?? copy; };
    const piece = PIECE_BYTES + 16;
    const cases: readonly Uint8Array[] = [
      changed((b) => { b[100] = (b[100] ?? 0) ^ 1; }), changed((b) => { b[4] = FORMAT_VERSION + 1; }), changed((b) => b.slice(0, -1)), changed((b) => b.slice(0, 25 + piece)), new Uint8Array(0), new Uint8Array(500),
      changed((b) => { b.set(file.slice(25 + piece, 25 + 2 * piece), 25); b.set(file.slice(25, 25 + piece), 25 + piece); })
    ];
    for (const broken of cases) expect(await open(broken, key, "cuenta", now)).toBeNull();
    expect(await open(file, key, "otra", now)).toBeNull();
    expect(await open(file, new Uint8Array(32), "cuenta", now)).toBeNull();
  });

  it("without the system's random generator there is no key: nothing is ever derived from Math.random", () => {
    expect(systemRandom(32, {})).toBeNull();
    expect(systemRandom(32, { expo: { uuidv4: () => "00000000-0000-4000-8000-000000000000" } })).toBeNull();
    let n = 0;
    const uuidv4 = (): string => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
    const [a, b] = [systemRandom(32, { expo: { uuidv4 } }), systemRandom(32, { expo: { uuidv4 } })];
    expect(a).toHaveLength(32);
    expect(a).not.toEqual(b);
  });
});

describe("carril A · the vault of the phone", () => {
  it("only the key goes to the keychain; the file does not show the data or the account's id", async () => {
    await vault.write("user-ana", "[\"Tía Rosa\"]", yes);
    expect([...secureStoreSnapshot().keys()]).toEqual(["rsvp.offline.key"]);
    expect(secureStoreSnapshot().get("rsvp.offline.key")).toMatch(/^[0-9a-f]{32}\.[0-9a-f]{64}$/);
    const raw = new TextDecoder("latin1").decode(writtenBytes.get(FILE));
    expect(raw).not.toContain("Rosa");
    expect(accountTag("user-ana")).not.toContain("ana");
    expect(await vault.read("user-ana")).toBe("[\"Tía Rosa\"]");
  });

  it("another account cannot open it, and trying removes it", async () => {
    await vault.write("user-ana", "[1]", yes);
    expect(await vault.read("user-beto")).toBeNull();
    expect(writtenBytes.size).toBe(0);
  });

  it("clear takes the file and the key", async () => {
    await vault.write("user-ana", "[1]", yes);
    await vault.clear();
    expect(writtenBytes.size + secureStoreSnapshot().size).toBe(0);
    await vault.clear();
  });

  it("a keychain that cannot be read now does not cost the file", async () => {
    await vault.write("user-ana", "[1]", yes);
    failSecureStoreReads(true);
    await expect(vault.read("user-ana")).rejects.toThrow();
    failSecureStoreReads(false);
    expect(await vault.read("user-ana")).toBe("[1]");
  });

  it("the web keeps nothing", () => { expect(webVault).toBeNull(); });
});

describe("carril A · from the cache to the file", () => {
  const signedIn = async (user = "user-ana") => {
    const client = new QueryClient();
    const keeper = new OfflineKeeper(client, vault);
    keeper.start();
    keeper.select(user);
    await keeper.open();
    return { client, keeper, answer: (k: readonly unknown[], data: unknown) => client.fetchQuery({ queryKey: k, queryFn: async () => data }) };
  };

  it("no phone, e-mail or token reaches the file, and the next start has the names", async () => {
    const { keeper, answer } = await signedIn();
    await answer(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), page(0, 20));
    await answer([...queryKeys.gift.list("c-1"), "host"], { items: [{ id: "i-1", title: "Olla", price: { amountMinor: 1, currency: "BOB" }, status: "AVAILABLE", source: "EXTERNAL", externalUrl: `https://x.invalid/${TOKEN}`, reservedByName: "Tío Secreto" }], leadContext: TOKEN, partnerPriorityEnabled: false });
    await answer(queryKeys.identity.me, { email: EMAIL, phone: PHONE });
    await keeper.flush();
    const text = await vault.read("user-ana") ?? "";
    expect(text).toContain("Invitada Número 0");
    expect(text).toContain("Olla");
    for (const secret of [PHONE, "70012345", EMAIL, TOKEN, "Tío Secreto", "identity"]) expect(text).not.toContain(secret);

    const next = await signedIn();
    expect(next.keeper.isReady()).toBe(true);
    await next.client.prefetchQuery({ queryKey: queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), queryFn: () => Promise.reject(new TypeError("Network request failed")), retry: false });
    expect(JSON.stringify(next.client.getQueryData(queryKeys.guest.list("c-1", { limit: 50, offset: 0 })))).toContain("Invitada Número 0");
  });

  it("the keychain refuses once at the start: the good file is not written over, and its copies show at the next try", async () => {
    const list = queryKeys.guest.list("c-1", { limit: 50, offset: 0 });
    const SUMMARY = { celebrationId: "c-1", total: 50, confirmed: 0, declined: 0, pending: 50, freshness: FRESH };
    const first = await signedIn();
    await first.answer(list, page(0, 50));
    await first.keeper.flush();
    const file = writtenBytes.get(FILE);

    vi.useFakeTimers();
    failSecureStoreReads(true);
    const next = await signedIn();
    expect(next.keeper.isReady()).toBe(true);
    void next.client.prefetchQuery({ queryKey: list, queryFn: () => new Promise(() => undefined) });
    await next.answer(queryKeys.guest.summary("c-1"), SUMMARY);
    await next.keeper.flush();
    expect(writtenBytes.get(FILE)).toBe(file);
    expect(next.client.getQueryData(list)).toBeUndefined();

    failSecureStoreReads(false);
    await vi.advanceTimersByTimeAsync(READ_AGAIN_MS[1] + WRITE_AFTER_MS + 1_000);
    expect(JSON.stringify(next.client.getQueryData(list))).toContain("Invitada Número 49");
    vi.useRealTimers();
    const text = await vault.read("user-ana") ?? "";
    expect(text).toContain("Invitada Número 49");
    expect(text).toContain("summary");
  });

  it("a keychain that keeps refusing is asked ever more slowly, and nothing is written", async () => {
    vi.useFakeTimers();
    const read = vi.fn(() => Promise.reject(new Error("User interaction is not allowed")));
    const write = vi.fn(async () => undefined);
    const keeper = new OfflineKeeper(new QueryClient(), { read, write, clear: async () => undefined });
    keeper.start();
    keeper.select("user-ana");
    await keeper.open();
    await vi.advanceTimersByTimeAsync(22_000);
    expect(read).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(59_000);
    expect(read).toHaveBeenCalledTimes(4);
    expect(write).not.toHaveBeenCalled();
  });

  it("a damaged file does not stop the start: it is removed and the app works without copies", async () => {
    const { keeper, answer } = await signedIn();
    await answer(queryKeys.guest.summary("c-1"), { celebrationId: "c-1", total: 1, confirmed: 0, declined: 0, pending: 1, freshness: FRESH });
    await keeper.flush();
    writtenBytes.set(FILE, new Uint8Array([1, 2, 3]));
    const next = await signedIn();
    expect(next.keeper.isReady()).toBe(true);
    expect(next.client.getQueryCache().getAll()).toHaveLength(0);
    expect(writtenBytes.has(FILE)).toBe(false);
  });

  it("signing out while it is being encrypted leaves no file and no key", async () => {
    const { client, keeper, answer } = await signedIn();
    await answer(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), page(0, 50));
    const writing = keeper.flush();
    keeper.select(null);
    client.clear();
    await Promise.all([writing, keeper.wipe()]);
    expect(writtenBytes.size + secureStoreSnapshot().size).toBe(0);
    await answer(queryKeys.guest.summary("c-1"), { celebrationId: "c-1", total: 1, confirmed: 0, declined: 0, pending: 1, freshness: FRESH });
    await keeper.flush();
    expect(writtenBytes.size).toBe(0);
  });

  it("another account never sees the copies of the previous one", async () => {
    const { client, keeper, answer } = await signedIn("user-ana");
    await answer(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), page(0, 5));
    await keeper.flush();
    keeper.select("user-beto");
    client.clear();
    await keeper.open();
    await client.prefetchQuery({ queryKey: queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), queryFn: () => Promise.reject(new TypeError("x")), retry: false });
    expect(client.getQueryData(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }))).toBeUndefined();
    expect(writtenBytes.size).toBe(0);
  });

  it("several answers go in one write, and the same data read again waits a minute", async () => {
    vi.useFakeTimers();
    const write = vi.fn(async (_user: string, _text: string, _current: () => boolean) => undefined);
    const client = new QueryClient();
    const keeper = new OfflineKeeper(client, { read: async () => null, write, clear: async () => undefined });
    keeper.start();
    keeper.select("user-ana");
    await keeper.open();
    const read = () => client.fetchQuery({ queryKey: queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), queryFn: async () => page(0, 500) });
    for (let i = 0; i < 10; i++) await client.fetchQuery({ queryKey: queryKeys.guest.list("c-1", { limit: 50, offset: i * 50 }), queryFn: async () => page(i * 50, 500) });
    expect(write).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(WRITE_AFTER_MS);
    expect(write).toHaveBeenCalledTimes(1);
    expect((JSON.parse(write.mock.calls[0]?.[1] ?? "[]") as unknown[]).length).toBe(10);
    await read();
    await vi.advanceTimersByTimeAsync(TOUCH_AFTER_MS - 1);
    expect(write).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("500 guests: between one piece and the next the screen can draw", async () => {
    const { client, keeper } = await signedIn();
    for (let i = 0; i < 10; i++) await client.fetchQuery({ queryKey: queryKeys.guest.list("c-1", { limit: 50, offset: i * 50 }), queryFn: async () => page(i * 50, 500) });
    let frames = 0;
    let going = true;
    const tick = (): void => { frames += 1; if (going) setTimeout(tick, 0); };
    setTimeout(tick, 0);
    await keeper.flush();
    going = false;
    const size = writtenBytes.get(FILE)?.length ?? 0;
    expect(size).toBeGreaterThan(50_000);
    expect(frames).toBeGreaterThanOrEqual(Math.floor(size / PIECE_BYTES));
  });
});
