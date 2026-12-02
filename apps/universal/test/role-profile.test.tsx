import { existsSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decideRoute, type SessionClaims } from "@rsvp/auth";
import { createTranslator } from "@rsvp/i18n";
import type { Me } from "@rsvp/query-hooks";
import { ADMIN_ROUTES, adminActiveRoute, adminNav } from "../src/admin/routes";
import { AdminAccountDeleteScreen, AdminProfileScreen } from "../src/admin/account-screen";
import { accountBar } from "../src/host/shell";
import { PORTAL_ROUTES, portalActiveRoute, portalNav } from "../src/provider/routes";
import { ProviderAccountDeleteScreen, ProviderAccountDetailsScreen, ProviderAccountDevicesScreen, ProviderProfileScreen } from "../src/provider/account-screen";
import { ProfileScreen as HostProfileScreen } from "../src/host/profile/profile-screen";
import { ADMIN, HttpFailure, fakeClient, renderApp } from "./support";
import { resetRouter, routerCalls } from "./stubs/expo-router";

/**
 * U1 · Every signed-in role gets the host's phone experience: a bottom bar of at most five slots whose last one is «Perfil», and the same
 * Profile (account, security, language, theme, help, sign-out) plus only what that role has. The route guards do not move: the account of
 * each role lives inside its own route group.
 */

const es = createTranslator("es-BO");
const en = createTranslator("en-US");
const PROVIDER: SessionClaims = { userId: "u-provider", roles: ["PROVIDER"], organizationIds: [] };
const ME: Me = {
  id: "u-provider", email: "luz@example.test", roles: ["PROVIDER"], emailVerified: true,
  profile: { givenName: "Luz", familyName: "Mamani", phone: null, country: "BO", city: "Sucre", locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false },
  createdAt: "2026-10-01T12:00:00Z", updatedAt: "2026-11-01T12:00:00Z"
};
const handlers = { "GET /identity/users/me": () => ME, "GET /identity/auth/devices": () => ({ items: [] }) };
const APP = join(__dirname, "..", "app");
/** The route file that serves an address inside a route group (`/portal/cuenta` → `app/(provider)/portal/cuenta/index.tsx`). */
const routeFile = (group: string, path: string): string => {
  const base = join(APP, `(${group})`, ...path.split("/").filter(Boolean));
  return existsSync(`${base}.tsx`) ? `${base}.tsx` : join(base, "index.tsx");
};
const groupTitles = (): (string | null)[] => screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);

beforeEach(() => resetRouter());
afterEach(() => { try { globalThis.localStorage?.clear(); } catch { /* jsdom always has it */ } });

