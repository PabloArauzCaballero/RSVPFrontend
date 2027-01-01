import type { QueryClient } from "@tanstack/react-query";
import { attachSnapshot, OfflineSnapshot } from "@rsvp/query-hooks";
import type { OfflineVault } from "./vault";

/** Changes of a few seconds go in one write. */
export const WRITE_AFTER_MS = 2_000;
/** The same data read again only moves its time: it can wait, a poll must not write the file every 30 s. */
export const TOUCH_AFTER_MS = 60_000;
/** The keychain or the disk refused to be read (a phone just unlocked, a busy keychain): it is asked again, ever more slowly. */
export const READ_AGAIN_MS = [2_000, 5_000, 15_000, 60_000] as const;

/**
 * Ties the copies in memory (`OfflineSnapshot`) to the file of the account that is signed in.
 * File operations run one after another, and each account change opens a new `turn`: what an earlier turn left half done is not applied.
 */
export class OfflineKeeper {
  private readonly snapshot: OfflineSnapshot;
  private userId: string | null = null;
  private turn = 0;
  private work: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private due = Number.POSITIVE_INFINITY;
  private loaded = false;
  private refusals = 0;
  private stopCache: (() => void) | undefined;
  private readonly listeners = new Set<() => void>();
  private ready = false;

  constructor(client: QueryClient, private readonly vault: OfflineVault) {
    this.snapshot = new OfflineSnapshot({ client, onChange: (content) => this.schedule(content ? WRITE_AFTER_MS : TOUCH_AFTER_MS) });
    attachSnapshot(client, this.snapshot);
  }

  start(): () => void {
    this.stopCache ??= this.snapshot.start();
    return () => { this.stopCache?.(); this.stopCache = undefined; this.cancel(); };
  }

  /** The first read of the file ended (or there is nobody to read for): the first screen can be shown with what there is. */
  readonly isReady = (): boolean => this.ready;
  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private setReady(): void { if (this.ready) return; this.ready = true; this.listeners.forEach((listener) => listener()); }

  /** Before the cache changes hands (it runs while rendering, so it only touches memory). */
  select(userId: string | null): void {
    if (userId === this.userId) return;
    this.userId = userId;
    this.turn += 1;
    this.loaded = false;
    this.refusals = 0;
    this.cancel();
    this.snapshot.reset(userId !== null);
  }

  private enqueue(job: () => Promise<void>): Promise<void> {
    // Keeping copies is a convenience: a keychain or a disk that refuses never reaches the screen.
    this.work = this.work.then(job).catch(() => undefined);
    return this.work;
  }

  /** The signed-in person: brings what the phone has of them. */
  open(): Promise<void> {
    const { turn, userId } = this;
    return this.enqueue(() => this.load(userId, turn)).then(() => this.setReady());
  }

  /**
   * Three different answers of the vault: the text, `null` (there is no copy, or it was damaged and is already gone) and a failure, which says
   * nothing about the file. After a failure the file is still good, so nothing is written over it until it has been read.
   */
  private async load(userId: string | null, turn: number): Promise<void> {
    if (userId === null || turn !== this.turn || this.loaded) return;
    let text: string | null;
    try { text = await this.vault.read(userId); } catch {
      if (turn !== this.turn) return;
      this.schedule(READ_AGAIN_MS[Math.min(this.refusals, READ_AGAIN_MS.length - 1)] ?? TOUCH_AFTER_MS);
      this.refusals += 1;
      return;
    }
    if (turn !== this.turn) return;
    let saved: unknown = null;
    try { saved = text === null ? null : JSON.parse(text); } catch { /* it opened but it is not ours to understand: the same as damaged */ }
    this.loaded = true;
    this.snapshot.load(saved);
    if (this.snapshot.size) this.schedule(WRITE_AFTER_MS);
  }

  /** Signed out, session refused (401) or account deleted: the file and its key go away. */
  wipe(): Promise<void> {
    this.cancel();
    return this.enqueue(() => this.vault.clear()).then(() => this.setReady());
  }

  /** Writes now what is waiting (the app goes to the background and may not come back). */
  flush(): Promise<void> {
    if (this.timer === undefined) return this.work;
    this.cancel();
    return this.save();
  }

  private save(): Promise<void> {
    const { turn, userId } = this;
    return this.enqueue(async () => {
      // Before the file was read, writing would replace good copies with the few answers of the first second.
      await this.load(userId, turn);
      if (userId === null || turn !== this.turn || !this.loaded) return;
      await this.vault.write(userId, this.snapshot.serialize(), () => turn === this.turn);
    });
  }

  private schedule(delay: number): void {
    if (this.userId === null) return;
    const due = Date.now() + delay;
    if (this.timer !== undefined && this.due <= due) return;
    clearTimeout(this.timer);
    this.due = due;
    this.timer = setTimeout(() => { this.cancel(); void this.save(); }, delay);
  }
  private cancel(): void { clearTimeout(this.timer); this.timer = undefined; this.due = Number.POSITIVE_INFINITY; }
}
