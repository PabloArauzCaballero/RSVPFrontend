import { useCallback } from "react";
import type { NavigationState } from "@react-navigation/native";
import { useNavigation, useRouter, type Href } from "expo-router";

/**
 * Rendimiento móvil (2026-12-08, `docs/progress/rendimiento-movil.md`): moving between the sections of an area never stacks a second
 * copy of a screen that is already open.
 *
 * Every tap on the bottom bar, the sidebar, a section tab or an in-content link used to call `router.push`, and Expo Router's push
 * ALWAYS adds a new screen to the `Stack`. The `Stack` keeps every earlier screen mounted (its React tree, its queries, its native
 * view), so a host who went round the five tabs five times had 36 screens mounted (measured), each one re-rendering on the shared
 * data and theme, and every tap took longer than the last.
 *
 * The rule now (one navigation action per tap, so a `beforeRemove` guard that stops it and later lets it through replays all of it):
 * - The destination's path is not in the stack: push it.
 * - It is, with EXACTLY the href's search params (`?c=`, a filter…): go BACK to that instance (pop the screens above it). It keeps
 *   its scroll, its form and its cached data.
 * - It is, with other params (another celebration, a filter the href does not ask for, no `?c=` on a destination that asks first):
 *   that instance is CLOSED and a NEW one is mounted in its place (`RESET` of the stack: the routes below it, then the new route
 *   with a new key). A screen is never re-pointed at another celebration or another filter: its forms are keyed by the record's
 *   version, which two celebrations can share, and its queries keep the previous data while the next arrives
 *   (`keepPreviousData`), so a re-pointed screen could show, and save, one celebration's data under another.
 * The stack holds each path at most once, so it is bounded by the number of distinct screens the person opened. Only standard
 * stack actions are used: Expo Router's `dangerouslySingular` reorders routes, which its own source warns can freeze React Native
 * Screens. The actions are written as the plain objects `StackActions.pop` and `CommonActions.reset` return: importing
 * `@react-navigation/native` here would pull React Native's Flow sources into the web tests.
 *
 * Closing a screen with unsaved edits goes through its `beforeRemove` guard (`host/leave-guard.tsx`), which asks first.
 */

type StackRoute = NavigationState["routes"][number];
type Params = Readonly<Record<string, string>>;

const dynamicName = (segment: string): string | undefined => /^\[(?:\.\.\.)?(.+)\]$/.exec(segment)?.[1];

/** `invitados/[id]` + `{ id: "g-1" }` → `/invitados/g-1`; `invitados/index` → `/invitados`; `(group)` segments are not part of the path. */
export function stackRoutePath(route: Pick<StackRoute, "name" | "params">): string {
  const params = (route.params ?? {}) as Record<string, unknown>;
  const segments = route.name.split("/").flatMap((segment) => {
    if (segment === "index" || /^\(.*\)$/.test(segment)) return [];
    const catchAll = /^\[\.\.\.(.+)\]$/.exec(segment);
    if (catchAll) { const value = params[catchAll[1] ?? ""]; return Array.isArray(value) ? value.map(String) : [segment]; }
    const dynamic = /^\[(.+)\]$/.exec(segment);
    if (dynamic) { const value = params[dynamic[1] ?? ""]; return [typeof value === "string" || typeof value === "number" ? String(value) : segment]; }
    return [segment];
  });
  return `/${segments.join("/")}`;
}

/** The params of a route that are its address's search params (and `#`), not the segments of its path. */
export function routeSearchParams(route: Pick<StackRoute, "name" | "params">): Params {
  const pathNames = new Set(route.name.split("/").flatMap((segment) => { const name = dynamicName(segment); return name ? [name] : []; }));
  return Object.fromEntries(Object.entries((route.params ?? {}) as Record<string, unknown>).flatMap(([key, value]) => (pathNames.has(key) || value === undefined ? [] : [[key, Array.isArray(value) ? value.map(String).join(",") : String(value)]])));
}