describe("provider: the phone bar and the Profile", () => {
  it("the bar is Resumen, Ofertas, Agenda, Clientes and Perfil; «Mi ficha» is reached from Perfil and lights it", () => {
    const nav = portalNav(es);
    const bar = accountBar(nav, "home");
    expect(bar?.tabs.map((item) => item.label)).toEqual(["Resumen", "Ofertas", "Agenda", "Clientes"]);
    expect(bar?.account).toMatchObject({ key: "profile", label: "Perfil", href: "/portal/cuenta" });
    expect(bar?.tabs.length).toBeLessThanOrEqual(4);
    expect(bar?.accountActive).toBe(false);
    for (const current of ["microsite", "documents", "destinations", "account"]) expect(accountBar(nav, current)?.accountActive).toBe(true);
    for (const current of ["home", "services", "agenda", "quotes", "leads", "metrics"]) expect(accountBar(nav, current)?.accountActive).toBe(false);
    // From 960 px the sidebar keeps every destination: «Mi ficha» and «Perfil» are both there.
    expect(nav.map((item) => item.label)).toEqual(["Resumen", "Ofertas", "Agenda", "Clientes", "Mi ficha", "Perfil"]);
  });

  it("the account screens light the Profile tab", () => {
    for (const key of ["account", "accountDetails", "accountPassword", "accountDevices", "accountDelete"] as const) expect(portalActiveRoute(key)).toBe("account");
    expect(portalActiveRoute("microsite")).toBe("microsite");
  });

  it("every account address has its route file inside (provider), so the provider route guard still decides who opens it", () => {
    for (const key of ["account", "accountDetails", "accountPassword", "accountDevices", "accountDelete"] as const) {
      expect(PORTAL_ROUTES[key].startsWith("/portal/cuenta")).toBe(true);
      expect(existsSync(routeFile("provider", PORTAL_ROUTES[key])), PORTAL_ROUTES[key]).toBe(true);
    }
    // The microsite keeps its address: a shared link to /portal/perfil still opens the public profile.
    expect(PORTAL_ROUTES.microsite).toBe("/portal/perfil");
  });

  it("the common part is the host's own Profile, row for row and in the same order (rendered side by side, not a copied list)", async () => {
    const COMMON = new Set(["profile-identity", "profile-account", "row-details", "row-password", "row-devices", "row-delete-account", "profile-preferences", "profile-theme", "profile-language", "profile-help", "row-terms", "row-privacy", "row-contact", "profile-exit", "profile-sign-out"]);
    const order = (): string[] => [...document.querySelectorAll("[data-testid]")].map((node) => node.getAttribute("data-testid") ?? "").filter((id) => COMMON.has(id));
    const host = renderApp(<HostProfileScreen celebrationId="c-1" onNavigate={() => undefined} />, fakeClient(handlers).client);
    await screen.findByTestId("profile-name");
    const hostOrder = order();
    host.unmount();
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, PROVIDER);
    await screen.findByTestId("profile-name");
    expect(order()).toEqual(hostOrder);
    expect(hostOrder).toHaveLength(COMMON.size);
  });

  it("the Profile is the shared one plus «Mi ficha de proveedor»; no host-only group", async () => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, PROVIDER);
    expect((await screen.findByTestId("profile-name")).textContent).toBe("Luz Mamani");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(es("host.profile.title"));
    expect(groupTitles()).toEqual([es("host.profile.sections.account"), es("host.profile.sections.preferences"), es("portal.account.business"), es("host.profile.sections.help")]);
    for (const row of ["row-details", "row-password", "row-devices", "row-delete-account"]) expect(within(screen.getByTestId("profile-account")).getByTestId(row)).toBeTruthy();
    expect(within(screen.getByTestId("profile-preferences")).getByTestId("profile-theme")).toBeTruthy();
    expect(within(screen.getByTestId("profile-preferences")).getByTestId("profile-language")).toBeTruthy();
    expect(within(screen.getByTestId("profile-exit")).getByTestId("profile-sign-out")).toBeTruthy();
    // What only a host has does not leak in: no celebrations, inbox, teams or organizer group.
    for (const id of ["profile-celebrations", "profile-inbox", "row-organizations", "row-invitations", "profile-organizer", "row-client-events"]) expect(screen.queryByTestId(id)).toBeNull();
  });

  it.each([
    ["row-details", "/portal/cuenta/datos"], ["row-password", "/portal/cuenta/contrasena"], ["row-devices", "/portal/cuenta/dispositivos"], ["row-delete-account", "/portal/cuenta/eliminar-cuenta"],
    ["row-microsite", "/portal/perfil"], ["row-documents", "/portal/documentos"], ["row-destinations", "/portal/destinos"], ["row-terms", "/terminos"], ["row-privacy", "/privacidad"]
  ])("%s opens %s, inside the portal", async (row, href) => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, PROVIDER);
    await screen.findByTestId("profile-name");
    const target = screen.getByTestId(row);
    expect(target.getAttribute("role")).toBe("link");
    fireEvent.click(target);
    expect(routerCalls).toEqual([{ method: "push", target: href }]);
  });

  it("on a phone the bottom bar has five slots and the Perfil tab is the current one", async () => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, PROVIDER);
    await screen.findByTestId("profile-name");
    const bar = screen.getByRole("navigation");
    const links = within(bar).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Resumen", "Ofertas", "Agenda", "Clientes", "Perfil"]);
    expect(screen.getByTestId("tab-account").getAttribute("aria-current")).toBe("page");
    // No «Más» sheet any more: sign-out lives in the Profile.
    expect(within(bar).queryByRole("button", { name: es("common.more") })).toBeNull();
  });

  it("a sub-screen has the standard way back to the Profile, at the left above the title", async () => {
    renderApp(<ProviderAccountDetailsScreen />, fakeClient(handlers).client, PROVIDER);
    const back = await screen.findByTestId("profile-back");
    expect(back.textContent).toBe(es("host.profile.title"));
    expect(back.getAttribute("aria-label")).toBe(es("host.profile.back"));
    expect(back.compareDocumentPosition(screen.getByRole("heading", { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(back);
    expect(routerCalls).toEqual([{ method: "push", target: "/portal/cuenta" }]);
    expect(screen.getByTestId("tab-account").getAttribute("aria-current")).toBe("page");
  });

  it("the account texts speak to a provider: what deleting removes is its business, not celebrations and guests", async () => {
    renderApp(<ProviderAccountDeleteScreen />, fakeClient(handlers).client, PROVIDER);
    expect(await screen.findByText(es("portal.account.deleteIntro"))).toBeTruthy();
    expect(screen.queryByText(es("host.profile.deleteAccount.intro"))).toBeNull();
    resetRouter();
  });

  it("the details screen does not tell a provider that providers see it", async () => {
    renderApp(<ProviderAccountDetailsScreen />, fakeClient(handlers).client, PROVIDER);
    expect(await screen.findByText(es("portal.account.detailsIntro"))).toBeTruthy();
    expect(screen.queryByText(es("host.profile.details.intro"))).toBeNull();
  });

  it("trusted devices: the empty state says how a device gets there", async () => {
    renderApp(<ProviderAccountDevicesScreen />, fakeClient(handlers).client, PROVIDER);
    expect(await screen.findByTestId("devices-empty")).toBeTruthy();
  });

  it("the Profile reads in English too, with the provider's own group", async () => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, PROVIDER, "en-US");
    await screen.findByTestId("profile-name");
    expect(groupTitles()).toContain(en("portal.account.business"));
    expect(within(screen.getByRole("navigation")).getAllByRole("link").map((link) => link.textContent)).toEqual(["Overview", "Offers", "Schedule", "Clients", "Profile"]);
  });
});

