import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createTestNavigation, resetRouter, routerCalls, TestRoute, type TestNavigation } from "expo-router";
import { StackRouter, type ParamListBase, type StackNavigationState } from "@react-navigation/routers";
import { routeSearchParams, searchParamsOf, stackIndexOf, stackNavigation, stackRoutePath, useStackNavigate } from "../src/platform/stack-navigation";

/**
 * Rendimiento móvil (2026-12-08): every tap on the bar pushed a NEW copy of the screen, so the `Stack` kept them all mounted
 * (36 screens after five rounds of the five tabs, measured in `docs/progress/rendimiento-movil.md`). These tests fail if navigation
 * goes back to pushing a screen that is already open.
 */

interface Route { readonly key: string; readonly name: string; readonly params?: Record<string, unknown> }
type StackState = StackNavigationState<ParamListBase>;
type Action = { readonly type: string; readonly payload?: object; readonly source?: string; readonly target?: string };

const ROUTE_NAMES = ["inicio", "invitados/index", "invitados/[id]", "regalos/index", "editor/[section]", "perfil", "evento/proveedores/index"];
const OPTIONS = { routeNames: ROUTE_NAMES, routeParamList: {}, routeGetIdList: {} };

/** A host `Stack` whose state React Navigation's own `StackRouter` computes (POP, RESET, PUSH): new key = new mount. */
function stackNavigationOf(routes: Route[]): { readonly navigation: TestNavigation; readonly state: () => StackState; readonly actions: Action[] } {
  const router = StackRouter({});
  let state = router.getRehydratedState({ routes, index: routes.length - 1 } as never, OPTIONS) as StackState;
  const actions: Action[] = [];
  const navigation = Object.assign(createTestNavigation(), {
    getState: () => state,
    dispatch: (action: Action) => {
      actions.push(action);
      const next = router.getStateForAction(state, action as never, OPTIONS) as StackState | null;
      if (next) state = next;
    }
  });
  return { navigation, state: () => state, actions };
}

/** The real router pushes a new route for every push: the test stack does the same, so the size it reaches is the real one. */
function applyPushes(stack: ReturnType<typeof stackNavigationOf>, from: number): void {
  const names: Record<string, string> = { "/inicio": "inicio", "/invitados": "invitados/index", "/regalos": "regalos/index", "/editor/general": "editor/[section]", "/perfil": "perfil" };
  for (const call of routerCalls.slice(from)) {
    if (call.method !== "push") continue;
    const href = String(call.target);
    const path = href.split("?")[0] ?? "/";
    const name = names[path];
    if (!name) throw new Error(`No route for ${path}`);
    (stack.navigation as unknown as { dispatch: (action: Action) => void }).dispatch({ type: "PUSH", payload: { name, params: { ...(name === "editor/[section]" ? { section: "general" } : {}), ...searchParamsOf(href) } } });
  }
}

function useNavigateProbe(onReady: (navigate: (href: string) => void) => void): null { onReady(useStackNavigate()); return null; }
function Probe({ onReady }: { readonly onReady: (navigate: (href: string) => void) => void }): null { return useNavigateProbe(onReady); }

const TABS = ["/inicio?c=c-1", "/invitados?c=c-1", "/regalos?c=c-1", "/editor/general?c=c-1", "/perfil"];

afterEach(() => { resetRouter(); });

