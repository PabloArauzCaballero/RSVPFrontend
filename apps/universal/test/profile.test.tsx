import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { Linking } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore, sessionFromTokens } from "@rsvp/auth";
import { createTranslator } from "@rsvp/i18n";
import type { Me } from "@rsvp/query-hooks";
import { HOST_ROUTES } from "../src/host/routes";
import { ProfileScreen, displayName } from "../src/host/profile/profile-screen";
import { ProfileDeleteScreen, ProfileDetailsScreen, ProfileDevicesScreen, ProfilePasswordScreen, profilePatch } from "../src/host/profile/account-screens";
import { SettingsScreen } from "../src/host/settings-screen";
import { AppProviders } from "../src/platform/providers";
import { useAuth } from "../src/auth/auth-context";
import { HttpFailure, baseHandlers, fakeClient, renderApp, type Handler } from "./support";
import { resetSecureStore, secureStoreSnapshot, setItemAsync } from "./stubs/expo-secure-store";

/** M3 · Profile replaces «Más»: identity on top, the settings grouped, every option still works and every old route is still linked. */

const es = createTranslator("es-BO");
const ME: Me = {
  id: "u-host", email: "ana@example.test", roles: ["HOST"], emailVerified: true,
  profile: { givenName: "Ana", familyName: "Rojas", phone: "+59171234567", country: "BO", city: "La Paz", locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false },
  createdAt: "2026-10-01T12:00:00Z", updatedAt: "2026-11-01T12:00:00Z"
};
const meHandler = (me: Me = ME): Record<string, Handler> => ({ "GET /identity/users/me": () => me });
const click = (testId: string): void => { fireEvent.click(screen.getByTestId(testId)); };
const patchBodies = (calls: readonly { method: string; body?: unknown }[]): unknown[] => calls.filter((call) => call.method === "PATCH").map((call) => call.body);

// The language and theme choices are remembered on the device: each test starts from a clean one.
afterEach(() => { vi.restoreAllMocks(); try { globalThis.localStorage?.clear(); } catch { /* jsdom always has it */ } });

