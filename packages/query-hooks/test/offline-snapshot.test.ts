import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { toApiError } from "@rsvp/api-client";
import { isSavedCopy, OFFLINE_MAX_AGE_MS, OfflineSnapshot, queryKeys, type SavedEntry } from "../src/index";

const NOW = Date.now();
const FRESH = { updatedAt: null, lastEventAt: null, pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 };
const summary = (celebrationId: string, total: number) => ({ celebrationId, total, confirmed: 0, declined: 0, pending: total, companions: 0, openCompanionRequests: 0, freshness: FRESH });
const page = (total: number, offset = 0, name = "Ana") => ({ items: [{ guestId: `g-${offset}`, celebrationId: "c-1", name, status: "PENDING", groupId: null }], total, limit: 50, offset, freshness: FRESH });
const celebration = (id: string) => ({ id, version: 1, status: "DRAFT", content: { title: id }, settings: {} });

function world(options: { readonly maxChars?: number } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onChange = vi.fn();
  const snapshot = new OfflineSnapshot({ client, now: () => NOW, onChange, ...options });
  snapshot.reset(true);
  snapshot.start();
  const answer = (key: readonly unknown[], data: unknown) => client.fetchQuery({ queryKey: key, queryFn: async () => data });
  const saved = (): SavedEntry[] => JSON.parse(snapshot.serialize()) as SavedEntry[];
  return { client, snapshot, onChange, answer, saved };
}
const totalOf = (client: QueryClient, id = "c-1") => (client.getQueryData(queryKeys.guest.summary(id)) as { total: number } | undefined)?.total;