describe("stack paths", () => {
  it("turns a route of the stack into the path it shows", () => {
    expect(stackRoutePath({ name: "inicio" })).toBe("/inicio");
    expect(stackRoutePath({ name: "invitados/index" })).toBe("/invitados");
    expect(stackRoutePath({ name: "invitados/[id]", params: { id: "g-1", c: "c-1" } })).toBe("/invitados/g-1");
    expect(stackRoutePath({ name: "editor/[section]", params: { section: "general" } })).toBe("/editor/general");
    expect(stackRoutePath({ name: "(host)/perfil/index" })).toBe("/perfil");
    expect(stackRoutePath({ name: "evento/proveedores/[slug]/index", params: { slug: "flores" } })).toBe("/evento/proveedores/flores");
  });

  it("finds the open copy of a destination, ignoring the search params, and never a screen above the focused one", () => {
    const routes = [{ key: "a", name: "inicio", params: { c: "c-1" } }, { key: "b", name: "invitados/index" }, { key: "c", name: "invitados/[id]", params: { id: "g 1" } }];
    expect(stackIndexOf({ routes, index: 2 }, "/inicio?c=c-2")).toBe(0);
    expect(stackIndexOf({ routes, index: 2 }, "/invitados")).toBe(1);
    expect(stackIndexOf({ routes, index: 2 }, "/invitados/g%201?c=c-1")).toBe(2);
    expect(stackIndexOf({ routes, index: 2 }, "/regalos?c=c-1")).toBe(-1);
    expect(stackIndexOf({ routes, index: 0 }, "/invitados")).toBe(-1);
    expect(searchParamsOf("/inicio?c=c%201&lista=1#x")).toEqual({ c: "c 1", lista: "1", "#": "x" });
    // The params of a route that are its search params, not its path.
    expect(routeSearchParams({ name: "invitados/[id]", params: { id: "g-1", c: "c-1" } })).toEqual({ c: "c-1" });
  });
});

