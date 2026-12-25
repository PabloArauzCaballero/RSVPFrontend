import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminNav, ADMIN_ROUTES } from "../src/admin/admin-screen";
import { HOST_ROUTES, hostNav, type HostRoute } from "../src/host/routes";
import { ActionButton, OverflowMenu } from "../src/host/ui";
import { accountBar, barSplit, isCurrentDestination, Screen } from "../src/host/shell";
import { portalNav, PORTAL_ROUTES } from "../src/provider/frame";
import { baseHandlers, fakeClient, renderApp } from "./support";

/** Brief §2: the menus shrink to 6 / 5 / 4 destinations; every existing route stays reachable as a tab. */
const t = (key: string): string => key;
const tabKeys = (nav: ReturnType<typeof hostNav>): string[] => nav.flatMap((item) => (item.tabs ?? []).map((tab) => tab.key));

describe("two-level navigation", () => {
  it("host: seven destinations (M3 added Profile), and every route that used to be a menu entry is exactly one tab", () => {
    const nav = hostNav(t, "c-1");
    expect(nav.map((item) => item.key)).toEqual(["home", "guests", "gifts", "invitation", "alerts", "settings", "profile"]);
    const keys = tabKeys(nav);
    expect(new Set(keys).size).toBe(keys.length);
    const formerEntries: HostRoute[] = ["summary", "guests", "report", "requests", "notifications", "preferences", "gifts", "giftInbox", "editor", "gallery", "translations", "templates", "design", "preview", "publish", "settings", "modes", "celebrations", "organizations", "profile"];
    // P2 «Proveedores para tu evento»: two new screens, tabs of Inicio (not former menu entries).
    const p2: HostRoute[] = ["providers", "providerQuotes"];
    expect([...keys].sort()).toEqual([...formerEntries, ...p2].sort());
    expect(nav.find((item) => item.key === "home")?.tabs?.map((tab) => tab.key)).toEqual(["summary", "providers", "providerQuotes"]);
    expect(Object.keys(HOST_ROUTES).length).toBeGreaterThan(keys.length); // sub-routes (import, groups…) report their parent tab
  });

  it("host: hrefs keep the same URLs, carry the celebration, and the destination opens its first tab", () => {
    const nav = hostNav(t, "c 1");
    const guests = nav.find((item) => item.key === "guests");
    expect(guests?.href).toBe("/invitados?c=c%201");
    expect(guests?.tabs?.map((tab) => tab.href)).toEqual(["/invitados?c=c%201", "/rsvp/reporte?c=c%201", "/bandeja/acompanantes?c=c%201"]);
    expect(nav.find((item) => item.key === "invitation")?.tabs?.[0]?.href).toBe("/editor/general?c=c%201");
    // «Personalizar» opens the invitation editor from the invitation destination (T1: nothing used to link to /diseno).
    expect(nav.find((item) => item.key === "invitation")?.tabs?.find((tab) => tab.key === "design")).toMatchObject({ label: "host.tabs.design", href: "/diseno?c=c%201" });
    const settings = nav.find((item) => item.key === "settings")?.tabs ?? [];
    expect(settings.find((tab) => tab.key === "celebrations")?.href).toBe("/celebraciones?lista=1");
    expect(settings.find((tab) => tab.key === "organizations")?.href).toBe("/organizaciones");
    // "Ajustes" lands on Configuración, not on Publicar (QA 2026-11-13).
    expect(nav.find((item) => item.key === "settings")?.href).toBe("/configuracion?c=c%201");
    expect(settings[0]?.key).toBe("settings");
  });

  it("provider: six destinations (U1 added Profile) covering all portal routes; admin: four groups covering all modules", () => {
    const portal = portalNav(t);
    expect(portal.map((item) => item.key)).toEqual(["overview", "offers", "agenda", "clients", "business", "profile"]);
    // Services, products and delivery terms are one list of offers: the two extra routes stay for shared links and light the "services" tab.
    // The account sub-screens (U1) light the Profile tab, like the host's.
    expect(tabKeys(portal).sort()).toEqual((Object.keys(PORTAL_ROUTES) as string[]).filter((key) => !["onboarding", "products", "delivery", "accountDetails", "accountPassword", "accountDevices", "accountDelete"].includes(key)).sort());
    // P1: an organizer also gets «Eventos de mis clientes», before the Profile; on a phone it is a row of the Profile (U1), so the bar keeps its five slots.
    const organizer = portalNav(t, { organizer: true });
    expect(organizer.map((item) => item.key)).toEqual(["overview", "offers", "agenda", "clients", "business", "clientEvents", "profile"]);
    expect(organizer[5]).toMatchObject({ label: "portal.dest.clientEvents", href: "/celebraciones", viaAccount: true });
    expect(accountBar(organizer, "home")?.tabs.map((item) => item.key)).toEqual(accountBar(portal, "home")?.tabs.map((item) => item.key));
    expect(portalNav(t, { organizer: false }).map((item) => item.key)).toEqual(portal.map((item) => item.key));
    const admin = adminNav(t);
    expect(admin.map((item) => item.key)).toEqual(["review", "catalog", "people", "operation", "profile"]);
    // The account sub-screens (U1) light the Profile tab, like the host's.
    expect(tabKeys(admin).sort()).toEqual(Object.keys(ADMIN_ROUTES).filter((key) => !["accountDetails", "accountPassword", "accountDevices", "accountDelete"].includes(key)).sort());
    // A24: Partners is a tab of "people", after users and organizations, so the destination still opens on users.
    const people = admin.find((item) => item.key === "people");
    expect(people?.tabs?.map((tab) => [tab.key, tab.href])).toEqual([["users", "/admin/usuarios"], ["organizations", "/admin/organizaciones"], ["partners", "/admin/partners"]]);
    expect(people?.href).toBe("/admin/usuarios");
  });

  it("a destination is current for any of its tabs; the bottom bar keeps five slots", () => {
    const [, guests, gifts] = hostNav(t, undefined);
    expect(isCurrentDestination(guests!, "report")).toBe(true);
    expect(isCurrentDestination(gifts!, "report")).toBe(false);
    expect(isCurrentDestination(gifts!, undefined)).toBe(false);
    expect(barSplit(6, true)).toBe(4);
    expect(barSplit(4, true)).toBe(4);
    expect(barSplit(5, true)).toBe(4);
    expect(barSplit(5, false)).toBe(5);
  });

  it("M3: on a phone the host bar is the four main destinations plus Profile; Notices and Settings are reached from Profile and light it", () => {
    const nav = hostNav(t, "c-1");
    const profile = nav.find((item) => item.key === "profile");
    expect(profile).toMatchObject({ account: true, href: "/perfil?c=c-1", label: "host.dest.profile" });
    expect(nav.filter((item) => item.viaAccount).map((item) => item.key)).toEqual(["alerts", "settings"]);
    const bar = accountBar(nav, "summary");
    expect(bar?.tabs.map((item) => item.key)).toEqual(["home", "guests", "gifts", "invitation"]);
    expect(bar?.account.key).toBe("profile");
    expect(bar?.accountActive).toBe(false);
    for (const current of ["profile", "notifications", "preferences", "settings", "modes", "celebrations", "organizations"]) expect(accountBar(nav, current)?.accountActive).toBe(true);
    // AN-9 · publishing is part of the invitation, in sight beside its content.
    expect(accountBar(nav, "publish")?.accountActive).toBe(false);
    expect(nav.find((item) => item.key === "invitation")?.tabs?.map((tab) => tab.key).slice(0, 2)).toEqual(["editor", "publish"]);
    // U1: the portal and the back office have the same bar: four destinations plus Profile, no «Más».
    expect(accountBar(portalNav(t), "home")?.account.key).toBe("profile");
    expect(accountBar(adminNav(t), "users")?.tabs.map((item) => item.key)).toEqual(["review", "catalog", "people", "operation"]);
  });
});

