import { useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { act, configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StackRouter, type ParamListBase, type StackNavigationState } from "@react-navigation/routers";
import type { Celebration } from "@rsvp/query-hooks";
import SummaryRoute from "../app/(host)/inicio";
import SettingsRoute from "../app/(host)/configuracion";
import EditorRoute from "../app/(host)/editor/[section]";
import GuestsRoute from "../app/(host)/invitados/index";
import NewGuestRoute from "../app/(host)/invitados/nuevo";
import GiftsRoute from "../app/(host)/regalos/index";
import { ActiveCelebrationProvider, ActiveCelebrationStore, type CelebrationMemory } from "../src/host/active-celebration";
import { PersistentShell, ShellStore } from "../src/host/shell";
import { resetScreenArrivals } from "../src/platform/screen-arrival";
import { stackRoutePath } from "../src/platform/stack-navigation";
import { createTestNavigation, resetRouter, routerCalls, TestRoute, type TestNavigation } from "./stubs/expo-router";
import { CELEBRATION, fakeClient, HOST, renderApp, WEDDING, type Handler } from "./support";

/**
 * Rendimiento móvil, veredicto de 77d2148 (M50): going back to an open screen must never re-point it at another celebration or another
 * filter, nor close a form with unsaved edits in silence.
 *
 * The REAL host route files (useHostRoute → useStackNavigate → screen → gate) run inside a `Stack` whose state is computed by React
 * Navigation's own `StackRouter` (`@react-navigation/routers`, the router the native and web `Stack` use): PUSH, POP, RESET and
 * SET_PARAMS are applied by it, every route keeps its key while it lives (a new key = a new mount), and a route the router removes is
 * first asked with `beforeRemove`, as React Navigation's core does.
 */

/** Two celebrations with the SAME version (3): a form keyed by version alone would keep A's state under B. */
const A: Celebration = { ...CELEBRATION, id: "c-a", slug: "boda-ana", currency: "BOB", content: { ...CELEBRATION.content, title: "Boda de Ana" } };
const B: Celebration = { ...CELEBRATION, id: "c-b", slug: "quince-bea", currency: "USD", content: { ...CELEBRATION.content, title: "Quince de Bea" } };

const freshness = { updatedAt: "2026-12-08T00:00:00.000Z", lastEventAt: "2026-12-08T00:00:00.000Z", pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 };
const guestPage = (celebrationId: string, name: string) => ({
  items: [{ guestId: `g-${celebrationId}`, celebrationId, name, email: null, phone: null, locale: "es-BO", groupId: null, status: "PENDING", allowedCompanions: 0, requestedCompanions: 0, approvedCompanions: 0 }],
  total: 1, limit: 50, offset: 0, freshness
});

function deferred<T>(): { readonly promise: Promise<T>; readonly resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function world(extra: Readonly<Record<string, Handler>> = {}) {
  const handlers: Record<string, Handler> = {
    "GET /celebrations": () => ({ items: [A, B] }),
    "GET /celebrations/event-types": () => ({ items: [WEDDING] }),
    [`GET /celebrations/${A.id}`]: () => A,
    [`GET /celebrations/${B.id}`]: () => B,
    ...extra
  };
  return fakeClient(handlers);
}

const memory = (): CelebrationMemory => { const data = new Map<string, string>(); return { read: async (key) => data.get(key) ?? null, write: async (key, value) => { data.set(key, value); } }; };

/** The host `Stack`'s screens, by the route name Expo Router gives them. */
const SCREENS: Readonly<Record<string, ComponentType>> = {
  inicio: SummaryRoute,
  configuracion: SettingsRoute,
  "editor/[section]": EditorRoute,
  "invitados/index": GuestsRoute,
  "invitados/nuevo": NewGuestRoute,
  "regalos/index": GiftsRoute
};

/** `/editor/general?c=c-a` → `editor/[section]` with `{ section: "general", c: "c-a" }`, as Expo Router's linking resolves it. */
function routeOf(href: string): { readonly name: string; readonly params: Record<string, string> } {
  const [path = href, query = ""] = href.split("?");
  const parts = path.split("/").filter(Boolean);
  for (const name of Object.keys(SCREENS)) {
    const segments = name.split("/").filter((segment) => segment !== "index");
    if (segments.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (segments.every((segment, index) => { const dynamic = /^\[(.+)\]$/.exec(segment); if (dynamic) { params[dynamic[1]!] = parts[index]!; return true; } return segment === parts[index]; })) {
      return { name, params: { ...params, ...Object.fromEntries(new URLSearchParams(query)) } };
    }
  }
  throw new Error(`No route for ${href} in this test`);
}

type State = StackNavigationState<ParamListBase>;
type Action = { readonly type: string; readonly payload?: object; readonly source?: string; readonly target?: string };

/** A host `Stack` driven by React Navigation's `StackRouter`. */
function createStack(first: string) {
  const router = StackRouter({});
  const options = { routeNames: Object.keys(SCREENS), routeParamList: {}, routeGetIdList: {} };
  let state = router.getRehydratedState({ routes: [routeOf(first)] }, options) as State;
  const navigations = new Map<string, TestNavigation & { readonly getState: () => State; readonly dispatch: (action: Action) => void }>();
  const listeners = new Set<() => void>();
  const focusedKey = (): string => state.routes[state.index]!.key;
  const navigationOf = (key: string) => {
    let navigation = navigations.get(key);
    if (!navigation) { navigation = Object.assign(createTestNavigation(key === focusedKey(), key), { getState: () => state, dispatch: (action: Action) => apply(action) }); navigations.set(key, navigation); }
    return navigation;
  };
  /** Every action the router applied (or a `beforeRemove` listener stopped), in order. */
  const log: { readonly action: Action; readonly applied: boolean }[] = [];
  function apply(action: Action): void {
    const next = router.getStateForAction(state, action as Parameters<typeof router.getStateForAction>[1], options) as State | null;
    if (!next) { log.push({ action, applied: false }); return; }
    // React Navigation asks every route the action removes first; one that stops it cancels the whole action.
    const removed = state.routes.filter((route) => !next.routes.some((kept) => kept.key === route.key));
    if (!removed.every((route) => navigationOf(route.key).emitBeforeRemove(action))) { log.push({ action, applied: false }); return; }
    log.push({ action, applied: true });
    state = next;
    for (const route of removed) navigations.delete(route.key);
    for (const route of state.routes) navigationOf(route.key).setFocused(route.key === focusedKey());
    listeners.forEach((listener) => listener());
  }
  // What a screen asks the router (`router.push`, `router.setParams`) is applied to this stack, as Expo Router does.
  const originalPush = routerCalls.push.bind(routerCalls);
  routerCalls.push = (...calls) => {
    const length = originalPush(...calls);
    for (const call of calls) {
      if (call.method === "push") { const { name, params } = routeOf(String(call.target)); apply({ type: "PUSH", payload: { name, params } }); }
      if (call.method === "setParams") apply({ type: "SET_PARAMS", payload: { params: call.target as object }, source: focusedKey() });
    }
    return length;
  };
  function Stack(): ReactNode {
    const current = useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => state);
    return <>{current.routes.map((route) => {
      const Screen = SCREENS[route.name]!;
      const params = Object.fromEntries(Object.entries(route.params ?? {}).map(([key, value]) => [key, String(value)]));
      return <TestRoute key={route.key} navigation={navigationOf(route.key)} params={params}><Screen /></TestRoute>;
    })}</>;
  }
  return {
    Stack,
    state: () => state,
    log,
    /** The paths of the stack, bottom first, with each route's key (a new key is a new mount). */
    routes: () => state.routes.map((route) => ({ key: route.key, path: stackRoutePath(route), params: route.params })),
    restore: () => { routerCalls.push = originalPush; }
  };
}

let stack: ReturnType<typeof createStack> | null = null;
function render(first: string, client = world().client) {
  stack = createStack(first);
  const shell = new ShellStore();
  const store = new ActiveCelebrationStore(memory());
  renderApp(<ActiveCelebrationProvider store={store}><PersistentShell store={shell}><stack.Stack /></PersistentShell></ActiveCelebrationProvider>, client, HOST);
  return { stack, shell };
}

/** The switcher of the screen in front (screens behind stay mounted, the front one is last). */
const switcher = (): HTMLElement => screen.getAllByTestId("celebration-switcher").at(-1)!;
async function switchTo(id: string): Promise<void> {
  fireEvent.click(switcher());
  const dialog = await screen.findByTestId("celebration-switcher-dialog");
  fireEvent.click(within(dialog).getByTestId(`celebration-option-${id}`));
}
const destination = (shell: ShellStore, key: string): string => shell.snapshot().nav.find((item) => item.key === key)!.href;
const inputValue = (testID: string): string => (screen.getByTestId(testID) as HTMLInputElement).value;
/** A picker shows its value in its accessible name («Moneda: BOB»). */
const pickerName = (testID: string): string | null => screen.getByTestId(testID).getAttribute("aria-label");

function setWidth(width: number): void {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  act(() => { window.dispatchEvent(new Event("resize")); });
}

configure({ asyncUtilTimeout: 15_000 });

describe("pila del anfitrión: cambiar de celebración o de filtro monta una pantalla nueva (M50)", () => {
  beforeEach(() => { resetRouter(); resetScreenArrivals(); setWidth(390); });
  afterEach(() => { stack?.restore(); stack = null; setWidth(1024); vi.restoreAllMocks(); });

  it("Configuración: A y B con la misma versión y B en caché; cambiar a B monta otra instancia con los datos de B, nunca el formulario de A", async () => {
    const { stack } = render("/configuracion?c=c-b");
    await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
    await switchTo("c-a");
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    const first = stack.routes();
    expect(first.map((route) => route.path)).toEqual(["/configuracion"]);
    fireEvent.click(await screen.findByTestId("more-settings"));
    await waitFor(() => expect(pickerName("settings-currency")).toBe("Moneda: BOB"));
    // B is in the cache (visited first) and has the same version as A.
    await switchTo("c-b");
    await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
    const second = stack.routes();
    expect(second).toHaveLength(1);
    expect(second[0]!.key).not.toBe(first[0]!.key);
    expect(second[0]!.params).toEqual({ c: "c-b" });
    // A new instance: «Más opciones» starts closed again, and holds B's currency.
    fireEvent.click(await screen.findByTestId("more-settings"));
    await waitFor(() => expect(pickerName("settings-currency")).toBe("Moneda: USD"));
    expect(screen.getAllByTestId("settings-currency")).toHaveLength(1);
    expect(stack.log.map((entry) => entry.action.type)).not.toContain("SET_PARAMS");
  });

  it("Contenido: lo escrito en A no aparece bajo B; con cambios sin guardar, cambiar de celebración pregunta antes y «Seguir editando» conserva lo escrito", async () => {
    const { stack } = render("/editor/general?c=c-b");
    await waitFor(() => expect(inputValue("field-title")).toBe("Quince de Bea"));
    await switchTo("c-a");
    await waitFor(() => expect(inputValue("field-title")).toBe("Boda de Ana"));
    const aKey = stack.routes()[0]!.key;
    fireEvent.change(screen.getByTestId("field-title"), { target: { value: "Boda de Ana EDITADA" } });
    // The app's own dialog asks (never the browser's): «Seguir editando» changes nothing, the draft stays.
    const confirm = vi.spyOn(window, "confirm");
    await switchTo("c-b");
    const dialog = await screen.findByRole("alert");
    expect(within(dialog).getByText("Hay cambios sin guardar")).toBeTruthy();
    fireEvent.click(within(dialog).getByText("Seguir editando"));
    await waitFor(() => expect(screen.queryByTestId("leave-guard-stay")).toBeNull());
    expect(stack.routes()[0]!.key).toBe(aKey);
    expect(inputValue("field-title")).toBe("Boda de Ana EDITADA");
    // «Salir sin guardar»: a NEW instance of B, with B's title (B is cached and has the same version).
    await switchTo("c-b");
    fireEvent.click(await screen.findByTestId("leave-guard-leave"));
    expect(confirm).not.toHaveBeenCalled();
    await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
    expect(stack.routes()).toHaveLength(1);
    expect(stack.routes()[0]!.key).not.toBe(aKey);
    await waitFor(() => expect(inputValue("field-title")).toBe("Quince de Bea"));
    expect(screen.getAllByTestId("field-title")).toHaveLength(1);
  });

  it("Invitados: la lista de A nunca se muestra bajo B mientras llega la de B", async () => {
    const bList = deferred<unknown>();
    const { client } = world({
      [`GET /guests/celebrations/${A.id}/guest-list`]: () => guestPage(A.id, "Ana Invitada"),
      [`GET /guests/celebrations/${B.id}/guest-list`]: () => bList.promise
    });
    const { stack } = render("/invitados?c=c-a", client);
    expect(await screen.findByText(/Ana Invitada/)).toBeTruthy();
    const aKey = stack.routes()[0]!.key;
    await switchTo("c-b");
    await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
    expect(stack.routes()[0]!.key).not.toBe(aKey);
    // B's list has not arrived: A's guests are nowhere on screen (not as a placeholder, not in a screen kept behind).
    expect(screen.queryByText(/Ana Invitada/)).toBeNull();
    await act(async () => { bList.resolve(guestPage(B.id, "Bea Invitada")); });
    expect(await screen.findByText(/Bea Invitada/)).toBeTruthy();
    expect(screen.queryByText(/Ana Invitada/)).toBeNull();
  });

  it("Nuevo invitado: tocar Inicio con lo escrito sin guardar pregunta antes de cerrar el formulario; sin nada escrito, vuelve sin preguntar", async () => {
    const { stack, shell } = render("/inicio?c=c-a");
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    act(() => shell.navigate("/invitados/nuevo?c=c-a"));
    fireEvent.change(await screen.findByTestId("guest-name"), { target: { value: "Luz Mamani" } });
    act(() => shell.navigate(destination(shell, "home")));
    fireEvent.click(await screen.findByTestId("leave-guard-stay"));
    await waitFor(() => expect(screen.queryByTestId("leave-guard-stay")).toBeNull());
    expect(stack.routes().map((route) => route.path)).toEqual(["/inicio", "/invitados/nuevo"]);
    expect(inputValue("guest-name")).toBe("Luz Mamani");
    // Emptied, the form closes freely.
    fireEvent.change(screen.getByTestId("guest-name"), { target: { value: "" } });
    act(() => shell.navigate(destination(shell, "home")));
    expect(screen.queryByTestId("leave-guard-stay")).toBeNull();
    expect(stack.routes().map((route) => route.path)).toEqual(["/inicio"]);
  });

  it("Nuevo invitado: «Salir sin guardar» cierra el formulario y lleva a Inicio con la acción que se detuvo", async () => {
    const { stack, shell } = render("/inicio?c=c-a");
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    act(() => shell.navigate("/invitados/nuevo?c=c-a"));
    fireEvent.change(await screen.findByTestId("guest-name"), { target: { value: "Luz Mamani" } });
    act(() => shell.navigate(destination(shell, "home")));
    fireEvent.click(await screen.findByTestId("leave-guard-leave"));
    await waitFor(() => expect(stack.routes().map((route) => route.path)).toEqual(["/inicio"]));
    expect(stack.log.filter((entry) => entry.action.type === "POP").map((entry) => entry.applied)).toEqual([false, true]);
  });

  it("atrás del navegador con cambios: la dirección vuelve a la del formulario mientras pregunta; la barra no toca la dirección", async () => {
    const forward = vi.spyOn(window.history, "forward").mockImplementation(() => undefined);
    const { stack, shell } = render("/inicio?c=c-a");
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    act(() => shell.navigate("/invitados/nuevo?c=c-a"));
    window.history.pushState(null, "", "/invitados/nuevo?c=c-a");
    fireEvent.change(await screen.findByTestId("guest-name"), { target: { value: "Luz Mamani" } });
    // The bar: the address is still the form's, nothing to restore.
    act(() => shell.navigate(destination(shell, "home")));
    fireEvent.click(await screen.findByTestId("leave-guard-stay"));
    await waitFor(() => expect(screen.queryByTestId("leave-guard-stay")).toBeNull());
    expect(forward).not.toHaveBeenCalled();
    // The browser's back: the address is already Inicio's when the form is asked; the guard steps forward to the form's entry.
    window.history.replaceState(null, "", "/inicio?c=c-a");
    act(() => shell.navigate(destination(shell, "home")));
    expect(forward).toHaveBeenCalledTimes(1);
    fireEvent.click(await screen.findByTestId("leave-guard-stay"));
    expect(stack.routes().map((route) => route.path)).toEqual(["/inicio", "/invitados/nuevo"]);
    expect(inputValue("guest-name")).toBe("Luz Mamani");
    window.history.replaceState(null, "", "/");
  });
});

describe("CA-3 de FE #319 con la pila acotada: volver a llegar a Regalos o a Mi invitación vuelve a preguntar", () => {
  beforeEach(() => { resetRouter(); resetScreenArrivals(); setWidth(390); });
  afterEach(() => { stack?.restore(); stack = null; setWidth(1024); });

  for (const [first, second] of [["gifts", "invitation"], ["invitation", "gifts"]] as const) {
    it(`${first} → ${second} → (activa pasa a B) → ${first} por la barra: pregunta otra vez, con B marcada, y nunca muestra A`, async () => {
      const { stack, shell } = render("/inicio?c=c-a");
      await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
      // Arrive at the first destination by the bar and choose A there.
      act(() => shell.navigate(destination(shell, first)));
      fireEvent.click(within(await screen.findByTestId("celebration-chooser")).getByTestId("celebration-option-c-a"));
      await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
      const firstKey = stack.routes()[1]!.key;
      // Then the second destination, choosing A; there the person switches to B (B becomes the active one).
      act(() => shell.navigate(destination(shell, second)));
      fireEvent.click(within(await screen.findByTestId("celebration-chooser")).getByTestId("celebration-option-c-a"));
      await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
      await switchTo("c-b");
      await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
      expect(stack.routes()).toHaveLength(3);
      // Back to the first destination by the bar (no `?c=`): its open copy (A) is closed and a new one asks, B marked and first.
      const href = destination(shell, first);
      expect(href).not.toContain("c=");
      act(() => shell.navigate(href));
      const chooser = await screen.findByTestId("celebration-chooser");
      const routes = stack.routes();
      expect(routes).toHaveLength(2);
      expect(routes[1]!.key).not.toBe(firstKey);
      expect((routes[1]!.params as Record<string, unknown> | undefined)?.["c"]).toBeUndefined();
      expect(within(chooser).getAllByRole("radio")[0]!.getAttribute("aria-label")).toBe("Quince de Bea");
      expect(within(chooser).getByTestId("celebration-option-c-b").getAttribute("aria-checked")).toBe("true");
      // Only Inicio (behind, opened for A) keeps A; the destination in front has no celebration until the person chooses one.
      expect(routes.map((route) => (route.params as Record<string, unknown> | undefined)?.["c"])).toEqual(["c-a", undefined]);
      fireEvent.click(within(chooser).getByTestId("celebration-option-c-b"));
      await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
      // A second arrival with the same choice in the address (a tab with `?c=c-b`) goes back to it without asking.
      expect(stack.routes()[1]!.params).toMatchObject({ c: "c-b" });
    });
  }
});
