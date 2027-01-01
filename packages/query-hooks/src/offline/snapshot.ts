import { hashKey, type Query, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { ApiError } from "@rsvp/api-client";
import { offlineRule, type OfflineRule } from "./allow-list.js";

/** A copy older than this is thrown away: it would describe another party. */
export const OFFLINE_MAX_AGE_MS = 30 * 24 * 60 * 60_000;
/** Most characters of data one account keeps (500 guests with their gifts are about 100 000). Past it, the oldest copies go first. */
export const OFFLINE_MAX_CHARS = 600_000;
/** A copy dated in the future (the phone's clock was moved) would look fresher than anything the server sends. */
const CLOCK_SLACK_MS = 5 * 60_000;
/** `GET /celebrations` answers at most this many: a full page does not prove that a missing celebration is gone. */
const CELEBRATION_PAGE = 100;

/** One kept query, already sanitized and as text, so grouping writes never serializes the whole cache again. */
interface Entry { readonly key: QueryKey; readonly rule: OfflineRule; readonly updatedAt: number; readonly json: string }
/** How an entry travels to the file. */
export interface SavedEntry { readonly k: QueryKey; readonly t: number; readonly d: unknown }

type Match = (hash: string, entry: Entry) => boolean;

export interface OfflineSnapshotOptions {
  readonly client: QueryClient;
  readonly now?: () => number;
  readonly maxChars?: number;
  /** Something to write. `content` is false when only the time of the data moved (a poll that brought the same). */
  readonly onChange?: (content: boolean) => void;
}

/**
 * The copies one account may open without internet, kept next to the query cache:
 *  - every answer of an allowed query (`offlineRule`) is sanitized and remembered;
 *  - a query with nothing to show takes its copy, whether it already existed when the file was read or is created later. A copy never
 *    replaces data: anything the server answered in this run is newer, whatever its date says;
 *  - a copy enters as invalidated, so the screen draws it and asks the server at once.
 */
export class OfflineSnapshot {
  private entries = new Map<string, Entry>();
  /** What was dropped before the file could be read: the file may still hold it, and it must not come back with it. */
  private dropped: Map<string, Match> | null = new Map();
  private recording = false;
  private readonly client: QueryClient;
  private readonly now: () => number;
  private readonly maxChars: number;
  private readonly onChange: (content: boolean) => void;

  constructor(options: OfflineSnapshotOptions) {
    this.client = options.client;
    this.now = options.now ?? Date.now;
    this.maxChars = options.maxChars ?? OFFLINE_MAX_CHARS;
    this.onChange = options.onChange ?? (() => undefined);
  }

  /** Follows the cache. Returns the way to stop. */
  start(): () => void {
    return this.client.getQueryCache().subscribe((event) => {
      if (!this.recording) return;
      if (event.type === "added" || event.type === "observerAdded") { this.fill(event.query); return; }
      if (event.type !== "updated") return;
      // An answer of the previous person that lands after the cache was emptied belongs to a query that is no longer in it.
      if (this.client.getQueryCache().get(event.query.queryHash) !== event.query) return;
      if (event.action.type === "success") this.record(event.query.queryKey, event.query.state.data, event.query.state.dataUpdatedAt);
      else if (event.action.type === "error") this.onError(event.query.queryKey, event.action.error);
    });
  }

  /** Another person, or nobody: nothing of the previous one stays in memory. Called before the cache changes hands. */
  reset(recording: boolean): void { this.entries = new Map(); this.dropped = new Map(); this.recording = recording; }

  get size(): number { return this.entries.size; }

  /** Takes the matching copies off, also off a file not read yet. `name` keeps one mark per kind of drop. */
  private drop(name: string, match: Match): boolean {
    this.dropped?.set(name, match);
    let any = false;
    for (const [hash, entry] of this.entries) if (match(hash, entry)) { this.entries.delete(hash); any = true; }
    return any;
  }

  private record(key: QueryKey, data: unknown, updatedAt: number): void {
    const rule = offlineRule(key);
    if (!rule) return;
    const hash = hashKey(key);
    const sanitized = rule.sanitize(data);
    if (sanitized === null) { this.dropOne(hash); return; }
    const json = JSON.stringify(sanitized);
    const changed = this.entries.get(hash)?.json !== json;
    this.entries.set(hash, { key, rule, updatedAt, json });
    if (rule.name === "celebrations") this.dropMissing(sanitized as { readonly items: readonly { readonly id: string }[] });
    if (rule.name === "guestList" && changed) this.dropOtherTotals(hash, rule.scope, sanitized as { readonly total: number });
    this.onChange(changed);
  }

  /** A celebration that left the person's list (deleted, archived, removed from the team) leaves the phone with everything under it. */
  private dropMissing({ items }: { readonly items: readonly { readonly id: string }[] }): void {
    if (items.length >= CELEBRATION_PAGE) return;
    const mine = new Set(items.map((item) => item.id));
    this.drop("missing", (_hash, entry) => entry.rule.scope !== null && !mine.has(entry.rule.scope));
  }

  /** Someone was added or erased: the pages read before that may still name an erased guest (PF-1). */
  private dropOtherTotals(hash: string, scope: string | null, { total }: { readonly total: number }): void {
    this.drop(`totals:${scope}`, (other, entry) => other !== hash && entry.rule.name === "guestList" && entry.rule.scope === scope && (JSON.parse(entry.json) as { readonly total: number }).total !== total);
  }

  private dropOne(hash: string): void { if (this.drop(`one:${hash}`, (other) => other === hash)) this.onChange(true); }

  private onError(key: QueryKey, error: unknown): void {
    const rule = offlineRule(key);
    if (!rule || !(error instanceof ApiError)) return;
    // Access lost or celebration gone. A 404 of the gifts only says there is no list yet.
    const everything = rule.scope !== null && (error.status === 403 || ((error.status === 404 || error.status === 410) && rule.name === "celebration"));
    if (everything) this.forget((entry) => entry.scope === rule.scope);
    else if (error.status === 403 || error.status === 404 || error.status === 410) this.dropOne(hashKey(key));
  }

  /** Drops the copies `match` accepts (a guest that was just erased must not wait for the next read of their page). */
  forget(match: (rule: OfflineRule) => boolean): void {
    if (this.drop(`forget:${this.dropped?.size ?? 0}`, (_hash, entry) => match(entry.rule))) this.onChange(true);
  }

  private fill(query: Query): void {
    if (query.state.data !== undefined) return;
    const entry = this.entries.get(hashKey(query.queryKey));
    if (!entry || !this.alive(entry.updatedAt)) return;
    query.setState({ ...query.state, data: JSON.parse(entry.json), dataUpdatedAt: entry.updatedAt, status: "success", error: null, isInvalidated: true });
  }

  private alive(updatedAt: number): boolean { const age = this.now() - updatedAt; return age <= OFFLINE_MAX_AGE_MS && age >= -CLOCK_SLACK_MS; }

  /** What the file held. Each copy goes through today's rules again: a file written by an older list cannot bring back a field that left it. */
  load(saved: unknown): void {
    const gone = [...(this.dropped?.values() ?? [])];
    this.dropped = null;
    if (!this.recording || !Array.isArray(saved)) return;
    for (const candidate of saved as readonly Partial<SavedEntry>[]) {
      if (typeof candidate !== "object" || candidate === null || !Array.isArray(candidate.k) || typeof candidate.t !== "number" || !this.alive(candidate.t)) continue;
      const hash = hashKey(candidate.k);
      const rule = offlineRule(candidate.k);
      const data = rule?.sanitize(candidate.d) ?? null;
      if (!rule || data === null || this.entries.has(hash)) continue;
      const entry: Entry = { key: candidate.k, rule, updatedAt: candidate.t, json: JSON.stringify(data) };
      if (!gone.some((match) => match(hash, entry))) this.entries.set(hash, entry);
    }
    for (const query of this.client.getQueryCache().getAll()) this.fill(query);
  }

  /** The text to encrypt, without expired copies and under the size limit (the newest stay). */
  serialize(): string {
    const parts: string[] = [];
    let used = 0;
    for (const [hash, entry] of [...this.entries].sort(([, a], [, b]) => b.updatedAt - a.updatedAt)) {
      const part = `{"k":${JSON.stringify(entry.key)},"t":${entry.updatedAt},"d":${entry.json}}`;
      if (!this.alive(entry.updatedAt) || used + part.length > this.maxChars) { this.entries.delete(hash); continue; }
      used += part.length;
      parts.push(part);
    }
    return `[${parts.join(",")}]`;
  }
}

/**
 * Whether what a query shows is the copy of the phone and not an answer of this run. Copies are trimmed (no contacts, no full content), so a
 * form must never start from one: saving it would send the trimmed version back. Read `query.dataUpdatedAt` in the same render to be redrawn.
 */
export function isSavedCopy(client: QueryClient, queryKey: QueryKey): boolean {
  const state = client.getQueryState(queryKey);
  return state?.data !== undefined && state.dataUpdateCount === 0 && state.isInvalidated;
}

/** The snapshot of a client, for the mutations that must take something off the phone at once. */
const snapshots = new WeakMap<QueryClient, OfflineSnapshot>();
export function attachSnapshot(client: QueryClient, snapshot: OfflineSnapshot): void { snapshots.set(client, snapshot); }
export function forgetSavedGuests(client: QueryClient, celebrationId: string): void {
  snapshots.get(client)?.forget((rule) => rule.name === "guestList" && rule.scope === celebrationId);
}
