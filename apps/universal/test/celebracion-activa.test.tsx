import { useState, type ComponentType, type ReactNode } from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { configure } from "@testing-library/react";
import type { Celebration } from "@rsvp/query-hooks";
import SummaryRoute from "../app/(host)/inicio";
import GiftsRoute from "../app/(host)/regalos/index";
import EditorRoute from "../app/(host)/editor/[section]";
import CelebrationsRoute from "../app/(host)/celebraciones";
import ProfileRoute from "../app/(host)/perfil/index";
import OnboardingRoute from "../app/(host)/onboarding/[step]";
import { ActiveCelebrationStore, activeCelebrationKey, type CelebrationMemory } from "../src/host/active-celebration";
import { ActiveCelebrationProvider } from "../src/host/active-celebration";
import { PersistentShell, ShellStore } from "../src/host/shell";
import { resetScreenArrivals } from "../src/platform/screen-arrival";
import { createTestNavigation, resetRouter, routerCalls, TestRoute, type TestNavigation } from "./stubs/expo-router";
import { CELEBRATION, fakeClient, HOST, renderApp, WEDDING, type Handler } from "./support";

/**
 * Pablo, iPhone, TestFlight build 39 (2026-12-07): «se sigue mezclando y no deja ver en Mi invitación, Regalos y el resto seleccionar la
 * celebración». With several celebrations, the host's celebration lived only in each screen's `?c=`: an account screen (Celebraciones,
 * Perfil) or a screen opened without it dropped it from the frame's links, every section fell on «Elige una celebración», choosing in the
 * list sent the person to Inicio, and nothing could switch the celebration from Regalos or Mi invitación.
 *
 * These tests drive the REAL host route files (useHostRoute → screen → gate → Screen → frame) inside a `Stack` as the navigator keeps it:
 * every visited screen stays mounted with its own address, and only the one in front is focused.
 */

const A: Celebration = { ...CELEBRATION, id: "c-a", slug: "boda-ana", content: { ...CELEBRATION.content, title: "Boda de Ana" } };
const B: Celebration = { ...CELEBRATION, id: "c-b", slug: "quince-bea", content: { ...CELEBRATION.content, title: "Quince de Bea" } };

function world(items: readonly Celebration[] = [A, B]) {
  const handlers: Record<string, Handler> = {
    "GET /celebrations": () => ({ items }),
    "GET /celebrations/event-types": () => ({ items: [WEDDING] })
  };
  for (const celebration of items) handlers[`GET /celebrations/${celebration.id}`] = () => celebration;
  return fakeClient(handlers);
}

/** The device's memory, in RAM: what a previous session left and what this one writes. */
function memory(initial: Record<string, string> = {}): CelebrationMemory & { readonly data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return { data, read: async (key) => data.get(key) ?? null, write: async (key, value) => { data.set(key, value); } };
}

const ROUTES: Readonly<Record<string, { readonly Route: ComponentType; readonly params?: Record<string, string> }>> = {
  "/inicio": { Route: SummaryRoute },
  "/regalos": { Route: GiftsRoute },
  "/editor/general": { Route: EditorRoute, params: { section: "general" } },
  "/celebraciones": { Route: CelebrationsRoute },
  "/perfil": { Route: ProfileRoute },
  "/onboarding/1": { Route: OnboardingRoute, params: { step: "1" } }
};

interface Entry { readonly key: number; readonly path: string; readonly Route: ComponentType; readonly params: Record<string, string>; readonly navigation: TestNavigation }