describe("organizer (PLANNER + PROVIDER): the provider's Profile plus its clients' events", () => {
  const ORGANIZER: SessionClaims = { userId: "u-org", roles: ["PLANNER", "PROVIDER"], organizationIds: ["o-1"] };

  it("the bar is the provider's (five slots); «Eventos de mis clientes» is in the sidebar and, on a phone, in the Profile", () => {
    const nav = portalNav(es, { organizer: true });
    expect(accountBar(nav, "home")?.tabs.map((item) => item.label)).toEqual(["Resumen", "Ofertas", "Agenda", "Clientes"]);
    expect(accountBar(nav, "home")?.account.label).toBe("Perfil");
    expect(nav.map((item) => item.label)).toEqual(["Resumen", "Ofertas", "Agenda", "Clientes", "Mi ficha", "Eventos de mis clientes", "Perfil"]);
  });

  it("the Profile adds «Organizador de eventos» after «Mi ficha de proveedor», with its clients' events and its teams", async () => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, ORGANIZER);
    await screen.findByTestId("profile-name");
    expect(groupTitles()).toEqual([es("host.profile.sections.account"), es("host.profile.sections.preferences"), es("portal.account.business"), es("portal.account.organizer"), es("host.profile.sections.help")]);
    const group = within(screen.getByTestId("profile-organizer"));
    expect(group.getByTestId("row-client-events").textContent).toContain(es("portal.dest.clientEvents"));
    // The host's own groups still do not leak in.
    expect(screen.queryByTestId("profile-celebrations")).toBeNull();
    expect(screen.queryByTestId("profile-inbox")).toBeNull();
    expect(within(screen.getByRole("navigation")).getAllByRole("link").map((link) => link.textContent)).toEqual(["Resumen", "Ofertas", "Agenda", "Clientes", "Perfil"]);
  });

  it.each([["row-client-events", "/celebraciones"], ["row-organizations", "/organizaciones"], ["row-invitations", "/invitaciones"]])("%s opens %s (host screens an organizer keeps through PLANNER)", async (row, href) => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, ORGANIZER);
    await screen.findByTestId("profile-name");
    fireEvent.click(screen.getByTestId(row));
    expect(routerCalls).toEqual([{ method: "push", target: href }]);
    expect(decideRoute(ORGANIZER.roles, "host").type).toBe("allow");
  });

  it("an organizer is told its celebrations go too when it deletes the account", async () => {
    renderApp(<ProviderAccountDeleteScreen />, fakeClient(handlers).client, ORGANIZER);
    expect(await screen.findByText(es("portal.account.deleteIntroOrganizer"))).toBeTruthy();
  });

  it("a provider without PLANNER never gets the organizer group (and the host guard would refuse it anyway)", async () => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, PROVIDER);
    await screen.findByTestId("profile-name");
    expect(screen.queryByTestId("profile-organizer")).toBeNull();
    expect(decideRoute(PROVIDER.roles, "host").type).toBe("forbidden");
  });

  it("reads in English", async () => {
    renderApp(<ProviderProfileScreen />, fakeClient(handlers).client, ORGANIZER, "en-US");
    await screen.findByTestId("profile-name");
    expect(groupTitles()).toContain(en("portal.account.organizer"));
    expect(screen.getByTestId("row-client-events").textContent).toContain(en("portal.dest.clientEvents"));
  });
});