describe("Profile screen", () => {
  it("shows who you are: the name, the e-mail and that it is verified", async () => {
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(meHandler()).client);
    expect((await screen.findByTestId("profile-name")).textContent).toBe("Ana Rojas");
    expect(screen.getByTestId("profile-email").textContent).toBe("ana@example.test");
    expect(screen.getByTestId("profile-verified").textContent).toContain(es("host.profile.verified"));
    expect(screen.queryByTestId("profile-verify")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(es("host.profile.title"));
  });

  it("an unverified e-mail says so and offers to verify it, which opens the code sheet", async () => {
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(meHandler({ ...ME, emailVerified: false, profile: { ...ME.profile, givenName: null, familyName: null } })).client);
    expect((await screen.findByTestId("profile-unverified")).textContent).toContain(es("host.profile.unverified"));
    // No name yet: the part of the e-mail before the @ stands in.
    expect(screen.getByTestId("profile-name").textContent).toBe("ana");
    click("profile-verify");
    expect(await screen.findByTestId("email-verification-dialog")).toBeTruthy();
  });

  it("groups the settings in Cuenta, Preferencias, Celebraciones and Ayuda y legal, with sign-out apart at the end", async () => {
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(meHandler()).client);
    await screen.findByTestId("profile-name");
    const titles = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(titles).toEqual([es("host.profile.sections.account"), es("host.profile.sections.preferences"), es("host.profile.sections.celebrations"), es("host.profile.sections.help")]);
    const exit = screen.getByTestId("profile-exit");
    expect(within(exit).getByTestId("profile-sign-out").textContent).toBe(es("host.profile.signOut"));
    // Sign-out stands alone in the last group; deleting the account is the last row of «Cuenta».
    expect(within(exit).getAllByRole("listitem")).toHaveLength(1);
    expect(within(screen.getByTestId("profile-account")).getByTestId("row-delete-account")).toBeTruthy();
    // Sign-out comes after every other group.
    expect(screen.getByTestId("profile-help").compareDocumentPosition(exit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ["row-details", "/perfil/datos?c=c-1"], ["row-password", "/perfil/contrasena?c=c-1"], ["row-devices", "/perfil/dispositivos?c=c-1"],
    ["row-organizations", HOST_ROUTES.organizations], ["row-invitations", HOST_ROUTES.invitations],
    ["row-channels", "/preferencias?c=c-1"], ["row-inbox", "/notificaciones?c=c-1"], ["row-push", "/permisos-push?c=c-1"],
    ["row-celebrations", "/celebraciones?lista=1"], ["row-settings", "/configuracion?c=c-1"], ["row-modes", "/modos?c=c-1"], ["row-publish", "/publicar?c=c-1"],
    ["row-terms", "/terminos"], ["row-privacy", "/privacidad"], ["row-delete-account", "/perfil/eliminar-cuenta?c=c-1"]
  ])("%s opens %s (the old routes stay, the row links to them)", async (row, href) => {
    const go = vi.fn();
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={go} />, fakeClient(meHandler()).client);
    await screen.findByTestId("profile-name");
    const target = screen.getByTestId(row);
    expect(target.getAttribute("role")).toBe("link");
    fireEvent.click(target);
    expect(go).toHaveBeenCalledWith(href);
  });

  it("the notice inbox is its own row on top (not a preference) and says how many are unread", async () => {
    const go = vi.fn();
    const items = [{ id: "n-1", readAt: null }, { id: "n-2", readAt: null }, { id: "n-3", readAt: "2026-11-29T10:00:00Z" }];
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={go} />, fakeClient({ ...meHandler(), "GET /notifications/celebrations/c-1/notifications": () => ({ items }) }).client);
    const row = await screen.findByText(es("host.profile.rows.unread", { count: 2 }));
    expect(within(screen.getByTestId("profile-inbox")).getByTestId("row-inbox").contains(row)).toBe(true);
    expect(within(screen.getByTestId("profile-preferences")).queryByTestId("row-inbox")).toBeNull();
    expect(screen.getByTestId("profile-inbox").compareDocumentPosition(screen.getByTestId("profile-account")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByTestId("row-inbox"));
    expect(go).toHaveBeenCalledWith("/notificaciones?c=c-1");
  });

  it("«Verificar correo» sits inside the identity card", async () => {
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(meHandler({ ...ME, emailVerified: false })).client);
    await screen.findByTestId("profile-unverified");
    expect(screen.getByTestId("profile-identity").contains(screen.getByTestId("profile-verify"))).toBe(true);
  });

  it("«Escríbenos» opens an e-mail to the contact address", async () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(meHandler()).client);
    await screen.findByTestId("profile-name");
    click("row-contact");
    expect(open).toHaveBeenCalledWith("mailto:contacto@doneapp.events");
  });

  it("appearance (light / dark / system) and the app language live here and work", async () => {
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(meHandler()).client);
    await screen.findByTestId("profile-name");
    const theme = within(screen.getByTestId("profile-theme"));
    act(() => { fireEvent.click(theme.getByTestId("theme-dark")); });
    expect(screen.getByTestId("theme-dark").getAttribute("aria-checked")).toBe("true");
    act(() => { fireEvent.click(screen.getByTestId("theme-system")); });
    expect(screen.getByTestId("theme-system").getAttribute("aria-checked")).toBe("true");
    act(() => { fireEvent.click(within(screen.getByTestId("profile-language")).getByTestId("language-en-US")); });
    expect(await screen.findByRole("heading", { level: 1, name: "Profile" })).toBeTruthy();
    expect(screen.getByTestId("language-en-US").getAttribute("aria-checked")).toBe("true");
    act(() => { fireEvent.click(screen.getByTestId("language-es-BO")); });
    expect(await screen.findByRole("heading", { level: 1, name: es("host.profile.title") })).toBeTruthy();
  });

  it("sign-out asks for confirmation first", async () => {
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(meHandler()).client);
    await screen.findByTestId("profile-name");
    click("profile-sign-out");
    expect(await screen.findByTestId("confirm-sign-out")).toBeTruthy();
    expect(screen.getByTestId("cancel-sign-out")).toBeTruthy();
  });

  it("without a celebration in the address and several of them, the celebration rows wait for one; the account rows still work", async () => {
    const handlers = { ...meHandler(), "GET /celebrations": () => ({ items: [{ id: "c-1" }, { id: "c-2" }] }) };
    renderApp(<ProfileScreen onNavigate={vi.fn()} />, fakeClient(handlers).client);
    await screen.findByTestId("profile-name");
    expect(screen.getByTestId("row-no-celebration").textContent).toBe(es("host.profile.rows.noCelebration"));
    expect(screen.queryByTestId("row-settings")).toBeNull();
    expect(screen.queryByTestId("row-channels")).toBeNull();
    expect(screen.getByTestId("row-details")).toBeTruthy();
  });

  it("without a celebration in the address and exactly one, its rows are there (as on every host screen)", async () => {
    const go = vi.fn();
    const handlers = { ...meHandler(), "GET /celebrations": () => ({ items: [{ id: "only" }] }) };
    renderApp(<ProfileScreen onNavigate={go} />, fakeClient(handlers).client);
    fireEvent.click(await screen.findByTestId("row-settings"));
    expect(go).toHaveBeenCalledWith("/configuracion?c=only");
  });

  it("when the account cannot be read, it says so and the settings are still usable", async () => {
    renderApp(<ProfileScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient({ "GET /identity/users/me": () => new HttpFailure(503) }).client);
    expect(await screen.findByText(es("host.profile.loadError"))).toBeTruthy();
    expect(screen.getByTestId("theme-dark")).toBeTruthy();
    expect(screen.getByTestId("profile-sign-out")).toBeTruthy();
  });

  it("displayName falls back to the e-mail", () => {
    expect(displayName(undefined)).toBeNull();
    expect(displayName({ email: "x@y.z", profile: { ...ME.profile, givenName: " ", familyName: null } })).toBe("x");
    expect(displayName({ email: "x@y.z", profile: { ...ME.profile, givenName: "Ana", familyName: null } })).toBe("Ana");
  });
});