describe("carril A · copies in memory", () => {
  it("a query created after the file was read opens with its copy, is asked again at once and then shows the answer", async () => {
    const { client, snapshot } = world();
    snapshot.load([{ k: queryKeys.guest.summary("c-1"), t: NOW - 60_000, d: summary("c-1", 7) }]);
    const queryFn = vi.fn(async () => summary("c-1", 9));
    const observer = new QueryObserver(client, { queryKey: queryKeys.guest.summary("c-1"), queryFn, staleTime: Number.POSITIVE_INFINITY });
    const stop = observer.subscribe(() => undefined);
    expect((observer.getCurrentResult().data as { total: number }).total).toBe(7);
    expect(isSavedCopy(client, queryKeys.guest.summary("c-1"))).toBe(true);
    await vi.waitFor(() => expect(totalOf(client)).toBe(9));
    expect(isSavedCopy(client, queryKeys.guest.summary("c-1"))).toBe(false);
    stop();
  });

  it("an equal answer also stops being a copy", async () => {
    const { client, snapshot, answer } = world();
    snapshot.load([{ k: queryKeys.guest.summary("c-1"), t: NOW - 1, d: summary("c-1", 7) }]);
    await answer(queryKeys.guest.summary("c-1"), summary("c-1", 7));
    expect(isSavedCopy(client, queryKeys.guest.summary("c-1"))).toBe(false);
  });

  it("a copy never replaces what the server already answered in this run, even with a later date", async () => {
    const { client, snapshot, answer } = world();
    await answer(queryKeys.guest.summary("c-1"), summary("c-1", 9));
    snapshot.load([{ k: queryKeys.guest.summary("c-1"), t: NOW + 1000, d: summary("c-1", 7) }]);
    expect(totalOf(client)).toBe(9);
  });

  it("a query already waiting when the file is read takes its copy, and leaving the screen before the answer does not lose it", async () => {
    const { client, snapshot } = world();
    const options = { queryKey: queryKeys.guest.summary("c-1"), queryFn: ({ signal }: { signal: AbortSignal }) => new Promise((_, reject) => { signal.addEventListener("abort", () => reject(signal.reason)); }) };
    const stop = new QueryObserver(client, options).subscribe(() => undefined);
    snapshot.load([{ k: queryKeys.guest.summary("c-1"), t: NOW - 1, d: summary("c-1", 7) }]);
    expect(totalOf(client)).toBe(7);
    stop();
    await Promise.resolve();
    const again = new QueryObserver(client, options).subscribe(() => undefined);
    expect(totalOf(client)).toBe(7);
    again();
  });

  it("drops what expired (30 days), what is dated in the future and what no rule allows", () => {
    const { client, snapshot } = world();
    snapshot.load([
      { k: queryKeys.guest.summary("c-1"), t: NOW - OFFLINE_MAX_AGE_MS - 1, d: summary("c-1", 1) }, { k: queryKeys.guest.summary("c-2"), t: NOW + 3_600_000, d: summary("c-2", 1) },
      { k: queryKeys.identity.me, t: NOW, d: { email: "x@example.invalid" } }, null, "roto", { k: "x", t: "y" }
    ]);
    expect(snapshot.size).toBe(0);
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    snapshot.load({ not: "a list" });
    expect(snapshot.size).toBe(0);
  });

  it("one celebration never gets the copy of another", () => {
    const { client, snapshot } = world();
    snapshot.load([{ k: queryKeys.guest.summary("c-1"), t: NOW, d: summary("c-1", 7) }]);
    new QueryObserver(client, { queryKey: queryKeys.guest.summary("c-2"), queryFn: () => new Promise(() => undefined) }).subscribe(() => undefined);
    expect(totalOf(client, "c-2")).toBeUndefined();
  });

  it("past the size limit the newest copies stay", () => {
    const { snapshot, saved } = world({ maxChars: 700 });
    snapshot.load([1, 2, 3, 4, 5].map((n) => ({ k: queryKeys.guest.summary(`c-${n}`), t: NOW - n * 1000, d: summary(`c-${n}`, n) })));
    const kept = saved().map((entry) => entry.k[1]);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(5);
    expect(kept).toEqual(["c-1", "c-2", "c-3", "c-4"].slice(0, kept.length));
  });

  it("a celebration that left the list, or answers 403, leaves the phone with its guests", async () => {
    const { answer, client, saved } = world();
    await answer(queryKeys.guest.summary("c-1"), summary("c-1", 1));
    await answer(queryKeys.guest.summary("c-2"), summary("c-2", 1));
    await answer(queryKeys.celebration.all, { items: [celebration("c-2")] });
    expect(saved().map((entry) => entry.k)).toEqual(expect.arrayContaining([queryKeys.celebration.all, queryKeys.guest.summary("c-2")]));
    expect(saved()).toHaveLength(2);
    await client.fetchQuery({ queryKey: queryKeys.celebration.detail("c-2"), queryFn: () => Promise.reject(toApiError(403, "c")) }).catch(() => undefined);
    expect(saved().map((entry) => entry.k)).toEqual([queryKeys.celebration.all]);
  });

  it("when the total of the list changes, the pages read before go: they may name an erased guest", async () => {
    const { answer, saved } = world();
    await answer(queryKeys.guest.list("c-1", { limit: 50, offset: 50 }), page(51, 50, "Borrada"));
    await answer(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), page(50));
    expect(JSON.stringify(saved())).not.toContain("Borrada");
    expect(saved()).toHaveLength(1);
  });

  it("what was dropped before the file could be read does not come back with it", async () => {
    const { answer, client, snapshot, saved } = world();
    await answer(queryKeys.celebration.all, { items: [celebration("c-1"), celebration("c-3")] });
    await answer(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), page(50));
    await client.fetchQuery({ queryKey: queryKeys.celebration.detail("c-3"), queryFn: () => Promise.reject(toApiError(403, "c")) }).catch(() => undefined);
    snapshot.load([
      { k: queryKeys.guest.list("c-1", { limit: 50, offset: 50 }), t: NOW - 1, d: page(51, 50, "Borrada") }, { k: queryKeys.guest.summary("c-2"), t: NOW - 1, d: summary("c-2", 1) },
      { k: queryKeys.guest.summary("c-3"), t: NOW - 1, d: summary("c-3", 1) }, { k: queryKeys.guest.summary("c-1"), t: NOW - 1, d: summary("c-1", 50) }
    ]);
    expect(saved().map((entry) => entry.k)).toEqual(expect.arrayContaining([queryKeys.celebration.all, queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), queryKeys.guest.summary("c-1")]));
    expect(saved()).toHaveLength(3);
  });

  it("the same data read again only asks for a late write", async () => {
    const { answer, onChange } = world();
    await answer(queryKeys.guest.summary("c-1"), summary("c-1", 1));
    await answer(queryKeys.guest.summary("c-1"), summary("c-1", 1));
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });
});
