import { focusManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequestTimeoutError, toApiError } from "@rsvp/api-client";
import { connectionFailure, ConnectionMonitor, OfflineSnapshot, queryKeys, shownBy } from "../src/index";

const lost = () => new TypeError("Network request failed");
const FRESH = { updatedAt: null, lastEventAt: null, pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 };
const SUMMARY = { celebrationId: "c-1", total: 3, confirmed: 0, declined: 0, pending: 3, companions: 0, openCompanionRequests: 0, freshness: FRESH };
const KEY = queryKeys.guest.summary("c-1");

function world(online?: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const server = { answer: (): Promise<unknown> => Promise.resolve(SUMMARY), probe: (): Promise<unknown> => Promise.resolve({}) };
  const probe = vi.fn(() => server.probe());
  const monitor = new ConnectionMonitor({ client, probe, browserOnline: () => online });
  const stops = [monitor.start()];
  const read = vi.fn(() => server.answer());
  const watch = (key: readonly unknown[] = KEY, queryFn: () => Promise<unknown> = read): void => { stops.push(new QueryObserver(client, { queryKey: key, queryFn }).subscribe(() => undefined)); };
  return { client, monitor, server, probe, read, watch, stop: () => stops.forEach((stop) => stop()) };
}
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-12-25T14:28:00Z") }); });
afterEach(() => { focusManager.setFocused(undefined); vi.useRealTimers(); });

