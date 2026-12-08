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
 * data and theme, and every tap took longer than the last. A revisited section was also a NEW instance that asked for all its data again.
 *
 * The rule now: if the destination's path is already in the stack, go BACK to that instance (pop the screens above it) and hand it the
 * href's search params; otherwise push it. The stack holds each path at most once, so it is bounded by the number of distinct screens
 * the person opened, and a revisited screen keeps its scroll, its form and its cached data. Only standard pops and pushes are used:
 * Expo Router's `dangerouslySingular` reorders routes, which its own source warns can freeze React Native Screens. The two actions are
 * written as the plain objects `StackActions.pop` and `CommonActions.setParams` return: importing `@react-navigation/native` here would
 * pull React Native's Flow sources into the web tests.
 */

type StackRoute = NavigationState["routes"][number];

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

const pathOf = (href: string): string => {
  const path = href.split(/[?#]/)[0] ?? "/";
  const trimmed = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return trimmed.split("/").map((segment) => { try { return decodeURIComponent(segment); } catch { return segment; } }).join("/");
};

/** The search params of an href, as Expo Router hands them to the screen. */
export function searchParamsOf(href: string): Record<string, string> {
  const query = href.split("#")[0]?.split("?")[1] ?? "";
  return Object.fromEntries(new URLSearchParams(query).entries());
}

/** Where the href already is in this stack (the topmost copy at or below the focused screen), or -1 when it has to be pushed. */
export function stackIndexOf(state: Pick<NavigationState, "routes" | "index">, href: string): number {
  const target = pathOf(href);
  for (let index = Math.min(state.index, state.routes.length - 1); index >= 0; index -= 1) {
    const route = state.routes[index];
    if (route && stackRoutePath(route) === target) return index;
  }
  return -1;
}

/** What this needs from a route's navigation; both are optional so a screen rendered outside a navigator (tests) simply pushes. */
interface StackNavigationHandle {
  readonly getState?: () => unknown;
  readonly dispatch?: (action: { readonly type: string; readonly payload?: object; readonly source?: string; readonly target?: string }) => void;
}

/**
 * Navigation for the frame and the screens of an area: back to the open copy of the destination, or a push.
 * Outside a navigator (a screen rendered alone in a test) it pushes, as before.
 */
export function useStackNavigate(): (href: string) => void {
  const router = useRouter();
  // The navigation of the route this screen is (Expo Router's `useNavigation`): its `getState` is the state of the `Stack` the screen
  // sits in, the area's stack (host, portal or admin).
  const navigation = useNavigation() as StackNavigationHandle;
  return useCallback((href: string) => {
    const state = navigation.getState?.() as NavigationState | undefined;
    const index = state?.type === "stack" ? stackIndexOf(state, href) : -1;
    const route = index >= 0 ? state?.routes[index] : undefined;
    if (!state || !route || !navigation.dispatch) { router.push(href as Href); return; }
    const depth = state.index - index;
    if (depth > 0) navigation.dispatch({ type: "POP", payload: { count: depth } }); // StackActions.pop(depth)
    // The destination shows what the href asks for (`?c=` of another celebration, a filter); its own params that the href does not
    // mention stay. Same params: nothing to change, no extra render.
    const next = searchParamsOf(href);
    const current = (route.params ?? {}) as Record<string, unknown>;
    if (Object.entries(next).some(([key, value]) => current[key] !== value)) navigation.dispatch({ type: "SET_PARAMS", payload: { params: next }, source: route.key, target: state.key }); // CommonActions.setParams
  }, [navigation, router]);
}