/** A `Stack`: `open` pushes a route (it mounts focused, then the one behind gets `blur`); `back` pops to the previous one. */
function createStack() {
  let push: (href: string) => void = () => undefined;
  let pop: () => void = () => undefined;
  let next = 0;
  const entryOf = (href: string, focused: boolean): Entry => {
    const [path = href, query = ""] = href.split("?");
    const route = ROUTES[path];
    if (!route) throw new Error(`No route for ${path} in this test`);
    return { key: next++, path, Route: route.Route, params: { ...route.params, ...Object.fromEntries(new URLSearchParams(query)) }, navigation: createTestNavigation(focused) };
  };
  let entries: Entry[] = [];
  function Stack({ first }: { readonly first: string }): ReactNode {
    const [list, setList] = useState<Entry[]>(() => { entries = [entryOf(first, true)]; return entries; });
    push = (href) => { const entry = entryOf(href, true); entries = [...entries, entry]; setList(entries); };
    pop = () => { entries = entries.slice(0, -1); setList(entries); };
    return <>{list.map(({ key, Route, params, navigation }) => <TestRoute key={key} navigation={navigation} params={params}><Route /></TestRoute>)}</>;
  }
  return {
    Stack,
    open: (href: string) => {
      const behind = entries.at(-1);
      act(() => push(href));
      act(() => behind?.navigation.setFocused(false));
    },
    back: () => {
      const leaving = entries.at(-1);
      act(() => leaving?.navigation.setFocused(false));
      act(() => pop());
      act(() => entries.at(-1)?.navigation.setFocused(true));
    },
    /** The address the screen in front asked to go to, as the router received it (bottom bar, switcher, a row). */
    followLastPush: () => {
      const last = [...routerCalls].reverse().find((call) => call.method === "push");
      if (!last) throw new Error("nothing was pushed");
      const target = String(last.target);
      const stack = createStackRef.current;
      stack?.open(target);
      return target;
    },
    entries: () => entries
  };
}
const createStackRef: { current: ReturnType<typeof createStack> | null } = { current: null };

function render(first: string, { client = world().client, mem = memory(), account = HOST.userId }: { readonly client?: ReturnType<typeof world>["client"]; readonly mem?: ReturnType<typeof memory>; readonly account?: string | null } = {}) {
  const stack = createStack();
  createStackRef.current = stack;
  const shell = new ShellStore();
  const store = new ActiveCelebrationStore(mem);
  renderApp(<ActiveCelebrationProvider store={store}><PersistentShell store={shell}><stack.Stack first={first} /></PersistentShell></ActiveCelebrationProvider>, client, { ...HOST, userId: account });
  return { stack, shell, store, mem };
}

/** Every address of the frame (destinations and their tabs) that belongs to one celebration, i.e. not the account screens. */
function frameLinks(shell: ShellStore): string[] {
  return shell.snapshot().nav.flatMap((item) => [item.href, ...(item.tabs ?? []).map((tab) => tab.href)]).filter((href) => !/^\/(celebraciones|organizaciones|invitaciones)/.test(href));
}
/** The switcher of the screen in front: the `Stack` keeps earlier screens mounted (and in the document), the newest one last. */
const switcher = (): HTMLElement => screen.getAllByTestId("celebration-switcher").at(-1)!;
const setParamsCalls = (): unknown[] => routerCalls.filter((call) => call.method === "setParams").map((call) => call.target);

// react-native-web reads `documentElement.clientWidth` (0 in jsdom).
function setWidth(width: number): void {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  act(() => { window.dispatchEvent(new Event("resize")); });
}

// The host zone loads lazily (one chunk for every host screen): the first screen of the file waits for it.
configure({ asyncUtilTimeout: 15_000 });

