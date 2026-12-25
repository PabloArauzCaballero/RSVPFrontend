import { Suspense, useContext, useEffect, useRef, useState, useSyncExternalStore, type PropsWithChildren, type ReactNode } from "react";
import { Platform } from "react-native";
import { useNavigation } from "expo-router";
import { MutationCache, QueryClientContext } from "@tanstack/react-query";
import { ScreenActivityProvider } from "@rsvp/query-hooks";
import { useScreenFocused } from "./screen-arrival";

/**
 * AN-3 · how long a screen that was left stays awake. It first draws itself once more to learn it is no longer in front (it stops polling),
 * and a sheet that was closing finishes: longer than any closing motion (`MOTION.overlayMs`, `MOTION.exitMs`).
 */
export const SLEEP_AFTER_MS = 500;

/** A promise nobody resolves: React keeps what is under the boundary as it is, hidden, and draws none of it until it is released. */
const ASLEEP: Promise<never> = new Promise(() => undefined);
function Sleeper({ asleep, children }: PropsWithChildren<{ readonly asleep: boolean }>): ReactNode {
  if (asleep) throw ASLEEP;
  return children;
}

interface StackView { readonly getState?: () => { readonly index: number; readonly routes: readonly { readonly key: string }[] } | undefined; readonly addListener: (event: "state", listener: () => void) => () => void }

/**
 * iOS and Android: whether this screen is the one right under the front. The edge swipe uncovers it before the navigator says it is back, so
 * it must stay drawn (React Navigation's own rule for `freezeOnBlur`). In a browser nothing uncovers a screen little by little.
 */
function useJustBehind(focused: boolean): boolean {
  const navigation = useNavigation() as unknown as StackView;
  const own = useRef<string | undefined>(undefined);
  const state = navigation.getState?.();
  if (focused && state) own.current = state.routes[state.index]?.key;
  return useSyncExternalStore(
    (notify) => (Platform.OS === "web" ? () => undefined : navigation.addListener("state", notify)),
    () => { if (Platform.OS === "web") return false; const now = navigation.getState?.(); return own.current === undefined || now?.routes[now.index - 1]?.key === own.current; },
    () => false
  );
}

const NO_MUTATIONS = new MutationCache();
/** Something is being saved. The screen that asked for it has to draw the answer, or its form would still say «sin guardar» when it is closed later. */
function useSaving(): boolean {
  const mutations = useContext(QueryClientContext)?.getMutationCache() ?? NO_MUTATIONS;
  const saving = (): boolean => mutations.getAll().some((mutation) => mutation.state.status === "pending");
  return useSyncExternalStore((notify) => mutations.subscribe(notify), saving, saving);
}

/**
 * What a screen the stack keeps behind the current one does: nothing.
 * - M1: it stops polling (see `ScreenActivityProvider`).
 * - AN-3: `SLEEP_AFTER_MS` later it stops drawing. With 200 guests and 100 gifts every navigation and every answer drew thousands of
 *   components nobody was looking at. Its state, its form, its scroll and its queries stay; what changed meanwhile is drawn once, when it comes back.
 *
 * Every route that loads its screen through `lazyScreen` goes through here, so the whole signed-in app follows the rule without each screen
 * opting in. Focus is the navigator's (`useScreenFocused`), the same signal that moves the screen reader's focus on arrival.
 */
export function ScreenFocusGate({ children }: PropsWithChildren): ReactNode {
  const { focused } = useScreenFocused();
  const justBehind = useJustBehind(focused);
  const saving = useSaving();
  const awake = focused || justBehind || saving;
  const [asleep, setAsleep] = useState(false);
  useEffect(() => {
    if (awake) { setAsleep(false); return undefined; }
    const timer = setTimeout(() => setAsleep(true), SLEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [awake]);
  return <ScreenActivityProvider active={focused}><Suspense fallback={null}><Sleeper asleep={asleep && !awake}>{children}</Sleeper></Suspense></ScreenActivityProvider>;
}