describe("the theme is no longer a setting of one celebration", () => {
  it("Configuración (celebration settings) does not draw the app theme any more", async () => {
    renderApp(<SettingsScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(baseHandlers()).client);
    expect(await screen.findByTestId("save-settings")).toBeTruthy();
    expect(screen.queryByTestId("theme-dark")).toBeNull();
  });
});

describe("Datos personales", () => {
  it("profilePatch sends only what changed, null for a cleared field", () => {
    expect(profilePatch(ME, { givenName: "Ana", familyName: "Rojas", phone: "+591 71234567", city: "La Paz" })).toEqual({});
    expect(profilePatch(ME, { givenName: " Ana María ", familyName: "Rojas", phone: "", city: "La Paz" })).toEqual({ givenName: "Ana María", phone: null });
  });

  it("saves the changed fields with PATCH /users/me and confirms", async () => {
    const made = fakeClient({ ...meHandler(), "PATCH /identity/users/me": (call) => ({ ...ME, updatedAt: "2026-11-30T00:00:00Z", profile: { ...ME.profile, ...(call.body as object) } }) });
    renderApp(<ProfileDetailsScreen celebrationId="c-1" onNavigate={vi.fn()} />, made.client);
    expect((await screen.findByTestId("details-email")).textContent).toBe("ana@example.test");
    // E10 · the city is chosen from the list (the sheet's search finds it), not typed.
    click("details-city");
    fireEvent.change(await screen.findByTestId("details-city-search"), { target: { value: "santa cruz" } });
    click("details-city-option-Santa Cruz de la Sierra");
    click("details-save");
    expect(await screen.findByText(es("host.profile.details.saved"))).toBeTruthy();
    expect(made.calls.filter((call) => call.method === "PATCH").map((call) => call.body)).toEqual([{ city: "Santa Cruz de la Sierra" }]);
  });

  it("V1: the saved phone is shown as country and number; V2: an incomplete one is flagged on leaving the field, never while typing, and nothing is sent", async () => {
    const made = fakeClient({ ...meHandler(), "PATCH /identity/users/me": (call) => ({ ...ME, profile: { ...ME.profile, ...(call.body as object) } }) });
    renderApp(<ProfileDetailsScreen onNavigate={vi.fn()} />, made.client);
    await screen.findByTestId("details-email");
    expect(screen.getByTestId("details-phone-country").getAttribute("aria-label")).toBe(`${es("phoneField.country")}: Bolivia (+591)`);
    expect((screen.getByTestId("details-phone") as HTMLInputElement).value).toBe("71234567");
    click("details-save");
    expect(await screen.findByText(es("host.profile.details.unchanged"))).toBeTruthy();
    fireEvent.change(screen.getByTestId("details-phone"), { target: { value: "7123456" } });
    expect(screen.queryByText(es("host.profile.details.invalidPhone"))).toBeNull();
    fireEvent.blur(screen.getByTestId("details-phone"));
    expect(await screen.findByText(es("host.profile.details.invalidPhone"))).toBeTruthy();
    click("details-save");
    expect(made.calls.some((call) => call.method === "PATCH")).toBe(false);
    fireEvent.change(screen.getByTestId("details-phone"), { target: { value: "77377232" } });
    expect(screen.queryByText(es("host.profile.details.invalidPhone"))).toBeNull();
    click("details-save");
    expect(await screen.findByText(es("host.profile.details.saved"))).toBeTruthy();
    expect(patchBodies(made.calls)).toEqual([{ phone: "+59177377232" }]);
  });

  it("V1: an older phone saved without the code is shown as Bolivian and is not rewritten by opening and saving", async () => {
    const legacy: Me = { ...ME, profile: { ...ME.profile, phone: "71234567" } };
    const made = fakeClient({ "GET /identity/users/me": () => legacy, "PATCH /identity/users/me": () => legacy });
    renderApp(<ProfileDetailsScreen onNavigate={vi.fn()} />, made.client);
    await screen.findByTestId("details-email");
    expect((screen.getByTestId("details-phone") as HTMLInputElement).value).toBe("71234567");
    click("details-save");
    expect(await screen.findByText(es("host.profile.details.unchanged"))).toBeTruthy();
    expect(profilePatch(legacy, { givenName: "Ana", familyName: "Rojas", phone: "+59171234567", city: "La Paz", country: "BO" })).toEqual({});
  });

  it("the back button returns to the profile with the celebration", async () => {
    const go = vi.fn();
    renderApp(<ProfileDetailsScreen celebrationId="c-1" onNavigate={go} />, fakeClient(meHandler()).client);
    // The frame's standard way back above the title (arrow + «Perfil»), named in full for screen readers.
    expect(screen.getByTestId("profile-back").getAttribute("aria-label")).toBe(es("host.profile.back"));
    expect(screen.getByTestId("profile-back").textContent).toBe(es("host.profile.title"));
    // It is the frame's control (above the h1), not one of its own in the header's action slot.
    expect(screen.getByTestId("profile-back").compareDocumentPosition(screen.getByRole("heading", { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    click("profile-back");
    expect(go).toHaveBeenCalledWith("/perfil?c=c-1");
  });
});

/** A session in memory with a readable access token, behind the real AuthProvider. */
function token(sub: string, stamp: string): string {
  const encode = (value: object): string => btoa(JSON.stringify(value)).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
  return `${encode({ alg: "none" })}.${encode({ sub, roles: ["HOST"], stamp, exp: 4_102_444_800 })}.sig`;
}
function withSession(handlers: Record<string, Handler>, ui: (probe: ReactProbe) => JSX.Element): { readonly calls: ReturnType<typeof fakeClient>["calls"]; readonly manager: SessionManager } {
  const made = fakeClient(handlers);
  const manager = new SessionManager(createMemorySessionStore(sessionFromTokens({ accessToken: token("u-host", "old"), refreshToken: "r-old", expiresIn: 900 })), new IdentityClient(made.client));
  render(<AppProviders runtime={{ manager, client: made.client, identityClient: made.client }} locale="es-BO" queryClient={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{ui(Probe)}</AppProviders>);
  return { calls: made.calls, manager };
}
type ReactProbe = typeof Probe;
function Probe(): JSX.Element { const auth = useAuth(); return <span data-testid="auth-status">{auth.state.status}</span>; }

describe("Contraseña", () => {
  it("negative: the new password must be long enough and typed twice the same", async () => {
    const { calls } = withSession({}, () => <ProfilePasswordScreen onNavigate={vi.fn()} />);
    fireEvent.change(await screen.findByTestId("password-current"), { target: { value: "actual-secreta" } });
    fireEvent.change(screen.getByTestId("password-new"), { target: { value: "corta" } });
    click("password-save");
    expect(await screen.findByText(es("auth.validation.passwordShort"))).toBeTruthy();
    fireEvent.change(screen.getByTestId("password-new"), { target: { value: "una frase bastante larga" } });
    fireEvent.change(screen.getByTestId("password-new-confirm"), { target: { value: "otra frase bastante larga" } });
    click("password-save");
    expect(await screen.findByText(es("auth.validation.passwordMismatch"))).toBeTruthy();
    expect(calls.some((call) => call.path === "/identity/auth/password")).toBe(false);
  });

  it("after the change this phone forgets its trusted-device token (Identity revoked every device)", async () => {
    await setItemAsync("rsvp.device-tokens", JSON.stringify({ [ME.email]: "dev-token-old" }));
    const fresh = token("u-host", "new");
    const { calls } = withSession({ ...meHandler(), "POST /identity/auth/password": () => ({ accessToken: fresh, refreshToken: "r-new", expiresIn: 900 }) }, () => <ProfilePasswordScreen onNavigate={vi.fn()} />);
    await waitFor(() => expect(calls.some((call) => call.path === "/identity/users/me")).toBe(true));
    await act(async () => { await Promise.resolve(); });
    fireEvent.change(screen.getByTestId("password-current"), { target: { value: "actual-secreta" } });
    fireEvent.change(screen.getByTestId("password-new"), { target: { value: "una frase bastante larga" } });
    fireEvent.change(screen.getByTestId("password-new-confirm"), { target: { value: "una frase bastante larga" } });
    click("password-save");
    expect(await screen.findByText(es("host.profile.password.saved"))).toBeTruthy();
    await waitFor(() => expect(secureStoreSnapshot().get("rsvp.device-tokens")).toBe("{}"));
    resetSecureStore();
  });

  it("negative: a wrong current password (422 on currentPassword) is said on that field", async () => {
    withSession({ "POST /identity/auth/password": () => new HttpFailure(422, { errors: [{ field: "currentPassword", message: "invalid" }] }) }, () => <ProfilePasswordScreen onNavigate={vi.fn()} />);
    fireEvent.change(await screen.findByTestId("password-current"), { target: { value: "equivocada" } });
    fireEvent.change(screen.getByTestId("password-new"), { target: { value: "una frase bastante larga" } });
    fireEvent.change(screen.getByTestId("password-new-confirm"), { target: { value: "una frase bastante larga" } });
    click("password-save");
    expect(await screen.findByText(es("host.profile.password.wrongCurrent"))).toBeTruthy();
  });

  it("a 422 on the new password shows the rule the server names on that field, not a generic failure", async () => {
    withSession({ "POST /identity/auth/password": () => new HttpFailure(422, { errors: [{ field: "newPassword", message: "newPassword must have between 30 and 128 characters" }] }) }, (P) => <><P /><ProfilePasswordScreen onNavigate={vi.fn()} /></>);
    fireEvent.change(await screen.findByTestId("password-current"), { target: { value: "actual-secreta" } });
    fireEvent.change(screen.getByTestId("password-new"), { target: { value: "una frase bastante larga" } });
    fireEvent.change(screen.getByTestId("password-new-confirm"), { target: { value: "una frase bastante larga" } });
    click("password-save");
    expect(await screen.findByText(es("auth.validation.passwordShort"))).toBeTruthy();
  });

  it("changes it with the session's token and keeps the new session Identity answers", async () => {
    const fresh = token("u-host", "new");
    const { calls, manager } = withSession({ "POST /identity/auth/password": () => ({ accessToken: fresh, refreshToken: "r-new", expiresIn: 900 }) }, (P) => <><P /><ProfilePasswordScreen onNavigate={vi.fn()} /></>);
    fireEvent.change(await screen.findByTestId("password-current"), { target: { value: "actual-secreta" } });
    fireEvent.change(screen.getByTestId("password-new"), { target: { value: "una frase bastante larga" } });
    fireEvent.change(screen.getByTestId("password-new-confirm"), { target: { value: "una frase bastante larga" } });
    click("password-save");
    expect(await screen.findByText(es("host.profile.password.saved"))).toBeTruthy();
    const call = calls.find((item) => item.path === "/identity/auth/password");
    expect(call?.body).toEqual({ currentPassword: "actual-secreta", newPassword: "una frase bastante larga" });
    expect(call?.headers.get("authorization")).toBe(`Bearer ${token("u-host", "old")}`);
    expect(manager.getState().session?.accessToken).toBe(fresh);
    expect(screen.getByTestId("auth-status").textContent).toBe("authenticated");
    // The fields are emptied: a password never stays on screen.
    expect((screen.getByTestId("password-new") as HTMLInputElement).value).toBe("");
  });
});

describe("Dispositivos de confianza", () => {
  const devices = [
    { id: "d-1", label: "iPhone de Ana", createdAt: "2026-11-01T12:00:00Z", lastUsedAt: "2026-11-29T12:00:00Z", expiresAt: "2027-01-28T12:00:00Z", current: true },
    { id: "d-2", label: null, createdAt: "2026-10-01T12:00:00Z", lastUsedAt: "2026-10-02T12:00:00Z", expiresAt: "2026-12-01T12:00:00Z", current: false }
  ];

  it("lists them, marks this one, and removes one with DELETE /auth/devices/{id}", async () => {
    const made = fakeClient({ "GET /identity/auth/devices": () => ({ items: devices }), "DELETE /identity/auth/devices/d-2": () => undefined });
    renderApp(<ProfileDevicesScreen onNavigate={vi.fn()} />, made.client);
    expect(within(await screen.findByTestId("trusted-d-1")).getByText(es("host.profile.devices.current"))).toBeTruthy();
    expect(within(screen.getByTestId("trusted-d-2")).getByText(es("host.profile.devices.unnamed"))).toBeTruthy();
    expect(screen.getByTestId("trusted-remove-d-2").getAttribute("aria-label")).toBe(es("host.profile.devices.removeLabel", { name: es("host.profile.devices.unnamed") }));
    // E7: «Este dispositivo» comes first, and removing asks before anything is sent.
    expect(within(screen.getByRole("list")).getAllByRole("listitem").map((row) => row.getAttribute("data-testid"))).toEqual(["trusted-d-1", "trusted-d-2"]);
    click("trusted-remove-d-2");
    expect(await screen.findByText(es("host.profile.devices.confirmTitle", { name: es("host.profile.devices.unnamed") }))).toBeTruthy();
    expect(made.calls.some((call) => call.method === "DELETE")).toBe(false);
    click("device-confirm-remove");
    expect(await screen.findByText(es("host.profile.devices.removed"))).toBeTruthy();
    expect(made.calls.some((call) => call.method === "DELETE" && call.path === "/identity/auth/devices/d-2")).toBe(true);
  });

  it("removing this device warns that the next sign-in here asks for the code; cancelling sends nothing", async () => {
    const made = fakeClient({ "GET /identity/auth/devices": () => ({ items: devices }) });
    renderApp(<ProfileDevicesScreen onNavigate={vi.fn()} />, made.client);
    await screen.findByTestId("trusted-d-1");
    click("trusted-remove-d-1");
    expect(await screen.findByText(es("host.profile.devices.confirmCurrentBody"))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: es("host.common.cancel") }));
    await waitFor(() => expect(screen.queryByText(es("host.profile.devices.confirmCurrentBody"))).toBeNull());
    expect(made.calls.some((call) => call.method === "DELETE")).toBe(false);
  });

  it("the app sends its own device token so the list can mark this phone (E7); it never goes in the URL", async () => {
    await setItemAsync("rsvp.device-tokens", JSON.stringify({ "ana@correo.bo": "dev-token-ana" }));
    const made = fakeClient({ "GET /identity/users/me": () => ({ id: "u-host", email: "ana@correo.bo", roles: ["HOST"], emailVerified: true, profile: {}, createdAt: "2026-11-01T12:00:00Z", updatedAt: "2026-11-01T12:00:00Z" }), "GET /identity/auth/devices": () => ({ items: devices }) });
    renderApp(<ProfileDevicesScreen onNavigate={vi.fn()} />, made.client);
    await screen.findByTestId("trusted-d-1");
    const list = made.calls.filter((call) => call.path === "/identity/auth/devices");
    expect(list).toHaveLength(1);
    expect(list[0]?.headers.get("x-device-token")).toBe("dev-token-ana");
    expect(list[0]?.path).not.toContain("dev-token");
    resetSecureStore();
  });

  it("when this device is not among them, says the next sign-in here will ask for the code", async () => {
    renderApp(<ProfileDevicesScreen onNavigate={vi.fn()} />, fakeClient({ "GET /identity/auth/devices": () => ({ items: devices.map((device) => ({ ...device, current: false })) }) }).client);
    expect(await screen.findByText(es("host.profile.devices.thisNotRemembered"))).toBeTruthy();
  });

  it("removing all asks first, then calls DELETE /auth/devices", async () => {
    const made = fakeClient({ "GET /identity/auth/devices": () => ({ items: devices }), "DELETE /identity/auth/devices": () => undefined });
    renderApp(<ProfileDevicesScreen onNavigate={vi.fn()} />, made.client);
    await screen.findByTestId("devices-remove-all");
    click("devices-remove-all");
    expect(made.calls.some((call) => call.method === "DELETE")).toBe(false);
    click("devices-confirm-all");
    expect(await screen.findByText(es("host.profile.devices.removedAll"))).toBeTruthy();
    expect(made.calls.some((call) => call.method === "DELETE" && call.path === "/identity/auth/devices")).toBe(true);
  });

  it("with none, says how to add one", async () => {
    renderApp(<ProfileDevicesScreen onNavigate={vi.fn()} />, fakeClient({ "GET /identity/auth/devices": () => ({ items: [] }) }).client);
    const empty = await screen.findByTestId("devices-empty");
    expect(within(empty).getByRole("heading", { name: es("host.profile.devices.emptyTitle") })).toBeTruthy();
    expect(within(empty).getByText(es("host.profile.devices.emptyBody"))).toBeTruthy();
  });
});

describe("Eliminar cuenta", () => {
  it("negative: asks for the password, and a wrong one (422) is said without deleting anything", async () => {
    const { calls } = withSession({ "DELETE /identity/users/me": () => new HttpFailure(422) }, (P) => <><P /><ProfileDeleteScreen onNavigate={vi.fn()} /></>);
    click("delete-account");
    expect(await screen.findByText(es("auth.validation.required"))).toBeTruthy();
    fireEvent.change(screen.getByTestId("delete-password"), { target: { value: "equivocada" } });
    click("delete-account");
    click("delete-account-confirm");
    expect(await screen.findByText(es("host.profile.deleteAccount.wrongPassword"))).toBeTruthy();
    expect(screen.getByTestId("auth-status").textContent).toBe("authenticated");
    expect(calls.filter((call) => call.method === "DELETE")).toHaveLength(1);
  });

  it("deletes with the password after the confirmation and ends the session here", async () => {
    const { calls } = withSession({ "DELETE /identity/users/me": () => undefined, "POST /identity/auth/logout": () => undefined }, (P) => <><P /><ProfileDeleteScreen onNavigate={vi.fn()} /></>);
    fireEvent.change(await screen.findByTestId("delete-password"), { target: { value: "mi-clave-de-siempre" } });
    click("delete-account");
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    click("delete-account-confirm");
    await waitFor(() => expect(screen.getByTestId("auth-status").textContent).toBe("anonymous"));
    expect(calls.find((call) => call.method === "DELETE")?.body).toEqual({ password: "mi-clave-de-siempre" });
  });
});
