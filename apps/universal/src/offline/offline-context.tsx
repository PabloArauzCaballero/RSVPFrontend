import { createContext, useContext, useEffect, useState, useSyncExternalStore, type PropsWithChildren, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import { ConnectionMonitor, isUnreachable, type ConnectionState } from "@rsvp/query-hooks";
import type { AuthStatus } from "@rsvp/auth";
import { OfflineKeeper } from "./keeper";
import type { OfflineVault } from "./vault";

/** Kong answers `/health` itself, without a service behind or a rate limit of the person's. Only `GET` and `HEAD`: a browser cannot ask it for permission first. */
const PROBE_PATH = "/health";
const PROBE_TIMEOUT_MS = 5_000;

/** What the app keeps to open without internet, and what it knows of the connection. One of each per query client. */
export interface OfflineRuntime { readonly monitor: ConnectionMonitor; readonly keeper: OfflineKeeper | null; /** Before the cache is handed to another person. */ readonly select: (userId: string | null) => void }

const browserOnline = (): boolean | undefined => (Platform.OS === "web" && typeof navigator !== "undefined" ? navigator.onLine : undefined);

export function createOfflineRuntime(client: QueryClient, api: ApiClient, vault: OfflineVault | null): OfflineRuntime {
  const monitor = new ConnectionMonitor({ client, browserOnline, probe: () => api.request(PROBE_PATH, { auth: false, withoutPreflight: true, timeoutMs: PROBE_TIMEOUT_MS }) });
  const keeper = vault ? new OfflineKeeper(client, vault) : null;
  let current: string | null = null;
  return { monitor, keeper, select: (userId) => { if (userId !== current) { current = userId; monitor.reset(); } keeper?.select(userId); } };
}

const OfflineContext = createContext<OfflineRuntime | null>(null);

/** Follows the session: opens the person's copies when it is known and removes them when it ends (sign-out, 401, deleted account). */
export function OfflineProvider({ runtime, status, userId, children }: PropsWithChildren<{ readonly runtime: OfflineRuntime; readonly status: AuthStatus; readonly userId: string | null }>): ReactNode {
  const { keeper, monitor } = runtime;
  useEffect(() => {
    const stops = [monitor.start(), keeper?.start()];
    const background = keeper ? AppState.addEventListener("change", (state) => { if (state === "background") void keeper.flush(); }) : null;
    return () => { stops.forEach((stop) => stop?.()); background?.remove(); };
  }, [keeper, monitor]);
  useEffect(() => {
    if (status === "authenticated") void keeper?.open();
    // «loading» and «unavailable» prove nothing: only a session that ended takes the copies with it.
    else if (status === "anonymous") void keeper?.wipe();
  }, [keeper, status, userId]);
  return <OfflineContext.Provider value={runtime}>{children}</OfflineContext.Provider>;
}

const noSubscribe = (): (() => void) => () => undefined;
const always = (): boolean => true;
const NO_PROBLEM: ConnectionState = { problem: null, dataAt: null };
const noProblem = (): ConnectionState => NO_PROBLEM;

/** Whether the copies of the phone were already read (always true where nothing is kept). */
export function useOfflineReady(): boolean {
  const keeper = useContext(OfflineContext)?.keeper;
  return useSyncExternalStore(keeper?.subscribe ?? noSubscribe, keeper?.isReady ?? always, always);
}
export function useConnection(): ConnectionState {
  const monitor = useContext(OfflineContext)?.monitor;
  return useSyncExternalStore(monitor?.subscribe ?? noSubscribe, monitor?.snapshot ?? noProblem, noProblem);
}
/** DOne cannot be reached and the frame is saying it: a screen does not say it again. */
export const useUnreachable = (): boolean => isUnreachable(useConnection());

/** The write that failed with this error lost its answer, DOne answers again, and what is on screen was read since: «no hay conexión» is no longer true. */
export function useBackOnline(error: unknown): boolean {
  const monitor = useContext(OfflineContext)?.monitor;
  const read = (): boolean => monitor?.wasReadAgain(error) ?? false;
  return useSyncExternalStore(monitor?.subscribe ?? noSubscribe, read, read);
}

export function useOfflineRuntime(create: () => OfflineRuntime): OfflineRuntime { return useState(create)[0]; }