describe("administrator: the phone bar and the Profile", () => {
  const adminMe: Me = { ...ME, id: "u-admin", email: "root@example.test", roles: ["ADMIN"] };
  const adminHandlers = { ...handlers, "GET /identity/users/me": () => adminMe };

  it("the bar is Revisión, Catálogo, Personas, Operación and Perfil; the account screens light Perfil", () => {
    const nav = adminNav(es);
    expect(accountBar(nav, "users")?.tabs.map((item) => item.label)).toEqual(["Revisión", "Catálogo", "Personas", "Operación"]);
    expect(accountBar(nav, "users")?.account).toMatchObject({ label: "Perfil", href: "/admin/cuenta" });
    for (const key of ["account", "accountDetails", "accountPassword", "accountDevices", "accountDelete"] as const) {
      expect(adminActiveRoute(key)).toBe("account");
      expect(accountBar(nav, adminActiveRoute(key))?.accountActive).toBe(true);
      expect(existsSync(routeFile("admin", ADMIN_ROUTES[key])), ADMIN_ROUTES[key]).toBe(true);
    }
    expect(accountBar(nav, "operations")?.accountActive).toBe(false);
  });

  it("the Profile is the shared one plus «Administración»; nothing of the host or the provider", async () => {
    renderApp(<AdminProfileScreen onNavigate={() => undefined} />, fakeClient(adminHandlers).client, ADMIN);
    expect((await screen.findByTestId("profile-email")).textContent).toBe("root@example.test");
    expect(groupTitles()).toEqual([es("host.profile.sections.account"), es("host.profile.sections.preferences"), es("admin.account.group"), es("host.profile.sections.help")]);
    for (const id of ["profile-celebrations", "profile-inbox", "profile-business", "profile-organizer"]) expect(screen.queryByTestId(id)).toBeNull();
    expect(within(screen.getByRole("navigation")).getAllByRole("link").map((link) => link.textContent)).toEqual(["Revisión", "Catálogo", "Personas", "Operación", "Perfil"]);
    expect(screen.getByTestId("tab-account").getAttribute("aria-current")).toBe("page");
  });

  it.each([
    ["row-details", "/admin/cuenta/datos"], ["row-password", "/admin/cuenta/contrasena"], ["row-devices", "/admin/cuenta/dispositivos"], ["row-delete-account", "/admin/cuenta/eliminar-cuenta"],
    ["row-operations", "/admin/operacion"], ["row-terms", "/terminos"], ["row-privacy", "/privacidad"]
  ])("%s opens %s", async (row, href) => {
    const go: string[] = [];
    renderApp(<AdminProfileScreen onNavigate={(target) => go.push(target)} />, fakeClient(adminHandlers).client, ADMIN);
    await screen.findByTestId("profile-name");
    fireEvent.click(screen.getByTestId(row));
    expect(go).toEqual([href]);
  });

  it("a non-administrator who reaches the screen gets the refusal and no account request", () => {
    const { client, calls } = fakeClient(adminHandlers);
    renderApp(<AdminProfileScreen onNavigate={() => undefined} />, client, PROVIDER);
    expect(screen.getByText(es("admin.denied"))).toBeTruthy();
    expect(screen.queryByTestId("profile-account")).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("deleting the last administrator says why it cannot (409), inside the back office frame", async () => {
    const { client, calls } = fakeClient({ ...adminHandlers, "DELETE /identity/users/me": () => new HttpFailure(409) });
    renderApp(<AdminAccountDeleteScreen onNavigate={() => undefined} />, client, ADMIN);
    expect(await screen.findByTestId("profile-back")).toBeTruthy();
    expect(screen.getByTestId("tab-account").getAttribute("aria-current")).toBe("page");
    fireEvent.change(screen.getByTestId("delete-password"), { target: { value: "una-clave" } });
    fireEvent.click(screen.getByTestId("delete-account"));
    fireEvent.click(await screen.findByTestId("delete-account-confirm"));
    expect(await screen.findByText(es("host.profile.deleteAccount.lastAdmin"))).toBeTruthy();
    expect(screen.getByText(es("admin.account.deleteIntro"))).toBeTruthy();
    expect(calls.filter((call) => call.method === "DELETE")).toHaveLength(1);
  });

  it("reads in English", async () => {
    renderApp(<AdminProfileScreen onNavigate={() => undefined} />, fakeClient(adminHandlers).client, ADMIN, "en-US");
    await screen.findByTestId("profile-name");
    expect(groupTitles()).toContain(en("admin.account.group"));
    expect(within(screen.getByRole("navigation")).getAllByRole("link").map((link) => link.textContent)).toEqual(["Review", "Catalog", "People", "Operations", "Profile"]);
  });
});

describe("route guards do not move", () => {
  it.each([
    [["PROVIDER"], "provider", "allow"], [["PROVIDER"], "admin", "forbidden"], [["PROVIDER"], "host", "forbidden"],
    [["HOST"], "provider", "forbidden"], [["HOST"], "admin", "forbidden"],
    [["PLANNER", "PROVIDER"], "provider", "allow"], [["PLANNER", "PROVIDER"], "host", "allow"], [["PLANNER", "PROVIDER"], "admin", "forbidden"],
    [["ADMIN"], "admin", "allow"], [["ADMIN"], "provider", "forbidden"]
  ] as const)("%j in (%s): %s", (roles, group, decision) => {
    expect(decideRoute(roles, group).type).toBe(decision);
  });
});
