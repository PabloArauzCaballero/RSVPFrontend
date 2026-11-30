"use client";

import { createContext, createElement, useContext, type PropsWithChildren, type ReactNode } from "react";

/**
 * M1: whether the screen a hook renders in is the one on display. The app's stack keeps the screens a person passed through mounted
 * (Inicio, Invitados… stay behind the current one), and a query keeps its timer while it has an observer: before this, sitting on
 * Ajustes kept the guest list and summary of a screen left behind asking every 2 s (28 requests in 30 s, measured).
 *
 * Polling hooks read it and pass `subscribed: active`: a screen out of view keeps showing its last data but stops polling and
 * refetching on focus; when it comes back into view it subscribes again and React Query refreshes it if the data went stale.
 * Without a provider (tests, a screen rendered alone, the web view) every screen counts as active, so nothing changes there.
 */
const ScreenActivity = createContext(true);

export function ScreenActivityProvider({ active, children }: PropsWithChildren<{ readonly active: boolean }>): ReactNode {
  return createElement(ScreenActivity.Provider, { value: active }, children);
}

export const useScreenActive = (): boolean => useContext(ScreenActivity);
