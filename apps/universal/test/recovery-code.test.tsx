import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore, type Role } from "@rsvp/auth";
import { RecoveryScreen } from "../src/auth/screens";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { resetSecureStore, secureStoreSnapshot, setItemAsync } from "./stubs/expo-secure-store";
import { fakeClient, HttpFailure, type Handler } from "./support";

/** E1 · «¿Olvidaste tu contraseña?» with a 6-digit code (Identity 2.5.0): address, code, the new password twice, signed in here. */
const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (roles: Role[]): string => `${b64({ alg: "RS256" })}.${b64({ sub: "user-1", roles, organizationIds: [], exp: Math.floor(Date.now() / 1000) + 900, email_verified: true })}.sig`;
const session = (extra: Record<string, unknown> = {}) => ({ accessToken: jwt(["HOST"]), refreshToken: "r".repeat(40), tokenType: "Bearer", expiresIn: 900, ...extra });
const EMAIL = "ana@example.com";
const NEW_PASSWORD = "una frase nueva y larga";
const RESET_TOKEN = "t".repeat(43);

const navigate = vi.fn();
function setup(handlers: Record<string, Handler>) {
  const { client, calls } = fakeClient({ "POST /identity/auth/password-recovery/code": () => undefined, ...handlers });
  const manager = new SessionManager(createMemorySessionStore(), new IdentityClient(client));
  const runtime: AppRuntime = { manager, client, identityClient: client };
  render(<AppProviders runtime={runtime} locale="es-BO" queryClient={new QueryClient()}><RecoveryScreen onNavigate={navigate} /></AppProviders>);
  return { manager, calls };
}
const type = (label: string, value: string): void => { fireEvent.change(screen.getByLabelText(label), { target: { value } }); };
const press = (name: string): void => { fireEvent.click(screen.getByRole("button", { name })); };
async function toCodeStep(): Promise<void> {
  type("Correo", EMAIL); press("Enviar código");
  await screen.findByText("Revisa tu correo");
}
async function toPasswordStep(): Promise<void> {
  await toCodeStep();
  type("Código de 6 dígitos", "123456");
  await screen.findByText("Elige una contraseña nueva");
}

