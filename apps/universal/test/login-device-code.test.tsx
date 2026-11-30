import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore, type Role } from "@rsvp/auth";
import { LoginScreen } from "../src/auth/screens";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { clearLoginEmail } from "../src/auth/registration-draft";
import { failSecureStoreReads, resetSecureStore, secureStoreSnapshot } from "./stubs/expo-secure-store";
import { fakeClient, HttpFailure, type Handler } from "./support";

/** Sign-in from a new device (decision 13): the password is accepted, Identity e-mails a code and the screen asks for it. */
const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (roles: Role[]): string => `${b64({ alg: "RS256" })}.${b64({ sub: "user-1", roles, organizationIds: [], exp: Math.floor(Date.now() / 1000) + 900, email_verified: true })}.sig`;
const session = (extra: Record<string, unknown> = {}) => ({ accessToken: jwt(["HOST"]), refreshToken: "r".repeat(40), tokenType: "Bearer", expiresIn: 900, ...extra });
const NEW_DEVICE = (): HttpFailure => new HttpFailure(403, { code: "DEVICE_VERIFICATION_REQUIRED", title: "Verify this device" });
const EMAIL = "ana@example.com";
const PASSWORD = "correct-horse-battery";

function setup(handlers: Record<string, Handler>) {
  const { client, calls } = fakeClient(handlers);
  const manager = new SessionManager(createMemorySessionStore(), new IdentityClient(client));
  const runtime: AppRuntime = { manager, client, identityClient: client };
  render(<AppProviders runtime={runtime} locale="es-BO" queryClient={new QueryClient()}><LoginScreen onNavigate={navigate} /></AppProviders>);
  return { manager, calls };
}
const navigate = vi.fn();
const type = (label: string, value: string): void => { fireEvent.change(screen.getByLabelText(label), { target: { value } }); };
const press = (name: string): void => { fireEvent.click(screen.getByRole("button", { name })); };
async function toCodeStep(): Promise<void> {
  type("Correo", EMAIL); type("Contraseña", PASSWORD); press("Entrar");
  await screen.findByText("Confirma que eres tú");
}

