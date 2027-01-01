import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore, type Role } from "@rsvp/auth";
import { PublishScreen } from "../src/host/publish-checklist";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { baseHandlers, CELEBRATION, fakeClient, HttpFailure, type Handler } from "./support";

/** Decision 15: publishing needs a verified e-mail, building does not. The host never leaves the screen and loses nothing. */
const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (verified: boolean | undefined): string => `${b64({ alg: "RS256" })}.${b64({ sub: "u-host", roles: ["HOST" satisfies Role], organizationIds: [], exp: Math.floor(Date.now() / 1000) + 900, ...(verified === undefined ? {} : { email_verified: verified }) })}.sig`;
const tokens = (verified: boolean | undefined) => ({ accessToken: jwt(verified), refreshToken: "r".repeat(40), tokenType: "Bearer", expiresIn: 900 });
const READY: Record<string, Handler> = {
  ...baseHandlers(),
  "GET /celebrations/c-1/publish-check": () => ({ ready: true, missingFields: [], status: "DRAFT", version: 3 }),
  "GET /media/celebrations/c-1/assets": () => ({ items: [] })
};
const navigate = vi.fn();

async function setup(verified: boolean | undefined, handlers: Record<string, Handler> = {}) {
  const { client, calls } = fakeClient({ ...READY, ...handlers });
  const manager = new SessionManager(createMemorySessionStore(), new IdentityClient(client));
  await manager.establish({ ...(await import("@rsvp/auth")).sessionFromTokens(tokens(verified)) });
  const runtime: AppRuntime = { manager, client, identityClient: client };
  render(<AppProviders runtime={runtime} locale="es-BO" queryClient={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><PublishScreen celebrationId="c-1" onNavigate={navigate} /></AppProviders>);
  return { calls, manager };
}
const type = (label: string, value: string): void => { fireEvent.change(screen.getByLabelText(label), { target: { value } }); };
const published = { ...CELEBRATION, status: "PUBLISHED" };
/** What the Celebration service answers an unverified publisher when REQUIRE_VERIFIED_EMAIL_FOR_PUBLISH is on. */
const REFUSE = (): HttpFailure => new HttpFailure(403, { code: "EMAIL_VERIFICATION_REQUIRED" });
const publishCalls = (calls: readonly { readonly method: string; readonly path: string }[]): number => calls.filter((call) => call.method === "POST" && call.path === "/celebrations/c-1/publish").length;

beforeEach(() => { resetSecureStore(); navigate.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("publish · verified e-mail (decision 15)", () => {
  it("server requirement OFF: an account whose token says email_verified=false still publishes, with no sheet and no notice", async () => {
    const { calls } = await setup(false, { "POST /celebrations/c-1/publish": () => published });
    await screen.findByText("Tu celebración está lista para publicar.");
    expect(screen.queryByTestId("email-unverified-notice")).toBeNull();
    fireEvent.click(screen.getByTestId("publish"));
    expect(screen.queryByTestId("email-verification-dialog")).toBeNull();
    fireEvent.click(screen.getAllByText("Publicar celebración").at(-1) as HTMLElement);
    await waitFor(() => expect(publishCalls(calls)).toBe(1));
    expect(screen.queryByTestId("email-verification-dialog")).toBeNull();
  });

  it("server requirement ON: the 403 opens the sheet, the code is sent and verified, and the publish completes by itself (nothing is lost)", async () => {
    let refused = true;
    const { calls } = await setup(false, {
      "POST /identity/auth/email-verification/code": () => undefined,
      "POST /identity/auth/email-verification/code/verify": () => { refused = false; return {}; },
      "POST /identity/auth/refresh": () => tokens(true),
      "POST /celebrations/c-1/publish": () => (refused ? REFUSE() : published)
    });
    await screen.findByText("Tu celebración está lista para publicar.");
    fireEvent.click(screen.getByTestId("publish"));
    fireEvent.click(screen.getAllByText("Publicar celebración").at(-1) as HTMLElement);
    expect(await screen.findByText(/el correo de tu cuenta es tuyo/)).toBeTruthy();
    expect(screen.queryByText(/no tiene permiso|No puedes hacer esto/i)).toBeNull();
    fireEvent.click(screen.getByTestId("email-code-send"));
    await screen.findByLabelText("Código de 6 dígitos");
    expect(calls.find((call) => call.path.endsWith("/email-verification/code"))?.headers.get("authorization")).toMatch(/^Bearer /);
    type("Código de 6 dígitos", "123456");
    await waitFor(() => expect(publishCalls(calls)).toBe(2));
    expect(calls.find((call) => call.path.endsWith("/code/verify"))?.body).toEqual({ code: "123456" });
    await waitFor(() => expect(screen.queryByTestId("email-verification-dialog")).toBeNull(), { timeout: 5000 });
  });

  it("a wrong code is one neutral message and the sheet stays; «Ahora no» closes it and publishing stays off", async () => {
    const { calls } = await setup(false, { "POST /celebrations/c-1/publish": REFUSE, "POST /identity/auth/email-verification/code": () => undefined, "POST /identity/auth/email-verification/code/verify": () => new HttpFailure(422) });
    await openSheet();
    fireEvent.click(await screen.findByTestId("email-code-send"));
    await screen.findByLabelText("Código de 6 dígitos");
    type("Código de 6 dígitos", "000000");
    expect(await screen.findByText("El código es incorrecto o venció. Revísalo o pide uno nuevo.")).toBeTruthy();
    expect(screen.getByTestId("email-verification-dialog")).toBeTruthy();
    fireEvent.click(screen.getByTestId("email-code-later"));
    await waitFor(() => expect(screen.queryByTestId("email-verification-dialog")).toBeNull(), { timeout: 5000 });
    expect(publishCalls(calls)).toBe(1);
  });

  it("a verified e-mail publishes as before: no sheet, no notice", async () => {
    const { calls } = await setup(true, { "POST /celebrations/c-1/publish": () => published });
    await screen.findByText("Tu celebración está lista para publicar.");
    expect(screen.queryByTestId("email-unverified-notice")).toBeNull();
    fireEvent.click(screen.getByTestId("publish"));
    expect(screen.queryByTestId("email-verification-dialog")).toBeNull();
    fireEvent.click(screen.getAllByText("Publicar celebración").at(-1) as HTMLElement);
    await waitFor(() => expect(calls.some((call) => call.path === "/celebrations/c-1/publish")).toBe(true));
  });

  async function openSheet(): Promise<void> {
    await screen.findByText("Tu celebración está lista para publicar.");
    fireEvent.click(screen.getByTestId("publish"));
    fireEvent.click(screen.getAllByText("Publicar celebración").at(-1) as HTMLElement);
    await screen.findByTestId("email-verification-dialog");
  }

  it("«Ahora no» closes the sheet even while a request is in flight, and its late answer does nothing", async () => {
    let release: (value: unknown) => void = () => undefined;
    const { calls } = await setup(false, { "POST /identity/auth/email-verification/code": () => new Promise((resolve) => { release = resolve; }), "POST /celebrations/c-1/publish": REFUSE });
    await openSheet();
    fireEvent.click(screen.getByTestId("email-code-send"));
    await waitFor(() => expect(calls.some((call) => call.path.endsWith("/email-verification/code"))).toBe(true));
    fireEvent.click(screen.getByTestId("email-code-later"));
    await waitFor(() => expect(screen.queryByTestId("email-verification-dialog")).toBeNull());
    await act(async () => { release(undefined); });
    expect(screen.queryByTestId("email-verification-dialog")).toBeNull();
    expect(publishCalls(calls)).toBe(1);
  });

  it("a 429 on the send (a code went out a moment ago) lands on the code field with the wait; closing and reopening keeps it", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    const { calls } = await setup(false, { "POST /celebrations/c-1/publish": REFUSE, "POST /identity/auth/email-verification/code": () => new HttpFailure(429) });
    await openSheet();
    fireEvent.click(screen.getByTestId("email-code-send"));
    await screen.findByLabelText("Código de 6 dígitos");
    expect(screen.getByText("Pedir otro código en 60 s")).toBeTruthy();
    fireEvent.click(screen.getByTestId("email-code-later"));
    await waitFor(() => expect(screen.queryByTestId("email-verification-dialog")).toBeNull());
    fireEvent.click(screen.getByTestId("publish"));
    fireEvent.click(screen.getAllByText("Publicar celebración").at(-1) as HTMLElement);
    await screen.findByLabelText("Código de 6 dígitos");
    expect(screen.queryByTestId("email-code-send")).toBeNull();
    expect(calls.filter((call) => call.path.endsWith("/email-verification/code")).length).toBe(1);
  });

  it("another code can be asked for from the sheet only after the wait, and then it is sent", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    const { calls } = await setup(false, { "POST /celebrations/c-1/publish": REFUSE, "POST /identity/auth/email-verification/code": () => undefined });
    await openSheet();
    fireEvent.click(screen.getByTestId("email-code-send"));
    await screen.findByLabelText("Código de 6 dígitos");
    const link = screen.getByRole("link", { name: "Pedir otro código" });
    expect(link.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(link);
    expect(calls.filter((call) => call.path.endsWith("/email-verification/code")).length).toBe(1);
    await act(async () => { vi.advanceTimersByTime(61_000); });
    fireEvent.click(await screen.findByRole("link", { name: "Pedir otro código" }));
    await waitFor(() => expect(calls.filter((call) => call.path.endsWith("/email-verification/code")).length).toBe(2));
    expect(await screen.findByText("Te enviamos un código nuevo.")).toBeTruthy();
  });

  it("a network failure while verifying says so (its own message, not «could not send»)", async () => {
    await setup(false, { "POST /celebrations/c-1/publish": REFUSE, "POST /identity/auth/email-verification/code": () => undefined, "POST /identity/auth/email-verification/code/verify": () => new HttpFailure(503) });
    await openSheet();
    fireEvent.click(screen.getByTestId("email-code-send"));
    await screen.findByLabelText("Código de 6 dígitos");
    type("Código de 6 dígitos", "123456");
    expect(await screen.findByText("No pudimos verificar el código. Revisa tu conexión e inténtalo de nuevo.")).toBeTruthy();
    expect(screen.queryByText(/No pudimos enviar el código/)).toBeNull();
  });

  it("if the e-mail is verified but the session cannot be renewed it says so instead of looping back to the sheet", async () => {
    const { calls } = await setup(false, { "POST /celebrations/c-1/publish": REFUSE, "POST /identity/auth/email-verification/code": () => undefined, "POST /identity/auth/email-verification/code/verify": () => ({}), "POST /identity/auth/refresh": () => new HttpFailure(503) });
    await openSheet();
    fireEvent.click(screen.getByTestId("email-code-send"));
    await screen.findByLabelText("Código de 6 dígitos");
    type("Código de 6 dígitos", "123456");
    expect(await screen.findByText(/no pudimos renovar tu sesión/)).toBeTruthy();
    expect(publishCalls(calls)).toBe(1);
  });
});