describe("Screen shows the section tabs of the active destination", () => {
  it("renders a tablist with the current tab selected, navigates on select, and moves focus with the arrows", () => {
    const { client } = fakeClient({ ...baseHandlers() });
    const go = vi.fn();
    renderApp(<Screen title="Invitados" intro="Quién viene y quién falta." nav={hostNav(t, "c-1")} current="report" onNavigate={go}><span>cuerpo</span></Screen>, client);
    const list = screen.getByRole("tablist");
    const tabs = within(list).getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
    expect(screen.getByText("Quién viene y quién falta.")).toBeTruthy();
    fireEvent.click(tabs[2] as HTMLElement);
    expect(go).toHaveBeenCalledWith("/bandeja/acompanantes?c=c-1");
    (tabs[1] as HTMLElement).focus();
    fireEvent.keyDown(tabs[1] as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabs[2]);
    fireEvent.keyDown(tabs[2] as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabs[0]);
  });

  it("keeps the column gap between a screen's blocks: the transition box does not swallow it (QA 2026-11-13, Equipo)", () => {
    const { client } = fakeClient({ ...baseHandlers() });
    renderApp(<Screen title="Equipo" nav={hostNav(t, undefined)} current="organizations" onNavigate={vi.fn()}><span>aviso</span><span>tarjeta</span></Screen>, client);
    const stack = screen.getByTestId("screen-stack");
    expect([...stack.children].map((child) => child.textContent)).toEqual(["aviso", "tarjeta"]);
    expect(getComputedStyle(stack).rowGap || getComputedStyle(stack).gap).not.toBe("");
  });

  // Inicio has three tabs since P2 (Resumen, Proveedores, Cotizaciones); Perfil is still a one-screen destination.
  it("shows no tab bar for a one-screen destination", () => {
    const { client } = fakeClient({ ...baseHandlers() });
    renderApp(<Screen title="Perfil" nav={hostNav(t, "c-1")} current="profile" onNavigate={() => undefined}><span>cuerpo</span></Screen>, client);
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("draws no overflow fade while the tabs fit (the fades appear only with scrollable content)", () => {
    const { client } = fakeClient({ ...baseHandlers() });
    renderApp(<Screen title="Invitados" nav={hostNav(t, "c-1")} current="report" onNavigate={() => undefined}><span>cuerpo</span></Screen>, client);
    expect(screen.queryByTestId("tabs-fade-left")).toBeNull();
    expect(screen.queryByTestId("tabs-fade-right")).toBeNull();
  });
});

describe("Screen header actions", () => {
  const nav = hostNav(t, "c-1");
  // react-native-web reads `documentElement.clientWidth` (0 in jsdom, so every other test renders the narrow layout).
  const setWidth = (width: number): void => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width }); act(() => { window.dispatchEvent(new Event("resize")); }); };
  afterEach(() => setWidth(0));

  it("wide: the primary action and the overflow menu sit in the header next to the title, with no sticky bar", () => {
    setWidth(1280);
    const { client } = fakeClient({ ...baseHandlers() });
    const onAdd = vi.fn();
    renderApp(<Screen title="Invitados" nav={nav} current="guests" onNavigate={() => undefined} actions={<ActionButton label="Agregar invitado" onPress={onAdd} />} menu={<OverflowMenu items={[{ key: "import", label: "Importar", onPress: () => undefined }]} />}><span>cuerpo</span></Screen>, client);
    const title = screen.getByRole("heading", { level: 1, name: "Invitados" });
    const add = screen.getByRole("button", { name: "Agregar invitado" });
    const more = screen.getByRole("button", { name: "Más opciones" });
    expect(screen.queryByTestId("screen-sticky-actions")).toBeNull();
    expect(title.closest("div")?.parentElement?.parentElement?.contains(add)).toBe(true);
    expect(more.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(add);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it("narrow: the menu stays in the header and the primary action moves into the sticky bar after the content", () => {
    setWidth(390);
    const { client } = fakeClient({ ...baseHandlers() });
    renderApp(<Screen title="Invitados" nav={nav} current="guests" onNavigate={() => undefined} actions={<ActionButton label="Agregar invitado" onPress={() => undefined} />} menu={<OverflowMenu items={[{ key: "import", label: "Importar", onPress: () => undefined }]} />}><span>cuerpo</span></Screen>, client);
    const bar = screen.getByTestId("screen-sticky-actions");
    expect(within(bar).getByRole("button", { name: "Agregar invitado" })).toBeTruthy();
    expect(within(bar).queryByRole("button", { name: "Más opciones" })).toBeNull();
    expect(screen.getByRole("button", { name: "Más opciones" })).toBeTruthy();
    expect(screen.getByText("cuerpo").compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    setWidth(0);
  });

  it("without actions or menu the header is unchanged", () => {
    setWidth(1280);
    const { client } = fakeClient({ ...baseHandlers() });
    renderApp(<Screen title="Inicio" nav={nav} current="summary" onNavigate={() => undefined}><span>cuerpo</span></Screen>, client);
    expect(screen.queryByTestId("screen-sticky-actions")).toBeNull();
    expect(screen.queryByRole("button", { name: "Más opciones" })).toBeNull();
  });
});