describe("useStackNavigate", () => {
  it("budget: 25 taps round the five tabs leave at most five screens mounted (it used to be one per tap)", () => {
    const stack = stackNavigationOf([{ key: "home", name: "inicio", params: { c: "c-1" } }]);
    let navigate: (href: string) => void = () => undefined;
    render(<TestRoute navigation={stack.navigation}><Probe onReady={(next) => { navigate = next; }} /></TestRoute>);
    let largest = 1;
    for (let lap = 0; lap < 5; lap += 1) {
      for (const href of TABS) {
        const before = routerCalls.length;
        act(() => { navigate(href); });
        applyPushes(stack, before);
        largest = Math.max(largest, stack.state().routes.length);
        // Never two copies of one screen.
        expect(new Set(stack.state().routes.map((route) => stackRoutePath(route))).size).toBe(stack.state().routes.length);
      }
    }
    // Before the fix: 26 routes after 25 taps (one per tap). Now the stack never holds more than the five tabs.
    expect(largest).toBeLessThanOrEqual(TABS.length);
    // Going back to Inicio (the screen at the bottom) closes the others, as the back gesture would; the rest are pushed again.
    expect(routerCalls.filter((call) => call.method === "push")).toHaveLength(5 * (TABS.length - 1));
  });

  it("goes back to the open copy only when it shows exactly the href's params (same route key: no remount, no new requests)", () => {
    const stack = stackNavigationOf([{ key: "home", name: "inicio", params: { c: "c-1" } }, { key: "guests", name: "invitados/index", params: { c: "c-1" } }, { key: "gifts", name: "regalos/index", params: { c: "c-1" } }]);
    let navigate: (href: string) => void = () => undefined;
    render(<TestRoute navigation={stack.navigation}><Probe onReady={(next) => { navigate = next; }} /></TestRoute>);
    act(() => { navigate("/inicio?c=c-1"); });
    expect(routerCalls).toEqual([]);
    expect(stack.actions).toEqual([{ type: "POP", payload: { count: 2 } }]);
    expect(stack.state().routes.map((route) => route.key)).toEqual(["home"]);
  });

  it("another celebration (`?c=` distinto) NEVER re-points the open copy: one RESET closes it and mounts a new instance (new key) in its place", () => {
    const stack = stackNavigationOf([{ key: "home", name: "inicio", params: { c: "c-1" } }, { key: "guests", name: "invitados/index", params: { c: "c-1" } }, { key: "gifts", name: "regalos/index", params: { c: "c-1" } }]);
    let navigate: (href: string) => void = () => undefined;
    render(<TestRoute navigation={stack.navigation}><Probe onReady={(next) => { navigate = next; }} /></TestRoute>);
    act(() => { navigate("/invitados?c=c-2"); });
    expect(routerCalls).toEqual([]);
    // One action (a guard that stops it and lets it through later replays the whole of it), never SET_PARAMS.
    expect(stack.actions.map((action) => action.type)).toEqual(["RESET"]);
    const routes = stack.state().routes;
    expect(routes.map((route) => route.name)).toEqual(["inicio", "invitados/index"]);
    expect(routes[0]!.key).toBe("home");
    expect(routes[1]!.key).not.toBe("guests");
    expect(routes[1]!.params).toEqual({ c: "c-2" });
    // The screen in front, switched: also a new instance (the header's switcher).
    act(() => { navigate("/invitados?c=c-1"); });
    expect(stack.state().routes[1]!.key).not.toBe(routes[1]!.key);
    expect(stack.state().routes[1]!.params).toEqual({ c: "c-1" });
  });

  it("a filter of the previous visit never stays: the tab without `categoria` opens a new list without it; with the same filter it goes back", () => {
    const stack = stackNavigationOf([{ key: "home", name: "inicio", params: { c: "c-1" } }, { key: "providers", name: "evento/proveedores/index", params: { c: "c-1", categoria: "flores" } }, { key: "guests", name: "invitados/index", params: { c: "c-1" } }]);
    let navigate: (href: string) => void = () => undefined;
    render(<TestRoute navigation={stack.navigation}><Probe onReady={(next) => { navigate = next; }} /></TestRoute>);
    act(() => { navigate("/evento/proveedores?c=c-1&categoria=flores"); });
    expect(stack.state().routes.map((route) => route.key)).toEqual(["home", "providers"]);
    act(() => { navigate("/invitados?c=c-1"); });
    act(() => { navigate("/evento/proveedores?c=c-1"); });
    const providers = stack.state().routes[1]!;
    expect(providers.key).not.toBe("providers");
    expect(providers.params).toEqual({ c: "c-1" });
  });

  it("keeps the path params of the destination when it replaces it (a guest's detail, another celebration)", () => {
    const state = stackNavigationOf([{ key: "home", name: "inicio", params: { c: "c-1" } }, { key: "guest", name: "invitados/[id]", params: { id: "g-1", c: "c-1" } }]).state();
    expect(stackNavigation(state, "/invitados/g-1?c=c-1")).toBeNull();
    expect(stackNavigation(state, "/inicio?c=c-1")).toEqual({ type: "POP", payload: { count: 1 } });
    expect(stackNavigation(state, "/regalos?c=c-1")).toBe("push");
    const reset = stackNavigation(state, "/invitados/g-1?c=c-2");
    expect(reset).toMatchObject({ type: "RESET", target: state.key, payload: { index: 1, routes: [{ key: "home" }, { name: "invitados/[id]", params: { id: "g-1", c: "c-2" } }] } });
    expect((reset as { payload: { routes: { key?: string }[] } }).payload.routes[1]!.key).toBeUndefined();
  });

  it("the screen in front with the same params changes nothing; a new destination is pushed as before", () => {
    const stack = stackNavigationOf([{ key: "home", name: "inicio", params: { c: "c-1" } }]);
    let navigate: (href: string) => void = () => undefined;
    render(<TestRoute navigation={stack.navigation}><Probe onReady={(next) => { navigate = next; }} /></TestRoute>);
    act(() => { navigate("/inicio?c=c-1"); });
    expect(stack.actions).toEqual([]);
    act(() => { navigate("/regalos?c=c-1"); });
    expect(routerCalls).toEqual([{ method: "push", target: "/regalos?c=c-1" }]);
  });

  it("outside a navigator (a screen rendered alone) it pushes, as before", () => {
    let navigate: (href: string) => void = () => undefined;
    render(<Probe onReady={(next) => { navigate = next; }} />);
    act(() => { navigate("/inicio?c=c-1"); });
    expect(routerCalls).toEqual([{ method: "push", target: "/inicio?c=c-1" }]);
  });
});
