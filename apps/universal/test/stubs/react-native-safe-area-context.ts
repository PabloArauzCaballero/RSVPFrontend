import { createContext, createElement, Fragment, type PropsWithChildren, type ReactNode } from "react";

/** Test stub: jsdom has no native insets, so screens see "no provider" and use zero padding. */
export const SafeAreaInsetsContext = createContext<{ top: number; bottom: number; left: number; right: number } | null>(null);
/** No window metrics in jsdom (the library also gives null before it has measured). */
export const initialWindowMetrics = null;
/** A provider that measures nothing: its children see the same "no provider" as the rest of the tests. */
export function SafeAreaProvider({ children }: PropsWithChildren<{ readonly initialMetrics?: unknown }>): ReactNode {
  return createElement(Fragment, null, children);
}
