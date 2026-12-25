import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PropsWithChildren, type ReactNode } from "react";
import { loadFailed, useMyCelebrations, type Celebration } from "@rsvp/query-hooks";
import { readLocal, writeLocal } from "../platform/local-store";
import { useApiClient, useClaims } from "../platform/providers";
import { useScreenFocused } from "../platform/screen-arrival";

/**
 * The host's active celebration: ONE source of truth for every screen and for the frame around them (catalogue C-ACT, FE fix/celebracion-activa).
 *
 * The celebration a screen shows is the `?c=` of its own address. What used to be missing is what happens between screens: an account
 * screen (Perfil, Celebraciones, Organizaciones) or a screen opened without `?c=` had no celebration, so the frame's links lost it and
 * every section fell on «Elige una celebración»; with several celebrations nothing remembered which one the person was working on.
 *
 * The rule now:
 *  1. The screen in FRONT (the navigator's focus, never the last one mounted) with a `?c=` that belongs to the person makes it the
 *     active celebration, remembered on this device per account (the id only: opaque, not personal data).
 *  2. A host screen without `?c=` shows the active celebration (and writes it into its own address), so the frame, the data and the
 *     address all say the same one. A remembered id the person no longer has (deleted, removed from the team) is ignored.
 *  3. With nothing remembered and a single celebration, that one; with several, the screen asks which one IN PLACE and stays there.
 */

/** Storage key per account. SecureStore accepts [A-Za-z0-9._-]; the account id is opaque, so nothing personal is written. */
export const activeCelebrationKey = (account: string): string => `rsvp.host.activeCelebration.${account.replace(/[^A-Za-z0-9._-]/g, "_")}`;

export interface CelebrationMemory {
  readonly read: (key: string) => Promise<string | null>;
  readonly write: (key: string, value: string) => Promise<void>;
}
const DEVICE_MEMORY: CelebrationMemory = { read: readLocal, write: writeLocal };

interface ActiveState { readonly account: string | null; readonly remembered: string | undefined; readonly loaded: boolean }

export class ActiveCelebrationStore {
  private state: ActiveState = { account: null, remembered: undefined, loaded: false };
  private readonly listeners = new Set<() => void>();
  constructor(private readonly memory: CelebrationMemory = DEVICE_MEMORY) {}
  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  readonly snapshot = (): ActiveState => this.state;
  private set(next: ActiveState): void { this.state = next; this.listeners.forEach((listener) => listener()); }
  /** The signed-in account changed (sign-in, another account): its own remembered celebration, never the previous account's. */
  load(account: string | null): void {
    if (account === this.state.account && (this.state.loaded || account !== null)) return;
    this.set({ account, remembered: undefined, loaded: account === null });
    if (account === null) return;
    void this.memory.read(activeCelebrationKey(account)).catch(() => null).then((value) => {
      if (this.state.account !== account) return;
      // A choice made while the device was still reading wins over what it had stored.
      this.set({ account, remembered: this.state.remembered ?? (value || undefined), loaded: true });
    });
  }
  /** The person is now working on `celebrationId` (it was validated against their own list by the caller). */
  remember(celebrationId: string): void {
    const { account } = this.state;
    if (account === null || this.state.remembered === celebrationId) return;
    this.set({ ...this.state, remembered: celebrationId });
    void this.memory.write(activeCelebrationKey(account), celebrationId).catch(() => undefined);
  }
}

const ActiveCelebrationContext = createContext<ActiveCelebrationStore | null>(null);

/** Mounted once by the host group layout, around the persistent frame and the `Stack`. */
export function ActiveCelebrationProvider({ store: given, children }: PropsWithChildren<{ readonly store?: ActiveCelebrationStore }>): ReactNode {
  const { userId } = useClaims();
  // Loaded in the initializer, before any screen reads it: the first frame already waits for this account's choice.
  const [store] = useState(() => { const created = given ?? new ActiveCelebrationStore(); created.load(userId); return created; });
  useEffect(() => { store.load(userId); }, [store, userId]);
  return <ActiveCelebrationContext.Provider value={store}>{children}</ActiveCelebrationContext.Provider>;
}

const NO_STATE: ActiveState = { account: null, remembered: undefined, loaded: true };
const noSubscribe = (): (() => void) => () => undefined;
const noSnapshot = (): ActiveState => NO_STATE;

export interface ActiveCelebration {
  /** The active celebration, already checked against the person's own list; `undefined` when there is none to show. */
  readonly celebrationId: string | undefined;
  /** Still reading the device or the list: a screen waits instead of asking «which one?». */
  readonly resolving: boolean;
  /** The celebrations the person can switch to (not archived), in the API's order. */
  readonly choices: readonly Celebration[];
  /** Whether the list itself failed to load (the in-place choice offers a retry). */
  readonly failed: boolean;
  readonly retry: () => void;
  /** Whether the person has this celebration (archived ones included). */
  readonly owns: (celebrationId: string | undefined) => boolean;
  /** Make `celebrationId` the active one. Without the host frame (a screen rendered alone) there is nothing to remember. */
  readonly remember: (celebrationId: string) => void;
  /** Whether this screen sits inside the host frame (`ActiveCelebrationProvider`). */
  readonly scoped: boolean;
}