beforeEach(() => { resetSecureStore(); navigate.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("E1 · password recovery with a code", () => {
  it("the code step never says whether the account exists, offers another code only after the 60 s wait, and keeps the address out of the URL", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { calls } = setup({});
    await toCodeStep();
    expect(screen.getByText(`Si hay una cuenta con ${EMAIL}, te enviamos un código de 6 dígitos. Vence en 10 minutos.`)).toBeTruthy();
    expect(calls[0]).toMatchObject({ path: "/identity/auth/password-recovery/code", body: { email: EMAIL } });
    expect(calls[0]?.headers.get("accept-language")).toBe("es-BO");
    const waiting = screen.getByRole("link", { name: "Pedir otro código" });
    expect(waiting.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(waiting);
    expect(calls.filter((call) => call.path.endsWith("/code"))).toHaveLength(1);
    await act(async () => { vi.advanceTimersByTime(61_000); });
    fireEvent.click(screen.getByRole("link", { name: "Pedir otro código" }));
    expect(await screen.findByText("Si hay una cuenta con ese correo, te enviamos un código nuevo. Usa el último que te llegue.")).toBeTruthy();
    expect(calls.filter((call) => call.path.endsWith("/code"))).toHaveLength(2);
    expect(window.location.href).not.toContain("@");
  });

  it("a wrong code is one neutral message; after five the code is dead and the screen says to ask for another", async () => {
    const { calls } = setup({ "POST /identity/auth/password-recovery/code/verify": () => new HttpFailure(422, { errors: [{ field: "code", message: "the code is incorrect or has expired" }] }) });
    await toCodeStep();
    for (let attempt = 0; attempt < 5; attempt++) {
      type("Código de 6 dígitos", "111111");
      await waitFor(() => expect(calls.filter((call) => call.path.endsWith("/verify"))).toHaveLength(attempt + 1));
    }
    expect(await screen.findByText("Probaste el código demasiadas veces. Pide uno nuevo para seguir.")).toBeTruthy();
    expect(screen.getAllByText("El código es incorrecto o venció. Revísalo o pide uno nuevo.").length).toBeGreaterThan(0);
    expect((screen.getByLabelText("Código de 6 dígitos") as HTMLInputElement).readOnly).toBe(true);
    expect(screen.getByRole("button", { name: "Verificar código" }).getAttribute("aria-disabled")).toBe("true");
  });

  it("the new password is typed twice; a mismatch or a short one is stopped here and nothing is sent", async () => {
    const { calls } = setup({ "POST /identity/auth/password-recovery/code/verify": () => ({ resetToken: RESET_TOKEN, expiresIn: 900 }) });
    await toPasswordStep();
    type("Contraseña nueva", "corta"); type("Repite la contraseña nueva", "corta"); press("Guardar y entrar");
    expect(await screen.findByText("Usa al menos 12 caracteres. Una frase corta funciona bien.")).toBeTruthy();
    type("Contraseña nueva", NEW_PASSWORD); type("Repite la contraseña nueva", "otra frase distinta");
    expect(screen.getByText("Las contraseñas no coinciden.")).toBeTruthy();
    press("Guardar y entrar");
    expect(calls.some((call) => call.path === "/identity/auth/password-recovery/reset")).toBe(false);
  });

  it("saving signs this device in with the verified token, remembers the device by default and keeps its token (native)", async () => {
    const { calls, manager } = setup({
      "POST /identity/auth/password-recovery/code/verify": () => ({ resetToken: RESET_TOKEN, expiresIn: 900 }),
      "POST /identity/auth/password-recovery/reset": () => session({ deviceToken: "dev-after-reset" })
    });
    await toPasswordStep();
    expect(calls.find((call) => call.path.endsWith("/code/verify"))?.body).toEqual({ email: EMAIL, code: "123456" });
    expect(screen.getByRole("checkbox", { name: "Recordar este dispositivo" }).getAttribute("aria-checked")).toBe("true");
    type("Contraseña nueva", NEW_PASSWORD); type("Repite la contraseña nueva", NEW_PASSWORD);
    expect(screen.getByText("Las contraseñas coinciden.")).toBeTruthy();
    press("Guardar y entrar");
    await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
    expect(calls.find((call) => call.path === "/identity/auth/password-recovery/reset")?.body).toEqual({ resetToken: RESET_TOKEN, newPassword: NEW_PASSWORD, rememberDevice: true });
    await waitFor(() => expect(secureStoreSnapshot().get("rsvp.device-tokens")).toBe(JSON.stringify({ [EMAIL]: "dev-after-reset" })));
    // Then the person lands in their own space (a host: the celebrations), not on the recovery form.
    expect(navigate).toHaveBeenLastCalledWith("/celebraciones");
  });

  it("a password the server refuses for a rule the app cannot name is never blamed on its length: the whole policy is stated", async () => {
    setup({ "POST /identity/auth/password-recovery/code/verify": () => ({ resetToken: RESET_TOKEN, expiresIn: 900 }), "POST /identity/auth/password-recovery/reset": () => new HttpFailure(422, { errors: [{ field: "newPassword", message: "rejected" }] }) });
    await toPasswordStep();
    type("Contraseña nueva", NEW_PASSWORD); type("Repite la contraseña nueva", NEW_PASSWORD); press("Guardar y entrar");
    expect(await screen.findByText("Esa contraseña no cumple la regla: entre 12 y 128 caracteres. Prueba con otra frase.")).toBeTruthy();
    expect(screen.queryByText("Usa al menos 12 caracteres. Una frase corta funciona bien.")).toBeNull();
  });

  it("a 422 on the new password shows the rule the server's answer names (its own bounds, or the 72 bytes bcrypt reads)", async () => {
    let answer: () => unknown = () => new HttpFailure(422, { errors: [{ field: "newPassword", message: "newPassword must have between 40 and 128 characters" }] });
    setup({ "POST /identity/auth/password-recovery/code/verify": () => ({ resetToken: RESET_TOKEN, expiresIn: 900 }), "POST /identity/auth/password-recovery/reset": () => answer() });
    await toPasswordStep();
    type("Contraseña nueva", NEW_PASSWORD); type("Repite la contraseña nueva", NEW_PASSWORD); press("Guardar y entrar");
    expect(await screen.findByText("Usa al menos 12 caracteres. Una frase corta funciona bien.")).toBeTruthy();
    answer = () => new HttpFailure(422, { errors: [{ field: "password", message: "password must not exceed 72 bytes" }] });
    press("Guardar y entrar");
    expect(await screen.findByText("Esa contraseña es muy larga. Prueba con una más corta.")).toBeTruthy();
  });

  it("the code flow never speaks of a link: e-mail, code, new password and the expired-token screen", async () => {
    const LINK = /enlace/i;
    setup({ "POST /identity/auth/password-recovery/code/verify": () => ({ resetToken: RESET_TOKEN, expiresIn: 900 }), "POST /identity/auth/password-recovery/reset": () => new HttpFailure(422, { errors: [{ field: "resetToken", message: "expired" }] }) });
    expect(document.body.textContent).not.toMatch(LINK);
    await toCodeStep();
    expect(document.body.textContent).not.toMatch(LINK);
    type("Código de 6 dígitos", "123456");
    await screen.findByText("Elige una contraseña nueva");
    expect(document.body.textContent).not.toMatch(LINK);
    type("Contraseña nueva", NEW_PASSWORD); type("Repite la contraseña nueva", NEW_PASSWORD); press("Guardar y entrar");
    expect(await screen.findByText("El código ya no sirve")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(LINK);
  });

  it("against an Identity without the code (before 2.5.0, 404) it sends the e-mailed link instead, with the same neutral answer", async () => {
    const { calls } = setup({ "POST /identity/auth/password-recovery/code": () => new HttpFailure(404, { title: "Not Found", status: 404 }), "POST /identity/auth/password-recovery": () => undefined });
    type("Correo", EMAIL); press("Enviar código");
    expect(await screen.findByText("Listo. Si hay una cuenta con ese correo, te enviamos un enlace que vence en 30 minutos. Revisa también la carpeta de spam.")).toBeTruthy();
    expect(calls.find((call) => call.path === "/identity/auth/password-recovery")?.body).toEqual({ email: EMAIL });
    expect(screen.queryByText("Algo no salió como esperábamos. Inténtalo de nuevo.")).toBeNull();
    expect(screen.queryByText("Revisa tu correo")).toBeNull();
  });

  it("without «remember», the reset forgets this device's old token (Identity revoked it) instead of presenting it next time", async () => {
    await setItemAsync("rsvp.device-tokens", JSON.stringify({ [EMAIL]: "old-token", "otra@example.com": "keep" }));
    const { manager } = setup({ "POST /identity/auth/password-recovery/code/verify": () => ({ resetToken: RESET_TOKEN, expiresIn: 900 }), "POST /identity/auth/password-recovery/reset": () => session() });
    await toPasswordStep();
    fireEvent.click(screen.getByRole("checkbox", { name: "Recordar este dispositivo" }));
    type("Contraseña nueva", NEW_PASSWORD); type("Repite la contraseña nueva", NEW_PASSWORD); press("Guardar y entrar");
    await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
    await waitFor(() => expect(secureStoreSnapshot().get("rsvp.device-tokens")).toBe(JSON.stringify({ "otra@example.com": "keep" })));
  });

  it("an expired token (422 on resetToken) says so, offers to start over or go back to sign in; a 422 on the password is said on the field", async () => {
    let answer: () => unknown = () => new HttpFailure(422, { errors: [{ field: "newPassword", message: "rejected" }] });
    setup({ "POST /identity/auth/password-recovery/code/verify": () => ({ resetToken: RESET_TOKEN, expiresIn: 900 }), "POST /identity/auth/password-recovery/reset": () => answer() });
    await toPasswordStep();
    type("Contraseña nueva", NEW_PASSWORD); type("Repite la contraseña nueva", NEW_PASSWORD); press("Guardar y entrar");
    expect(await screen.findByText("Esa contraseña no cumple la regla: entre 12 y 128 caracteres. Prueba con otra frase.")).toBeTruthy();
    answer = () => new HttpFailure(422, { errors: [{ field: "resetToken", message: "this link is invalid, was already used or has expired" }] });
    press("Guardar y entrar");
    expect(await screen.findByText("El código ya no sirve")).toBeTruthy();
    expect(screen.getByText("Pasó mucho tiempo desde que verificaste el código. Empieza de nuevo y te enviamos otro.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Volver a entrar" })).toBeTruthy();
    press("Empezar de nuevo");
    expect(await screen.findByLabelText("Correo")).toBeTruthy();
  });
});