/** The path of an href or an address, decoded and without a trailing slash: what `stackRoutePath` gives for the same screen. */
export const pathOf = (href: string): string => {
  const path = href.split(/[?#]/)[0] ?? "/";
  const trimmed = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return trimmed.split("/").map((segment) => { try { return decodeURIComponent(segment); } catch { return segment; } }).join("/");
};

/** The search params of an href, as Expo Router hands them to the screen (the fragment, when there is one, as `#`). */
export function searchParamsOf(href: string): Params {
  const [beforeHash = "", hash] = href.split("#");
  const query = beforeHash.split("?")[1] ?? "";
  return { ...Object.fromEntries(new URLSearchParams(query).entries()), ...(hash ? { "#": hash } : {}) };
}

const sameParams = (a: Params, b: Params): boolean => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => b[key] === a[key]);
};

/** Where the href's path already is in this stack (the topmost copy at or below the focused screen), or -1 when it has to be pushed. */
export function stackIndexOf(state: Pick<NavigationState, "routes" | "index">, href: string): number {
  const target = pathOf(href);
  for (let index = Math.min(state.index, state.routes.length - 1); index >= 0; index -= 1) {
    const route = state.routes[index];
    if (route && stackRoutePath(route) === target) return index;
  }
  return -1;
}

export type StackAction =
  | { readonly type: "POP"; readonly payload: { readonly count: number } }
  | { readonly type: "RESET"; readonly payload: Omit<NavigationState, "routes"> & { readonly routes: readonly (Omit<StackRoute, "key"> & { readonly key?: string })[] }; readonly target: string };

/**
 * What navigating to `href` does to this stack: `"push"`, nothing (`null`: the screen in front already shows exactly that), or the
 * one stack action that brings back the open copy (`POP`) or replaces it with a new instance (`RESET`).
 */
export function stackNavigation(state: NavigationState, href: string): "push" | StackAction | null {
  const index = stackIndexOf(state, href);
  const route = index >= 0 ? state.routes[index] : undefined;
  if (!route) return "push";
  const depth = state.index - index;
  const next = searchParamsOf(href);
  if (sameParams(routeSearchParams(route), next)) return depth > 0 ? { type: "POP", payload: { count: depth } } : null; // StackActions.pop(depth)
  // Same screen, other params: a new instance (no key: the router gives it a new one) where the old one was. CommonActions.reset.
  const pathParams = Object.fromEntries(Object.entries((route.params ?? {}) as Record<string, unknown>).filter(([key]) => !(key in routeSearchParams(route))));
  return { type: "RESET", payload: { ...state, index, routes: [...state.routes.slice(0, index), { name: route.name, params: { ...pathParams, ...next } }] }, target: state.key };
}

/** What this needs from a route's navigation; both are optional so a screen rendered outside a navigator (tests) simply pushes. */
interface StackNavigationHandle {
  readonly getState?: () => unknown;
  readonly dispatch?: (action: StackAction) => void;
}

/**
 * Navigation for the frame and the screens of an area: back to the open copy of the destination when it shows exactly what the
 * href asks for, a new instance in its place when it does not, or a push. Outside a navigator (a screen rendered alone in a test)
 * it pushes, as before.
 */
export function useStackNavigate(): (href: string) => void {
  const router = useRouter();
  // The navigation of the route this screen is (Expo Router's `useNavigation`): its `getState` is the state of the `Stack` the screen
  // sits in, the area's stack (host, portal or admin).
  const navigation = useNavigation() as StackNavigationHandle;
  return useCallback((href: string) => {
    const state = navigation.getState?.() as NavigationState | undefined;
    const action = state?.type === "stack" && navigation.dispatch ? stackNavigation(state, href) : "push";
    if (action === "push") { router.push(href as Href); return; }
    if (action) navigation.dispatch?.(action);
  }, [navigation, router]);
}