/**
 * The active celebration as every host screen and the frame read it. Outside the host frame (admin routes, a screen rendered alone)
 * the list is not requested unless `whenAlone` asks for it: an admin page never pays for the host's celebrations.
 */
export function useActiveCelebration({ whenAlone = false }: { readonly whenAlone?: boolean } = {}): ActiveCelebration {
  const store = useContext(ActiveCelebrationContext);
  const client = useApiClient();
  const state = useSyncExternalStore(store?.subscribe ?? noSubscribe, store?.snapshot ?? noSnapshot, store?.snapshot ?? noSnapshot);
  const mine = useMyCelebrations(client, { enabled: store !== null || whenAlone });
  const items = mine.data?.items;
  const { isPending, refetch } = mine;
  const failed = loadFailed(mine);
  return useMemo<ActiveCelebration>(() => {
    const choices = (items ?? []).filter((celebration) => celebration.status !== "ARCHIVED");
    const listed = (id: string | undefined): id is string => id !== undefined && (items ?? []).some((celebration) => celebration.id === id);
    const celebrationId = listed(state.remembered) ? state.remembered : choices.length === 1 ? choices[0]?.id : undefined;
    return {
      celebrationId,
      resolving: !state.loaded || isPending,
      choices,
      failed,
      retry: () => { void refetch(); },
      owns: listed,
      remember: (id) => { if (listed(id)) store?.remember(id); },
      scoped: store !== null
    };
  }, [items, state, isPending, failed, refetch, store]);
}

/**
 * How a route opened WITHOUT `?c=` gets its celebration:
 *  - `"active"`: the host's active celebration (written into its address), as every section did since FE #317.
 *  - `"choose"`: an ARRIVAL at a destination that asks first (`choosesOnArrival` in `routes.ts`: «Mi invitación», «Regalos»). With two
 *    or more celebrations the screen shows the choice in place (the active one marked and first) and takes the one chosen there; with
 *    one, it goes straight to it. Moving inside the destination carries `?c=`, so only the arrival asks.
 *  - `"none"`: never borrows one (onboarding: no `?c=` means a NEW celebration; account screens).
 */
export type RouteArrival = "active" | "choose" | "none";

export interface RouteCelebration {
  readonly celebrationId: string | undefined;
  readonly resolving: boolean;
  /** The person chose `celebrationId` on THIS screen (the in-place choice): it becomes the active one and goes into the address. */
  readonly choose: (celebrationId: string) => void;
}

/**
 * The celebration of ONE route, as its route file hands it to the screen. `fromAddress` is its own `?c=`; `writeAddress` puts the
 * celebration into the address of a route that opened without it (so a reload, a shared link, going back and the frame all keep it).
 * Only the screen in front records or rewrites anything: the `Stack` keeps earlier screens mounted, and they re-render on their own queries.
 */
export function useRouteCelebration(fromAddress: string | undefined, writeAddress: (celebrationId: string) => void, arrival: RouteArrival = "active"): RouteCelebration {
  const active = useActiveCelebration();
  const { focused } = useScreenFocused();
  const { scoped } = active;
  // Recorded when this screen comes to the front, when its `?c=` changes, or once the list confirms the id is the person's (archived
  // ones included: one opened from «Archivadas» is the one in front). Never on a mere redraw: two screens that both think they are in
  // front for a moment (a push before the blur arrives) must not take turns overwriting each other.
  const owned = Boolean(fromAddress) && active.owns(fromAddress);
  const rememberRef = useRef(active.remember);
  rememberRef.current = active.remember;
  useEffect(() => { if (scoped && focused && fromAddress && owned) rememberRef.current(fromAddress); }, [scoped, focused, fromAddress, owned]);
  // The choice made on this screen. It belongs to this route instance (the `Stack` keeps it while the person goes elsewhere and back);
  // the address gets it too, so a reload keeps it.
  const [chosenHere, setChosenHere] = useState<string | undefined>(undefined);
  // An arrival that asks first borrows the active celebration only when there is nothing to choose (one celebration).
  const asks = arrival === "choose" && (active.resolving || active.choices.length > 1);
  const fallback = scoped && arrival !== "none" && !asks && !fromAddress && !chosenHere ? active.celebrationId : undefined;
  useEffect(() => { if (focused && fallback) writeAddress(fallback); }, [focused, fallback, writeAddress]);
  const writeRef = useRef(writeAddress);
  writeRef.current = writeAddress;
  const choose = useCallback((celebrationId: string): void => {
    if (!active.owns(celebrationId)) return;
    active.remember(celebrationId);
    if (arrival === "choose") { setChosenHere(celebrationId); writeRef.current(celebrationId); }
  }, [active, arrival]);
  if (!scoped) return { celebrationId: fromAddress, resolving: false, choose };
  const celebrationId = fromAddress ?? chosenHere ?? fallback;
  return { celebrationId, resolving: arrival !== "none" && !celebrationId && active.resolving, choose };
}
