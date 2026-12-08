/** Test stub: screens receive navigation as a callback, so only route files touch expo-router. */
import { createContext, createElement, useContext, type ComponentProps, type PropsWithChildren } from "react";

export const Link = (props: ComponentProps<"a">) => createElement("a", props);
/** Navigation a screen asked for, in order, so a test can assert where it went (reset with `resetRouter`). */
export const routerCalls: { readonly method: "push" | "replace" | "dismissTo" | "setParams"; readonly target: unknown }[] = [];
let searchParams: Record<string, string> = {};
export const setSearchParams = (next: Record<string, string>): void => { searchParams = next; };
export const resetRouter = (): void => { routerCalls.length = 0; searchParams = {}; globalParams = {}; pathname = "/celebraciones"; };
/** A route of a test `Stack` (`TestRoute` with `params`) has its own address, as each screen of a real `Stack` does; otherwise the shared one. */
export const useLocalSearchParams = (): Record<string, string> => useContext(RouteParamsContext) ?? searchParams;
let globalParams: Record<string, string> = {};
let pathname = "/celebraciones";
/** Tests that follow a navigation: the current path and its global params (defaults: "/celebraciones", none). */
export const setLocation = (nextPath: string, nextParams: Record<string, string> = {}): void => { pathname = nextPath; globalParams = nextParams; };
export const useGlobalSearchParams = () => globalParams;
export const usePathname = () => pathname;
export const useRouter = () => ({
  push: (target: unknown) => { routerCalls.push({ method: "push", target }); },
  replace: (target: unknown) => { routerCalls.push({ method: "replace", target }); },
  dismissTo: (target: unknown) => { routerCalls.push({ method: "dismissTo", target }); },
  setParams: (target: unknown) => { routerCalls.push({ method: "setParams", target }); }
});
export const Redirect = ({ href }: { href: string }) => `redirect:${href}` as unknown as null;
export const Stack = () => null;
export type Href = string;

type FocusEvent = "focus" | "blur";
/** What a `beforeRemove` listener receives: the action that would close the route, and the way to stop it. */
export interface BeforeRemoveEvent { readonly target?: string; readonly data: { readonly action: object }; preventDefault(): void }
/** One route's navigation as the navigator hands it out: the same object for the life of the route, with real focus and blur events. */
export interface TestNavigation {
  isFocused(): boolean;
  addListener(event: FocusEvent, listener: () => void): () => void;
  addListener(event: "beforeRemove", listener: (event: BeforeRemoveEvent) => void): () => void;
  /** The navigator brings this route to the front (or sends it behind): the screen stays mounted and gets the event. */
  setFocused(focused: boolean): void;
  /** The navigator is about to close this route with `action`, as React Navigation asks first: `false` when a listener stopped it. */
  emitBeforeRemove(action: object): boolean;
}
/** `key`: the route this navigation belongs to, sent as the `target` of its `beforeRemove` event, as React Navigation does. */
export function createTestNavigation(initiallyFocused = true, key?: string): TestNavigation {
  let focused = initiallyFocused;
  const listeners: Record<FocusEvent, Set<() => void>> = { focus: new Set(), blur: new Set() };
  const removeListeners = new Set<(event: BeforeRemoveEvent) => void>();
  return {
    isFocused: () => focused,
    addListener: ((event: FocusEvent | "beforeRemove", listener: (() => void) & ((event: BeforeRemoveEvent) => void)) => {
      const set: Set<typeof listener> = event === "beforeRemove" ? removeListeners : listeners[event];
      set.add(listener);
      return () => { set.delete(listener); };
    }) as TestNavigation["addListener"],
    setFocused: (next) => { if (next === focused) return; focused = next; listeners[next ? "focus" : "blur"].forEach((listener) => listener()); },
    emitBeforeRemove: (action) => {
      let prevented = false;
      removeListeners.forEach((listener) => listener({ ...(key ? { target: key } : {}), data: { action }, preventDefault: () => { prevented = true; } }));
      return !prevented;
    }
  };
}
const alwaysFocused = createTestNavigation();
const NavigationContext = createContext<TestNavigation>(alwaysFocused);
const RouteParamsContext = createContext<Record<string, string> | null>(null);
/** Gives a screen its own route, as each screen of a `Stack` has (and, with `params`, its own `?…`). Outside one, every screen is the single focused route. */
export const TestRoute = ({ navigation, params, children }: PropsWithChildren<{ readonly navigation: TestNavigation; readonly params?: Record<string, string> }>) =>
  createElement(NavigationContext.Provider, { value: navigation }, params ? createElement(RouteParamsContext.Provider, { value: params }, children) : children);
export const useNavigation = (): TestNavigation => useContext(NavigationContext);