describe("celebración activa del anfitrión (una sola fuente de verdad)", () => {
  beforeEach(() => { resetRouter(); resetScreenArrivals(); setWidth(390); });
  afterEach(() => setWidth(1024));

  it("Resumen A → Regalos → Mi invitación por la barra: siempre A, en el encabezado, en los datos y en cada enlace del marco", async () => {
    const { client, calls } = world();
    const { stack, shell, mem } = render("/inicio?c=c-a", { client });
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    await waitFor(() => expect(mem.data.get(activeCelebrationKey(HOST.userId!))).toBe("c-a"));
    for (const destination of ["gifts", "invitation"] as const) {
      // The bottom bar's destination, as the person taps it.
      const href = shell.snapshot().nav.find((item) => item.key === destination)!.href;
      expect(href).toContain("c=c-a");
      act(() => shell.navigate(href));
      stack.followLastPush();
      await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
      expect(frameLinks(shell).every((link) => link.includes("c=c-a")), frameLinks(shell).join(" ")).toBe(true);
    }
    expect(stack.entries().map((entry) => entry.path)).toEqual(["/inicio", "/regalos", "/editor/general"]);
    // No request ever asked for B's data.
    expect(calls.filter((call) => call.path.includes("c-b"))).toEqual([]);
  });

  it("una pantalla de cuenta (Celebraciones, Perfil) no pierde la celebración: la barra lleva a Regalos de A, no a «Elige una celebración»", async () => {
    const { stack, shell } = render("/inicio?c=c-a");
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    stack.open("/celebraciones?lista=1");
    await screen.findByTestId("create-celebration");
    await waitFor(() => expect(shell.snapshot().current).toBe("celebrations"));
    expect(shell.snapshot().nav.find((item) => item.key === "gifts")!.href).toBe("/regalos?c=c-a");
    // The account screen's own address is left alone (no `?c=` noise on Celebraciones).
    expect(setParamsCalls()).toEqual([]);
    stack.open("/perfil");
    await screen.findByTestId("row-settings");
    expect(shell.snapshot().nav.find((item) => item.key === "gifts")!.href).toBe("/regalos?c=c-a");
  });

  it("Perfil SÍ toma la celebración activa y la escribe en su dirección: sus filas (avisos, canales, push) son de esa celebración", async () => {
    // Decisión (DECISIONS.md, «Celebración activa del anfitrión»): a diferencia de Celebraciones, Equipo e Invitaciones, Perfil usa la
    // celebración en sus filas, así que su dirección la lleva como cualquier sección (recarga y enlace muestran las mismas filas).
    const mem = memory({ [activeCelebrationKey(HOST.userId!)]: "c-b" });
    const { shell } = render("/perfil", { mem });
    await waitFor(() => expect(setParamsCalls()).toEqual([{ c: "c-b" }]));
    fireEvent.click(await screen.findByTestId("row-inbox"));
    expect(routerCalls.filter((call) => call.method === "push").at(-1)?.target).toBe("/notificaciones?c=c-b");
    expect(frameLinks(shell).every((link) => link.includes("c=c-b"))).toBe(true);
  });

  it("una sección abierta sin ?c= muestra la celebración activa y la escribe en su dirección (recarga, enlace y marco dicen lo mismo)", async () => {
    const mem = memory({ [activeCelebrationKey(HOST.userId!)]: "c-b" });
    const { shell } = render("/regalos", { mem });
    await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
    expect(screen.queryByTestId("celebration-chooser")).toBeNull();
    expect(setParamsCalls()).toEqual([{ c: "c-b" }]);
    expect(frameLinks(shell).every((link) => link.includes("c=c-b"))).toBe(true);
  });

  it("sin celebración recordada y con varias, se elige EN EL MISMO LUGAR y la persona se queda en Regalos", async () => {
    const { shell, mem } = render("/regalos");
    const chooser = await screen.findByTestId("celebration-chooser");
    // Still Regalos: the screen's own title and the frame's highlight.
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Regalos");
    expect(shell.snapshot().current).toBe("gifts");
    const options = within(chooser).getAllByRole("radio");
    expect(options.map((option) => option.getAttribute("aria-label"))).toEqual(["Boda de Ana", "Quince de Bea"]);
    fireEvent.click(within(chooser).getByTestId("celebration-option-c-b"));
    await waitFor(() => expect(switcher().textContent).toContain("Quince de Bea"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Regalos");
    expect(routerCalls.filter((call) => call.method === "push")).toEqual([]);
    expect(setParamsCalls()).toEqual([{ c: "c-b" }]);
    await waitFor(() => expect(mem.data.get(activeCelebrationKey(HOST.userId!))).toBe("c-b"));
  });

  it("cambiar a B desde Regalos abre Regalos de B y todo el marco pasa a B; volver atrás muestra A y el marco vuelve a A", async () => {
    const { stack, shell, mem } = render("/regalos?c=c-a");
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    fireEvent.click(switcher());
    const dialog = await screen.findByTestId("celebration-switcher-dialog");
    fireEvent.click(within(dialog).getByTestId("celebration-option-c-b"));
    expect(stack.followLastPush()).toBe("/regalos?c=c-b");
    await waitFor(() => expect(shell.snapshot().nav.find((item) => item.key === "home")!.href).toBe("/inicio?c=c-b"));
    expect(frameLinks(shell).every((link) => link.includes("c=c-b"))).toBe(true);
    await waitFor(() => expect(mem.data.get(activeCelebrationKey(HOST.userId!))).toBe("c-b"));
    // The person goes back (the iPhone's edge swipe): the screen in front is A's again, and the frame follows the screen in front.
    stack.back();
    await waitFor(() => expect(shell.snapshot().nav.find((item) => item.key === "home")!.href).toBe("/inicio?c=c-a"));
    await waitFor(() => expect(mem.data.get(activeCelebrationKey(HOST.userId!))).toBe("c-a"));
  });

  it("una pantalla de otra celebración que quedó montada detrás y se redibuja no cambia la celebración activa ni el marco", async () => {
    const { stack, shell, mem } = render("/regalos?c=c-b");
    await waitFor(() => expect(mem.data.get(activeCelebrationKey(HOST.userId!))).toBe("c-b"));
    stack.open("/inicio?c=c-a");
    await waitFor(() => expect(mem.data.get(activeCelebrationKey(HOST.userId!))).toBe("c-a"));
    // B's Regalos, still mounted behind, gets new data and re-renders.
    act(() => stack.entries()[0]!.navigation.setFocused(false));
    expect(mem.data.get(activeCelebrationKey(HOST.userId!))).toBe("c-a");
    expect(frameLinks(shell).every((link) => link.includes("c=c-a"))).toBe(true);
  });

  it("una celebración recordada que ya no está en la lista de la persona se ignora (no se muestra ni se pide)", async () => {
    const { client, calls } = world([A, B]);
    render("/regalos", { client, mem: memory({ [activeCelebrationKey(HOST.userId!)]: "c-borrada" }) });
    expect(await screen.findByTestId("celebration-chooser")).toBeTruthy();
    expect(calls.filter((call) => call.path.includes("c-borrada"))).toEqual([]);
  });

  it("lo recordado es de cada cuenta: otra cuenta en el mismo teléfono no hereda la celebración", async () => {
    const mem = memory({ [activeCelebrationKey("u-otra")]: "c-b" });
    render("/regalos", { mem });
    expect(await screen.findByTestId("celebration-chooser")).toBeTruthy();
    expect(setParamsCalls()).toEqual([]);
  });

  it("con una sola celebración no hay nada que elegir: va directo a ella y el encabezado no muestra el selector", async () => {
    render("/regalos", { client: world([A]).client });
    await waitFor(() => expect(setParamsCalls()).toEqual([{ c: "c-a" }]));
    expect(screen.queryByTestId("celebration-chooser")).toBeNull();
    expect(screen.queryByTestId("celebration-switcher")).toBeNull();
  });

  it("el alta (onboarding sin ?c=) nunca toma la celebración activa: es una celebración NUEVA", async () => {
    render("/onboarding/1", { mem: memory({ [activeCelebrationKey(HOST.userId!)]: "c-a" }) });
    await screen.findByRole("heading", { level: 1 });
    // The list and the remembered value have both answered by now (the same frame that would have written `?c=`).
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
    expect(setParamsCalls()).toEqual([]);
  });
});

describe("selector de celebración: accesibilidad", () => {
  beforeEach(() => { resetRouter(); resetScreenArrivals(); setWidth(390); });
  afterEach(() => setWidth(1024));

  it("es un botón cuyo nombre empieza con el texto visible, dice si está abierto, ofrece radios con la actual marcada y devuelve el foco al cerrar", async () => {
    render("/regalos?c=c-a");
    await waitFor(() => expect(switcher().textContent).toContain("Boda de Ana"));
    const button = switcher();
    expect(button.getAttribute("role")).toBe("button");
    expect(button.getAttribute("aria-label")!.startsWith("Boda de Ana")).toBe(true);
    expect(button.getAttribute("aria-label")).toContain("Cambiar de celebración");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(button);
    const dialog = await screen.findByTestId("celebration-switcher-dialog");
    expect(switcher().getAttribute("aria-expanded")).toBe("true");
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.getAttribute("aria-label")).toBe("¿Qué celebración quieres ver?");
    const radios = within(dialog).getAllByRole("radio");
    expect(radios.map((radio) => [radio.getAttribute("aria-label"), radio.getAttribute("aria-checked")])).toEqual([["Boda de Ana", "true"], ["Quince de Bea", "false"]]);
    fireEvent.click(within(dialog).getByTestId("celebration-switcher-close"));
    await waitFor(() => expect(screen.queryByTestId("celebration-switcher-dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(switcher()));
    // Choosing the one already shown changes nothing.
    fireEvent.click(switcher());
    fireEvent.click(within(await screen.findByTestId("celebration-switcher-dialog")).getByTestId("celebration-option-c-a"));
    expect(routerCalls.filter((call) => call.method === "push")).toEqual([]);
  });

  it("en inglés el selector y la elección en el lugar están traducidos", async () => {
    resetRouter();
    const stack = createStack();
    createStackRef.current = stack;
    renderApp(<ActiveCelebrationProvider store={new ActiveCelebrationStore(memory())}><PersistentShell><stack.Stack first="/regalos" /></PersistentShell></ActiveCelebrationProvider>, world().client, HOST, "en-US");
    const chooser = await screen.findByTestId("celebration-chooser");
    expect(chooser.textContent).toContain("Which celebration do you want to continue with?");
  });
});