describe("carril A · the connection, deduced from the requests", () => {
  it("tells no network from a server that does not attend, and an answer is never a connection problem", () => {
    expect(connectionFailure(lost())).toBe("offline");
    expect(connectionFailure(lost(), true)).toBe("server");
    expect(connectionFailure(new RequestTimeoutError("/x", 15_000))).toBe("server");
    expect(connectionFailure(toApiError(503, "c"))).toBe("server");
    for (const status of [400, 401, 403, 404, 409, 422, 429]) expect(connectionFailure(toApiError(status, "c"))).toBeNull();
    expect(connectionFailure(Object.assign(new Error("cancelled"), { name: "AbortError" }))).toBeNull();
  });

  it("offline: says the hour of what is on screen, asks the gateway now and then, and re-reads by itself when it is back", async () => {
    const { monitor, server, probe, read, watch, client, stop } = world();
    watch();
    await settle();
    const readAt = Date.now();
    expect(monitor.snapshot()).toEqual({ problem: null, dataAt: null });

    server.answer = () => Promise.reject(lost());
    server.probe = () => Promise.reject(lost());
    await vi.advanceTimersByTimeAsync(60_000);
    await client.refetchQueries({ queryKey: KEY });
    await settle();
    expect(monitor.snapshot()).toEqual({ problem: "offline", dataAt: readAt });
    expect(client.getQueryData(KEY)).toEqual(SUMMARY);

    await vi.advanceTimersByTimeAsync(4_000);
    expect(probe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(7_000);
    expect(probe).toHaveBeenCalledTimes(1);
    const asked = read.mock.calls.length;
    server.answer = () => Promise.resolve({ ...SUMMARY, total: 4 });
    server.probe = () => Promise.resolve({});
    await vi.advanceTimersByTimeAsync(2_000);
    expect(read.mock.calls.length).toBe(asked + 1);
    expect(monitor.snapshot().problem).toBeNull();
    expect((client.getQueryData(KEY) as { total: number }).total).toBe(4);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(probe).toHaveBeenCalledTimes(2);
    stop();
  });

  it("503 is the server; an optional feature switched off (503 of a read the phone does not keep) is not", async () => {
    const { monitor, server, watch, stop } = world();
    watch(queryKeys.guest.emailStatus("c-1"), () => Promise.reject(toApiError(503, "c")));
    await settle();
    expect(monitor.snapshot().problem).toBeNull();
    server.answer = () => Promise.reject(toApiError(503, "c"));
    watch();
    await settle();
    expect(monitor.snapshot()).toEqual({ problem: "server", dataAt: null });
    stop();
  });

  it("the server is back: what failed with nothing to show, kept by the phone or not, is read again without anyone pressing", async () => {
    const { client, monitor, server, watch, stop } = world();
    watch();
    await settle();
    let up = false;
    const answer = (value: unknown) => () => (up ? Promise.resolve(value) : Promise.reject(toApiError(503, "c")));
    const email = queryKeys.guest.emailStatus("c-1");
    server.answer = answer(SUMMARY);
    server.probe = answer({});
    watch(email, answer([]));
    watch(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), answer({ items: [] }));
    await client.refetchQueries({ queryKey: KEY });
    await settle();
    expect(monitor.snapshot().problem).toBe("server");
    expect(client.getQueryState(email)?.status).toBe("error");
    up = true;
    await vi.advanceTimersByTimeAsync(4_000);
    expect(monitor.snapshot().problem).toBeNull();
    for (const query of client.getQueryCache().getAll()) expect(query.state.status).toBe("success");
    stop();
  });

  it("the gateway up with a service down: a read with nothing to show keeps its error while it is asked, and is read as soon as it answers", async () => {
    const { client, monitor, server, read, watch, stop } = world();
    server.answer = () => Promise.reject(toApiError(503, "c"));
    watch();
    await settle();
    const seen: string[] = [];
    const unwatch = client.getQueryCache().subscribe((event) => { seen.push(event.query.state.status); });
    await vi.advanceTimersByTimeAsync(32_000);
    expect(read.mock.calls.length).toBe(4);
    expect(seen.filter((status) => status === "pending")).toEqual([]);
    server.answer = () => Promise.resolve(SUMMARY);
    await vi.advanceTimersByTimeAsync(30_000);
    unwatch();
    expect(client.getQueryData(KEY)).toEqual(SUMMARY);
    expect(monitor.snapshot().problem).toBeNull();
    stop();
  });

  it("does not ask with the app in the background; on return it asks at once", async () => {
    const { server, probe, watch, stop } = world();
    server.answer = () => Promise.reject(lost());
    server.probe = () => Promise.reject(lost());
    watch();
    await settle();
    focusManager.setFocused(false);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(probe).not.toHaveBeenCalled();
    focusManager.setFocused(true);
    await settle();
    expect(probe).toHaveBeenCalledTimes(1);
    stop();
  });

  it("one read that keeps failing while the others work does not start a loop of requests", async () => {
    const { server, read, watch, stop } = world();
    server.answer = () => Promise.reject(lost());
    watch();
    watch(queryKeys.celebration.all, () => Promise.resolve({ items: [] }));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read.mock.calls.length).toBeLessThan(20);
    stop();
  });

  it("a write that did not arrive is told too, and the next answer clears it", async () => {
    const { client, monitor, stop } = world();
    await client.getMutationCache().build(client, { mutationFn: () => Promise.reject(lost()), networkMode: "always" }).execute(undefined).catch(() => undefined);
    await settle();
    expect(monitor.snapshot().problem).toBe("offline");
    await vi.advanceTimersByTimeAsync(4_000);
    expect(monitor.snapshot().problem).toBeNull();
    stop();
  });

  it.each([["no answer", lost(), undefined], ["no answer, in a browser with network", lost(), true], ["no answer in time", new RequestTimeoutError("/x", 30_000), undefined]] as const)("a write with %s may have been applied: what is on screen is read again, fresh or not, and the screen can know it", async (_name, error, online) => {
    const { client, monitor, read, watch, stop } = world(online);
    client.setQueryDefaults(KEY, { staleTime: 600_000 });
    watch();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    await client.getMutationCache().build(client, { mutationFn: () => Promise.reject(error), networkMode: "always" }).execute(undefined).catch(() => undefined);
    expect(monitor.wasReadAgain(error)).toBe(false);
    await vi.advanceTimersByTimeAsync(4_500);
    expect(read).toHaveBeenCalledTimes(2);
    expect(monitor.wasReadAgain(error)).toBe(true);
    expect(monitor.snapshot().problem).toBeNull();
    stop();
  });

  it("while nothing answers it is not said to be read again; a 503 to a write also reads again, without speaking for the server", async () => {
    const { client, monitor, server, read, watch, stop } = world();
    watch();
    await settle();
    const write = (error: unknown) => client.getMutationCache().build(client, { mutationFn: () => Promise.reject(error), networkMode: "always" }).execute(undefined).catch(() => undefined);
    const error = lost();
    server.probe = () => Promise.reject(lost());
    await write(error);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(monitor.wasReadAgain(error)).toBe(false);
    expect(read).toHaveBeenCalledTimes(1);
    server.probe = () => Promise.resolve({});
    await vi.advanceTimersByTimeAsync(30_000);
    expect(monitor.wasReadAgain(error)).toBe(true);
    expect(read).toHaveBeenCalledTimes(2);
    await write(toApiError(503, "c", { title: "Unavailable", status: 503 }));
    await settle();
    expect(read).toHaveBeenCalledTimes(3);
    expect(monitor.snapshot().problem).toBeNull();
    stop();
  });

  describe("the write is only said to be read again when the reads that show it really came back", () => {
    const PREFERENCES = queryKeys.notification.preferences("c-1");
    const write = (client: QueryClient, error: unknown, options: object = {}) => client.getMutationCache().build(client, { mutationFn: () => Promise.reject(error), networkMode: "always", ...options }).execute(undefined).catch(() => undefined);

    it.each([["cut", lost], ["answered 503", () => toApiError(503, "c")], ["answered 500", () => toApiError(500, "c")]] as const)("the probe answers 200 and the reads are %s: it stays in doubt, is asked again, and clears when they return", async (_name, failure) => {
      const { client, monitor, server, read, watch, stop } = world();
      watch();
      await settle();
      const error = lost();
      server.answer = () => Promise.reject(failure());
      await write(client, error);
      await vi.advanceTimersByTimeAsync(90_000);
      const asked = read.mock.calls.length;
      expect(asked).toBeGreaterThan(2);
      expect(asked).toBeLessThan(15);
      expect(monitor.wasReadAgain(error)).toBe(false);
      expect(monitor.snapshot().problem).not.toBeNull();
      server.answer = () => Promise.resolve({ ...SUMMARY, total: 9 });
      const heard = vi.fn();
      const off = monitor.subscribe(heard);
      await vi.advanceTimersByTimeAsync(31_000);
      off();
      expect(monitor.wasReadAgain(error)).toBe(true);
      expect(heard).toHaveBeenCalled();
      expect((client.getQueryData(KEY) as { total: number }).total).toBe(9);
      const settled = read.mock.calls.length;
      await vi.advanceTimersByTimeAsync(120_000);
      expect(read.mock.calls.length).toBe(settled);
      stop();
    });

    it("another request that works, a read or a write, does not speak for the one on screen that fails", async () => {
      const { client, monitor, server, watch, stop } = world();
      watch();
      watch(queryKeys.celebration.all, () => Promise.resolve({ items: [] }));
      await settle();
      const error = lost();
      server.answer = () => Promise.reject(lost());
      await write(client, error);
      for (let turn = 0; turn < 4; turn += 1) {
        await client.refetchQueries({ queryKey: queryKeys.celebration.all });
        await client.getMutationCache().build(client, { mutationFn: () => Promise.resolve(1), networkMode: "always" }).execute(undefined);
        await vi.advanceTimersByTimeAsync(5_000);
        expect(monitor.wasReadAgain(error)).toBe(false);
      }
      server.answer = () => Promise.resolve(SUMMARY);
      await vi.advanceTimersByTimeAsync(31_000);
      expect(monitor.wasReadAgain(error)).toBe(true);
      stop();
    });

    it("an optional feature that answers 503 does not hold it back, with an old value on screen or with nothing", async () => {
      const { client, monitor, watch, stop } = world();
      let on = true;
      watch();
      watch(queryKeys.guest.emailStatus("c-1"), () => (on ? Promise.resolve([]) : Promise.reject(toApiError(503, "c"))));
      watch(queryKeys.guest.rsvps("c-1"), () => Promise.reject(toApiError(503, "c")));
      await settle();
      on = false;
      const error = lost();
      await write(client, error);
      await vi.advanceTimersByTimeAsync(4_500);
      expect(monitor.wasReadAgain(error)).toBe(true);
      stop();
    });

    it("unless it is the read that shows the change: then its 503 leaves the doubt, and it is asked again although the frame has nothing to say", async () => {
      const { client, monitor, watch, stop } = world();
      let on = true;
      const preferences = vi.fn(() => (on ? Promise.resolve({ channels: {} }) : Promise.reject(toApiError(503, "c"))));
      watch();
      watch(PREFERENCES, preferences);
      await settle();
      on = false;
      const error = lost();
      await write(client, error, shownBy(PREFERENCES));
      await vi.advanceTimersByTimeAsync(60_000);
      expect(monitor.wasReadAgain(error)).toBe(false);
      expect(monitor.snapshot().problem).toBeNull();
      expect(preferences.mock.calls.length).toBeGreaterThan(2);
      on = true;
      await vi.advanceTimersByTimeAsync(31_000);
      expect(monitor.wasReadAgain(error)).toBe(true);
      stop();
    });

    it("a first load that was already on its way may bring the value from before: it is asked once more", async () => {
      const { client, monitor, server, read, watch, stop } = world();
      let first!: (value: unknown) => void;
      server.answer = () => new Promise((resolve) => { first = resolve; });
      watch();
      const error = lost();
      await write(client, error);
      await vi.advanceTimersByTimeAsync(4_500);
      expect(monitor.wasReadAgain(error)).toBe(false);
      server.answer = () => Promise.resolve({ ...SUMMARY, total: 9 });
      first(SUMMARY);
      await settle();
      await settle();
      expect(read).toHaveBeenCalledTimes(2);
      expect((client.getQueryData(KEY) as { total: number }).total).toBe(9);
      expect(monitor.wasReadAgain(error)).toBe(true);
      stop();
    });

    it("what the app writes in the cache by itself (undoing a switch) is not a read, and another person inherits no doubt", async () => {
      const { client, monitor, server, read, watch, stop } = world();
      watch();
      await settle();
      const error = lost();
      server.answer = () => Promise.reject(lost());
      await write(client, error);
      await vi.advanceTimersByTimeAsync(5_000);
      client.setQueryData(KEY, SUMMARY);
      await vi.advanceTimersByTimeAsync(5_000);
      expect(monitor.wasReadAgain(error)).toBe(false);
      server.answer = () => Promise.resolve(SUMMARY);
      monitor.reset();
      await settle();
      const asked = read.mock.calls.length;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(read.mock.calls.length).toBe(asked);
      stop();
    });

    it("leaving the screen that showed it ends the wait", async () => {
      const { client, monitor, watch, probe, stop } = world();
      watch();
      await settle();
      const error = lost();
      const other = new QueryObserver(client, { queryKey: queryKeys.guest.rsvps("c-1"), queryFn: () => Promise.reject(lost()) }).subscribe(() => undefined);
      await write(client, error);
      await vi.advanceTimersByTimeAsync(20_000);
      expect(monitor.wasReadAgain(error)).toBe(false);
      other();
      await vi.advanceTimersByTimeAsync(31_000);
      expect(monitor.wasReadAgain(error)).toBe(true);
      const asked = probe.mock.calls.length;
      await vi.advanceTimersByTimeAsync(120_000);
      expect(probe.mock.calls.length).toBe(asked);
      stop();
    });
  });

  it("a copy still on screen after 4 s says it is being updated and from when it is", async () => {
    const { client, monitor, server, watch, stop } = world();
    const snapshot = new OfflineSnapshot({ client });
    snapshot.reset(true);
    snapshot.start();
    const t = Date.now() - 3_600_000;
    snapshot.load([{ k: KEY, t, d: SUMMARY }]);
    let answer!: (value: unknown) => void;
    server.answer = () => new Promise((resolve) => { answer = resolve; });
    watch();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(monitor.snapshot().problem).toBeNull();
    await vi.advanceTimersByTimeAsync(1_500);
    expect(monitor.snapshot()).toEqual({ problem: "slow", dataAt: t });
    answer(SUMMARY);
    await settle();
    expect(monitor.snapshot().problem).toBeNull();
    stop();
  });
});
