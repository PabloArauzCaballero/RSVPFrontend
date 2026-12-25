import { focusManager, onlineManager, type Query, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { ApiError, RequestTimeoutError } from "@rsvp/api-client";
import { retryTransient } from "../policy.js";
import { offlineRule } from "./allow-list.js";
import { isSavedCopy } from "./snapshot.js";

/**
 * `offline`: requests do not leave or do not arrive. `server`: something answered for DOne that it cannot attend (502, 503, 504) or nothing
 * came back in time. `slow`: the phone's copy has been on screen for a while and its answer is still on the way.
 */
export type ConnectionProblem = "offline" | "server" | "slow";
export interface ConnectionState { readonly problem: ConnectionProblem | null; /** When the oldest data on screen was read (ms), or null when there is none. */ readonly dataAt: number | null }

/** Requests are not getting through; `slow` is only an answer that takes its time. */
export const isUnreachable = ({ problem }: ConnectionState): boolean => problem === "offline" || problem === "server";

const GATEWAY_DOWN: readonly number[] = [502, 503, 504];
/** What a failed request says about the connection; `null` when the server did answer (or the request was cancelled). */
export function connectionFailure(error: unknown, browserOnline?: boolean): "offline" | "server" | null {
  if (error instanceof ApiError) return GATEWAY_DOWN.includes(error.status) ? "server" : null;
  if (error instanceof RequestTimeoutError) return "server";
  // `fetch` only says «it failed». A browser knows whether it has a network; a phone without NetInfo does not, so there it is «no connection».
  if (error instanceof TypeError) return browserOnline === true ? "server" : "offline";
  return null;
}

/** A read that failed and has nothing to show, or whose failure is final (access lost, gone). With data on screen, a passing failure is told once, by the frame. */
export function loadFailed(query: { readonly isError: boolean; readonly data: unknown; readonly error: unknown }): boolean {
  return query.isError && (query.data === undefined || !retryTransient(0, query.error));
}

/**
 * For a mutation whose result is seen in reads the phone does not keep: after an answer that was lost, «revisa cómo quedó» waits for these too.
 * The reads it does keep always count.
 */
export const shownBy = (...keys: readonly QueryKey[]) => ({ meta: { shownBy: keys } });

/** A write without an answer: it may have been applied. */
interface LostWrite { readonly error: object; readonly shownBy: readonly QueryKey[]; /** False for a 503: that feature's own message stays, but the screen is read again all the same. */ readonly tell: boolean }

/** Two re-reads this close would chase a request that fails while the others work: the second one waits for the next probe. */
const REREAD_GAP_MS = 10_000;
const RETRY_DELAYS_MS = [4_000, 8_000, 15_000, 30_000] as const;
export const SLOW_AFTER_MS = 4_000;
const NOTHING: ConnectionState = { problem: null, dataAt: null };

export interface ConnectionMonitorOptions {
  readonly client: QueryClient;
  /** A cheap request to the gateway. Any answer means it is there. */
  readonly probe: () => Promise<unknown>;
  /** Only a browser knows (`navigator.onLine`). */
  readonly browserOnline?: () => boolean | undefined;
}

/**
 * Whether DOne can be reached, deduced from the app's own requests (there is no NetInfo in the binary). While it cannot, it asks the gateway now
 * and then, only with the app in front, and when it answers it re-reads what is on screen.
 */
export class ConnectionMonitor {
  private state: ConnectionState = NOTHING;
  private readonly failures = new Map<string, "offline" | "server">();
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private slowTimer: ReturnType<typeof setTimeout> | undefined;
  private slow = false;
  private attempt = 0;
  private rereadAt = 0;
  private probing = false;
  private queued = false;
  /** DOne could not be reached: when it can again, what failed meanwhile is read again. */
  private down = false;
  /** Writes whose answer was lost since the last re-read began: the next answer of anything starts another. */
  private unsure: LostWrite[] = [];
  /** Those a re-read was already started for. Each one stays until the reads that show it have succeeded. */
  private rereading: LostWrite[] = [];
  /** What succeeded since that re-read began. A read that was already on its way is not in it: it may carry the value from before the write. */
  private readonly readSince = new Set<string>();
  private readonly onTheirWay = new Set<string>();
  /** Failures of writes after which the screen was really read again. */
  private readonly readAgain = new WeakSet<object>();
  /** Reads being asked without touching the screen (`askQuietly`). */
  private readonly asking = new Set<string>();
  private stopped = true;
  private readonly client: QueryClient;
  private readonly probe: () => Promise<unknown>;
  private readonly browserOnline: () => boolean | undefined;

  constructor(options: ConnectionMonitorOptions) {
    this.client = options.client;
    this.probe = options.probe;
    this.browserOnline = options.browserOnline ?? (() => undefined);
  }

  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  readonly snapshot = (): ConnectionState => this.state;
  /** The write that failed with this error got no answer, and what is on screen was read again since. */
  wasReadAgain(error: unknown): boolean { return typeof error === "object" && error !== null && this.readAgain.has(error); }

  start(): () => void {
    this.stopped = false;
    const stops = [
      this.client.getQueryCache().subscribe((event) => {
        const hash = event.query.queryHash;
        if (event.type === "removed") { this.readSince.delete(hash); this.onTheirWay.delete(hash); if (this.failures.delete(hash)) this.update(); return; }
        if (event.type === "observerAdded" || event.type === "observerRemoved") { if (this.rereading.length || this.state.problem || this.savedOnScreen()) this.update(); return; }
        if (event.type !== "updated") return;
        const { action } = event;
        if (action.type === "success" && !action.manual) { this.answered(event.query); this.reached(hash); }
        else if (action.type === "error") { this.failed(hash, action.error, offlineRule(event.query.queryKey) !== null); if (this.rereading.length) this.update(); }
        // A second try after a deadline takes as long again: the person learns it after the first.
        else if (action.type === "failed" && action.error instanceof RequestTimeoutError) this.failed(hash, action.error, offlineRule(event.query.queryKey) !== null);
        else if (action.type === "setState") this.update();
      }),
      this.client.getMutationCache().subscribe((event) => {
        if (event.type !== "updated") return;
        if (event.action.type === "success") this.reached("mutation");
        // A write that did not arrive is only told as «no connection»: a 503 of one feature is that feature's own message.
        else if (event.action.type === "error") {
          const error: unknown = event.action.error;
          const kind = connectionFailure(error, this.browserOnline());
          this.failed("mutation", error, false);
          if (kind === null) return;
          const { shownBy: keys } = (event.mutation.meta ?? {}) as Partial<ReturnType<typeof shownBy>["meta"]>;
          this.unsure.push({ error: error as object, shownBy: keys ?? [], tell: !(error instanceof ApiError) });
          // The server did answer that it cannot attend: the frame leaves it to that feature's message, so nobody else would ask.
          if (error instanceof ApiError) { this.check(); return; }
          this.failures.set("mutation", kind);
          this.update();
        }
      }),
      onlineManager.subscribe((online) => { if (online) this.check(); this.update(); }),
      focusManager.subscribe((focused) => { if (focused && this.waiting()) this.check(); else this.schedule(); })
    ];
    return () => { this.stopped = true; stops.forEach((stop) => stop()); clearTimeout(this.timer); clearTimeout(this.slowTimer); this.timer = undefined; this.slowTimer = undefined; };
  }

  /** Another person: what failed for the previous one says nothing about this one's data. */
  reset(): void { this.failures.clear(); this.down = false; this.unsure = []; this.rereading = []; this.readSince.clear(); this.onTheirWay.clear(); this.attempt = 0; this.slow = false; clearTimeout(this.slowTimer); this.slowTimer = undefined; this.update(); }

  private failed(hash: string, error: unknown, essential: boolean): void {
    const kind = connectionFailure(error, this.browserOnline());
    if (kind === null) this.reached(hash);
    // One optional feature that is switched off answers 503 too: only the reads the phone keeps speak for the server. For those any passing
    // failure counts (500, 429): the screen goes on showing the data it had, so the frame has to say it is not today's.
    if (kind === "offline" || (essential && (kind !== null || retryTransient(0, error)))) { this.failures.set(hash, kind ?? "server"); this.update(); }
  }

  private reached(hash: string): void {
    this.failures.delete(hash);
    this.settle();
    // The network is back by the hand of another request: what failed while it was gone is read again now, not at the next probe.
    const lost = [...this.failures].filter(([, kind]) => kind === "offline");
    if (lost.length && Date.now() - this.rereadAt >= REREAD_GAP_MS) { for (const [other] of lost) this.failures.delete(other); this.reread(false); }
    this.update();
  }

  private unreachable(): boolean { return isUnreachable(this.state); }
  /** Something is still to be asked: DOne does not answer, or a write is not confirmed yet. */
  private waiting(): boolean { return this.unreachable() || this.rereading.length > 0; }
  private onScreen(): readonly Query[] { return this.client.getQueryCache().getAll().filter((query) => query.isActive()); }
  private savedOnScreen(): boolean { return this.onScreen().some((query) => isSavedCopy(this.client, query.queryKey)); }

  private next(): ConnectionState {
    const kinds = [...this.failures.values()];
    const waiting = this.savedOnScreen();
    if (!waiting) { this.slow = false; clearTimeout(this.slowTimer); this.slowTimer = undefined; }
    else if (!this.slow && this.slowTimer === undefined && !this.stopped) this.slowTimer = setTimeout(() => { this.slow = true; this.update(); }, SLOW_AFTER_MS);
    const problem: ConnectionProblem | null = !onlineManager.isOnline() || kinds.includes("offline") ? "offline" : kinds.length ? "server" : waiting && this.slow ? "slow" : null;
    if (problem === null) return NOTHING;
    const times = this.onScreen().filter((query) => query.state.data !== undefined && query.state.dataUpdatedAt > 0 && (problem !== "slow" || isSavedCopy(this.client, query.queryKey))).flatMap((query) => {
      const rule = offlineRule(query.queryKey);
      return rule && rule.name !== "eventTypes" ? [query.state.dataUpdatedAt] : [];
    });
    return { problem, dataAt: times.length ? Math.min(...times) : null };
  }

  /** Coalesced to the end of the task: a cache event can arrive while a component renders, and one failure brings several. */
  private update(): void {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      if (this.stopped) return;
      const next = this.next();
      const changed = next.problem !== this.state.problem || next.dataAt !== this.state.dataAt;
      this.state = next;
      const told = this.confirm();
      // The notice goes away together with the errors it explained: before the screens hear of it, whatever failed meanwhile is on its way again.
      if (this.unreachable()) this.down = true;
      else if (this.down) { this.down = false; this.recover(); }
      if (changed || told) this.listeners.forEach((listener) => listener());
      this.schedule();
    });
  }

  private schedule(): void {
    if (this.stopped || !this.waiting() || !focusManager.isFocused()) { clearTimeout(this.timer); this.timer = undefined; if (!this.waiting()) this.attempt = 0; return; }
    if (this.timer !== undefined || this.probing) return;
    const delay = RETRY_DELAYS_MS[Math.min(this.attempt, RETRY_DELAYS_MS.length - 1)];
    this.timer = setTimeout(() => { this.timer = undefined; this.check(); }, delay);
  }

  /** Asks the gateway now. */
  private check(): void {
    if (this.probing || this.stopped) return;
    this.probing = true;
    clearTimeout(this.timer);
    this.timer = undefined;
    const wasOffline = this.state.problem === "offline";
    this.attempt += 1;
    void this.probe().then(() => null, (error: unknown) => connectionFailure(error, this.browserOnline())).then((failure) => {
      this.probing = false;
      if (this.stopped) return;
      if (failure === null) {
        // What failed on a screen that is gone cannot succeed again: it no longer counts.
        const active = new Set(this.onScreen().map((query) => query.queryHash));
        for (const hash of this.failures.keys()) if (!active.has(hash)) this.failures.delete(hash);
        // The gateway may be up with a service down behind it: a read with nothing to show would swap its message for the skeleton on every
        // turn, so those are asked without touching the screen.
        this.settle();
        this.reread(!wasOffline);
        if (!wasOffline || this.rereading.length) this.askQuietly();
      } else if ((this.unsure.length || this.rereading.length) && this.failures.size === 0) this.failures.set("mutation", failure);
      else for (const [hash, kind] of this.failures) if (kind !== failure) this.failures.set(hash, failure);
      this.update();
    });
  }

  /** The truth after a write without an answer: whatever is on screen, stale or not, because the write may have changed it. */
  private settle(): void {
    if (!this.unsure.length) return;
    this.rereading.push(...this.unsure);
    this.unsure = [];
    this.readSince.clear();
    this.onTheirWay.clear();
    // With data, `invalidateQueries` replaces the request that was on its way. A first load it joins, so that one is asked again when it ends.
    for (const query of this.onScreen()) if (query.state.data === undefined && query.state.fetchStatus !== "idle") this.onTheirWay.add(query.queryHash);
    void this.client.invalidateQueries({ refetchType: "active" }).then(() => this.update());
  }

  private answered(query: Query): void {
    if (this.unsure.length || !this.rereading.length) return;
    if (this.onTheirWay.delete(query.queryHash)) void this.client.invalidateQueries({ predicate: (other) => other === query });
    else this.readSince.add(query.queryHash);
  }

  /** Whether this read on screen may still show what there was before the write. */
  private unread(query: Query, write: LostWrite): boolean {
    const { queryHash, queryKey, state: { error } } = query;
    if (this.readSince.has(queryHash) || query.isStatic()) return false;
    // A final answer (access lost, gone) takes the old value off the screen: there is nothing to wait for.
    if (error !== null && !retryTransient(0, error)) return false;
    if (write.shownBy.some((key) => this.client.getQueryCache().find({ queryKey: key, exact: true }) === query) || offlineRule(queryKey) !== null) return true;
    // The others only hold it back while they get no answer: an optional feature that is switched off says 503 for ever.
    return !(error instanceof ApiError);
  }

  /** The writes whose reads on screen have all succeeded since are no longer in doubt. True when a screen has to know. */
  private confirm(): boolean {
    if (!this.rereading.length) return false;
    const screen = this.onScreen();
    const pending = this.rereading.filter((write) => screen.some((query) => this.unread(query, write)));
    const done = this.rereading.filter((write) => write.tell && !pending.includes(write));
    this.rereading = pending;
    done.forEach(({ error }) => this.readAgain.add(error));
    return done.length > 0;
  }

  /** Every read on screen that failed for a passing reason, whether or not the phone keeps it. Once per recovery, so it cannot loop. */
  private recover(): void {
    void this.client.refetchQueries({ type: "active", predicate: (query) => query.state.status === "error" && retryTransient(0, query.state.error) }, { cancelRefetch: false });
  }

  /** Asks the failed reads that have nothing to show outside the cache; the ones that answer are then read for the screen. */
  private askQuietly(): void {
    for (const query of this.onScreen()) {
      const { queryHash, queryKey, meta, options: { queryFn } } = query;
      const needed = (): boolean => this.failures.has(queryHash) || this.owed(query);
      if (!needed() || query.state.data !== undefined || this.asking.has(queryHash) || typeof queryFn !== "function") continue;
      this.asking.add(queryHash);
      void Promise.resolve().then(() => queryFn({ client: this.client, queryKey, meta, signal: new AbortController().signal })).then(() => true, () => false).then((answered) => {
        this.asking.delete(queryHash);
        if (answered && !this.stopped && needed()) void this.client.refetchQueries({ type: "active", predicate: (other) => other.queryHash === queryHash }, { cancelRefetch: false });
      });
    }
  }

  /** A read that failed and that some write is still waiting for. */
  private owed(query: Query): boolean { return query.state.fetchStatus === "idle" && this.rereading.some((write) => this.unread(query, write)); }

  private reread(onlyWithData: boolean): void {
    this.rereadAt = Date.now();
    void this.client.refetchQueries({ type: "active", predicate: (query) => (query.state.status === "error" || query.isStale() || this.owed(query)) && (!onlyWithData || (query.state.data !== undefined && (this.failures.has(query.queryHash) || this.owed(query)))) }, { cancelRefetch: false });
  }
}