beforeEach(() => { resetSecureStore(); clearLoginEmail(); navigate.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("login · code on a new device", () => {
  it("asks for the code (not a generic error), says where it went and keeps the password out of the screen", async () => {
    setup({ "POST /identity/auth/login": () => NEW_DEVICE() });
    await toCodeStep();
    expect(screen.getByText(`Entraste desde un dispositivo nuevo. Te enviamos un código de 6 dígitos a ${EMAIL}.`)).toBeTruthy();
    const input = screen.getByLabelText("Código de 6 dígitos") as HTMLInputElement;
    expect(input.getAttribute("autocomplete")).toBe("one-time-code");
    expect(input.getAttribute("inputmode")).toBe("numeric");
    expect(screen.queryByText(/no coinciden/)).toBeNull();
    expect(screen.queryByLabelText("Contraseña")).toBeNull();
    // "Recordar este dispositivo" is on by default
    expect(screen.getByRole("checkbox", { name: "Recordar este dispositivo" }).getAttribute("aria-checked")).toBe("true");
    // the six boxes are drawing only
    expect(screen.getByTestId("login-code-box-0").closest("[aria-hidden='true']")).toBeTruthy();
  });

  it("sends the code on its own when the sixth digit lands (typed or pasted with a space) with the credentials and rememberDevice", async () => {
    const { calls, manager } = setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code/verify": () => session({ deviceToken: "dev-token-1" }) });
    await toCodeStep();
    type("Código de 6 dígitos", "123 456");
    await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
    expect(calls.find((call) => call.path.endsWith("/device-code/verify"))?.body).toEqual({ email: EMAIL, password: PASSWORD, code: "123456", rememberDevice: true });
  });

  it("E7: the token Identity rotates at a trusted sign-in replaces the stored one, so the next sign-in is not taken for a stolen copy", async () => {
    // Before E7 the app kept presenting the first token: Identity saw a replay at the next sign-in, revoked the device and asked for the code again.
    const first = setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code/verify": () => session({ deviceToken: "dev-token-1" }) });
    await toCodeStep();
    type("Código de 6 dígitos", "123456");
    await waitFor(() => expect(first.manager.getState().status).toBe("authenticated"));
    cleanup();
    const second = setup({ "POST /identity/auth/login": () => session({ deviceToken: "dev-token-2" }) });
    type("Correo", EMAIL); type("Contraseña", PASSWORD); press("Entrar");
    await waitFor(() => expect(second.manager.getState().status).toBe("authenticated"));
    expect(second.calls.find((call) => call.path === "/identity/auth/login")?.body).toMatchObject({ deviceToken: "dev-token-1" });
    await waitFor(() => expect(secureStoreSnapshot().get("rsvp.device-tokens")).toBe(JSON.stringify({ [EMAIL]: "dev-token-2" })));
    cleanup();
    const third = setup({ "POST /identity/auth/login": () => session({ deviceToken: "dev-token-3" }) });
    type("Correo", EMAIL); type("Contraseña", PASSWORD); press("Entrar");
    await waitFor(() => expect(third.manager.getState().status).toBe("authenticated"));
    expect(third.calls.find((call) => call.path === "/identity/auth/login")?.body).toMatchObject({ deviceToken: "dev-token-2" });
  });

  it("native keeps the device token in the keychain and offers it on the next sign-in; unchecking the box sends rememberDevice false and keeps nothing", async () => {
    const { calls } = setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code/verify": () => session({ deviceToken: "dev-token-1" }) });
    await toCodeStep();
    type("Código de 6 dígitos", "123456");
    await waitFor(() => expect(secureStoreSnapshot().get("rsvp.device-tokens")).toBe(JSON.stringify({ [EMAIL]: "dev-token-1" })));
    expect(calls.find((call) => call.path.endsWith("/verify"))?.body).toMatchObject({ rememberDevice: true });
    cleanup();
    // next sign-in on this device: the token travels with the credentials
    const second = setup({ "POST /identity/auth/login": () => session() });
    type("Correo", EMAIL); type("Contraseña", PASSWORD); press("Entrar");
    await waitFor(() => expect(second.manager.getState().status).toBe("authenticated"));
    expect(second.calls.find((call) => call.path === "/identity/auth/login")?.body).toEqual({ email: EMAIL, password: PASSWORD, deviceToken: "dev-token-1" });
    cleanup(); resetSecureStore();
    const third = setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code/verify": () => session() });
    await toCodeStep();
    fireEvent.click(screen.getByRole("checkbox", { name: "Recordar este dispositivo" }));
    type("Código de 6 dígitos", "654321");
    await waitFor(() => expect(third.manager.getState().status).toBe("authenticated"));
    expect(third.calls.find((call) => call.path.endsWith("/verify"))?.body).toMatchObject({ rememberDevice: false });
    expect(secureStoreSnapshot().get("rsvp.device-tokens")).toBeUndefined();
  });

  it("a wrong code gets one neutral message whatever the reason, empties the boxes and does not reveal the account", async () => {
    setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code/verify": () => new HttpFailure(422, { errors: [{ field: "code", message: "expired" }] }) });
    await toCodeStep();
    type("Código de 6 dígitos", "111111");
    expect(await screen.findByText("El código es incorrecto o venció. Revísalo o pide uno nuevo.")).toBeTruthy();
    expect((screen.getByLabelText("Código de 6 dígitos") as HTMLInputElement).value).toBe("");
    expect(screen.queryByText(/expired|existe|cuenta no/i)).toBeNull();
  });

  it("after five wrong tries the code is spent: the field locks, says what to do and offers to change the password", async () => {
    setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code/verify": () => new HttpFailure(422) });
    await toCodeStep();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      type("Código de 6 dígitos", `11111${attempt}`);
      await waitFor(() => expect((screen.getByLabelText("Código de 6 dígitos") as HTMLInputElement).value).toBe(""));
    }
    expect(await screen.findByText("Probaste el código demasiadas veces. Pide uno nuevo para seguir.")).toBeTruthy();
    expect((screen.getByLabelText("Código de 6 dígitos") as HTMLInputElement).readOnly).toBe(true);
    expect(screen.getByRole("link", { name: "Si no fuiste tú, cambia tu contraseña" })).toBeTruthy();
  });

  it("a 429 shows the cooldown and blocks the field instead of a vague error", async () => {
    setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code/verify": () => new HttpFailure(429, { retryAfter: 30 }) });
    await toCodeStep();
    type("Código de 6 dígitos", "123456");
    expect(await screen.findByText(/Hubo muchos intentos/)).toBeTruthy();
  });

  it("resend waits 60 s with a visible countdown, then asks Identity for a new code and re-arms the attempts", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { calls } = setup({ "POST /identity/auth/login": () => NEW_DEVICE(), "POST /identity/auth/login/device-code": () => undefined });
    await toCodeStep();
    expect(screen.getByText("Pedir otro código en 60 s")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pedir otro código" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("link", { name: "Pedir otro código" }));
    expect(calls.some((call) => call.path.endsWith("/login/device-code"))).toBe(false);
    await act(async () => { vi.advanceTimersByTime(61_000); });
    await waitFor(() => expect(screen.getByRole("link", { name: "Pedir otro código" }).getAttribute("aria-disabled")).not.toBe("true"));
    expect(screen.getByText("Ya puedes pedir otro código.")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Pedir otro código" }));
    await screen.findByText("Te enviamos un código nuevo. El anterior ya no sirve.");
    expect(calls.find((call) => call.path.endsWith("/login/device-code"))?.body).toEqual({ email: EMAIL, password: PASSWORD });
    expect(screen.getByText("Pedir otro código en 60 s")).toBeTruthy();
  });

  it("starts the resend countdown from the wait Identity announced", async () => {
    setup({ "POST /identity/auth/login": () => new HttpFailure(403, { code: "DEVICE_VERIFICATION_REQUIRED", resendAfter: 45, codeExpiresIn: 600 }) });
    await toCodeStep();
    expect(screen.getByText("Pedir otro código en 45 s")).toBeTruthy();
  });

  it("'Usar otra cuenta' goes back to the form with the password cleared", async () => {
    setup({ "POST /identity/auth/login": () => NEW_DEVICE() });
    await toCodeStep();
    fireEvent.click(screen.getByRole("link", { name: "Usar otra cuenta" }));
    expect((await screen.findByLabelText("Contraseña") as HTMLInputElement).value).toBe("");
  });

  it("a known device or a reviewer account is not asked for anything: plain login keeps working and no code screen appears", async () => {
    const { manager, calls } = setup({ "POST /identity/auth/login": () => session() });
    type("Correo", EMAIL); type("Contraseña", PASSWORD); press("Entrar");
    await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
    expect(screen.queryByText("Confirma que eres tú")).toBeNull();
    expect(calls.map((call) => call.path)).toEqual(["/identity/auth/login"]);
  });

  it("a wrong password is still the usual message, not the code screen", async () => {
    setup({ "POST /identity/auth/login": () => new HttpFailure(401) });
    type("Correo", EMAIL); type("Contraseña", "nope"); press("Entrar");
    expect(await screen.findByText(/no coinciden/)).toBeTruthy();
    expect(screen.queryByText("Confirma que eres tú")).toBeNull();
  });

  it("speaks English too", async () => {
    const { client } = fakeClient({ "POST /identity/auth/login": () => NEW_DEVICE() });
    const manager = new SessionManager(createMemorySessionStore(), new IdentityClient(client));
    render(<AppProviders runtime={{ manager, client, identityClient: client }} locale="en-US" queryClient={new QueryClient()}><LoginScreen onNavigate={navigate} /></AppProviders>);
    type("Email", EMAIL); type("Password", PASSWORD); fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Confirm it's you")).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Remember this device" })).toBeTruthy();
  });

  describe("normal sign-in is untouched when Identity never asks for a code (the server flag is off)", () => {
    const signInPlain = async (): Promise<{ readonly manager: SessionManager; readonly calls: ReturnType<typeof setup>["calls"] }> => {
      const result = setup({ "POST /identity/auth/login": () => session() });
      type("Correo", EMAIL); type("Contraseña", PASSWORD); press("Entrar");
      await waitFor(() => expect(result.manager.getState().status).toBe("authenticated"));
      return result;
    };
    it("native, empty keychain: the body is exactly the credentials and nothing is stored", async () => {
      const { calls } = await signInPlain();
      expect(calls.map((call) => [call.method, call.path])).toEqual([["POST", "/identity/auth/login"]]);
      expect(calls[0]?.body).toEqual({ email: EMAIL, password: PASSWORD });
      expect(secureStoreSnapshot().get("rsvp.device-tokens")).toBeUndefined();
      expect(screen.queryByText("Confirma que eres tú")).toBeNull();
    });
    it("native, keychain that fails to read: signs in with the plain credentials, no crash, no code screen", async () => {
      failSecureStoreReads(true);
      const { calls } = await signInPlain();
      expect(calls[0]?.body).toEqual({ email: EMAIL, password: PASSWORD });
      expect(screen.queryByText("Confirma que eres tú")).toBeNull();
    });
    it("native, a corrupt device-token entry is ignored the same way", async () => {
      await (await import("./stubs/expo-secure-store")).setItemAsync("rsvp.device-tokens", "{broken");
      const { calls } = await signInPlain();
      expect(calls[0]?.body).toEqual({ email: EMAIL, password: PASSWORD });
    });
    it("web (cookie transport): the body is exactly the credentials, the device travels only as the browser's cookie, and the transport header is the web one", async () => {
      const { client, calls } = fakeClient({ "POST /identity/auth/login": () => session(), "POST /identity/auth/refresh": () => new HttpFailure(401) });
      const manager = new SessionManager(createMemorySessionStore(), new IdentityClient(client, "cookie"));
      render(<AppProviders runtime={{ manager, client, identityClient: client }} locale="es-BO" queryClient={new QueryClient()}><LoginScreen onNavigate={navigate} /></AppProviders>);
      type("Correo", EMAIL); type("Contraseña", PASSWORD); press("Entrar");
      await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
      const login = calls.find((call) => call.path === "/identity/auth/login");
      expect(login?.body).toEqual({ email: EMAIL, password: PASSWORD });
      expect(login?.headers.get("x-session-transport")).toBe("cookie");
    });
  });
});
