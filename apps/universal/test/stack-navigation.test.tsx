import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createTestNavigation, resetRouter, routerCalls, TestRoute, type TestNavigation } from "expo-router";
import { searchParamsOf, stackIndexOf, stackRoutePath, useStackNavigate } from "../src/platform/stack-navigation";

/**
 * Rendimiento móvil (2026-12-08): every tap on the bar pushed a NEW copy of the screen, so the `Stack` kept them all mounted
 * (36 screens after five rounds of the five tabs, measured in `docs/progress/rendimiento-movil.md`). These tests fail if navigation
 * goes back to pushing a screen that is already open.
 */

interface Route { readonly key: string; readonly name: string; readonly params?: Record<string, unknown> }
interface StackState { type: "stack"; key: string; index: number; routes: Route[] }
type Action = { readonly type: string; readonly payload?: { readonly count?: number; readonly params?: Record<string, unknown> }; readonly source?: string };

/** A host `Stack` as React Navigation keeps it, with POP and SET_PARAMS applied the way the stack router applies them. */
function stackNavigation(routes: Route[]): { readonly navigation: TestNavigation; readonly state: () => StackState; readonly actions: Action[] } {
  let state: StackState = { type: "stack", key: "stack-host", index: routes.length - 1, routes };
  const actions: Action[] = [];
  const navigation = Object.assign(createTestNavigation(), {
    getState: () => state,
    dispatch: (action: Action) => {
      actions.push(action);
      if (action.type === "POP") { const kept = state.routes.slice(0, state.routes.length - (action.payload?.count ?? 1)); state = { ...state, routes: kept, index: kept.length - 1 }; }
      if (action.type === "SET_PARAMS") state = { ...state, routes: state.routes.map((route) => (route.key === action.source ? { ...route, params: { ...route.params, ...action.payload?.params } } : route)) };
    }
  });
  return { navigation, state: () => state, actions };
}

/** The real router pushes a new route for every push: the test stack does the same, so the size it reaches is the real one. */
function applyPushes(stack: ReturnType<typeof stackNavigation>, from: number): void {
  for (const call of routerCalls.slice(from)) {
    if (call.method !== "push") continue;
    const href = String(call.target);
    const path = href.split("?")[0] ?? "/";
    const current = stack.state();
    current.routes.push({ key: `${path}-${current.routes.length}`, name: path.slice(1) || "index", params: searchParamsOf(href) });
    current.index = current.routes.length - 1;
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
    expect(searchParamsOf("/inicio?c=c%201&lista=1#x")).toEqual({ c: "c 1", lista: "1" });
  });
});

describe("useStackNavigate", () => {
  it("budget: 25 taps round the five tabs leave at most five screens mounted (it used to be one per tap)", () => {
    const stack = stackNavigation([{ key: "home", name: "inicio", params: { c: "c-1" } }]);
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

  it("goes back to the open copy (same route key: no remount, no new requests) and hands it the href's celebration", () => {
    const stack = stackNavigation([{ key: "home", name: "inicio", params: { c: "c-1" } }, { key: "guests", name: "invitados/index", params: { c: "c-1" } }, { key: "gifts", name: "regalos/index", params: { c: "c-1" } }]);
    let navigate: (href: string) => void = () => undefined;
    render(<TestRoute navigation={stack.navigation}><Probe onReady={(next) => { navigate = next; }} /></TestRoute>);
    act(() => { navigate("/inicio?c=c-2"); });
    expect(routerCalls).toEqual([]);
    expect(stack.actions).toEqual([{ type: "POP", payload: { count: 2 } }, { type: "SET_PARAMS", payload: { params: { c: "c-2" } }, source: "home", target: "stack-host" }]);
    expect(stack.state().routes).toEqual([{ key: "home", name: "inicio", params: { c: "c-2" } }]);
  });

  it("the screen in front with the same params changes nothing; a new destination is pushed as before", () => {
    const stack = stackNavigation([{ key: "home", name: "inicio", params: { c: "c-1" } }]);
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
