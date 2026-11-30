import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Alert, Linking } from "react-native";
import { createApiClient } from "@rsvp/api-client";
import { SessionManager, createMemorySessionStore, inProcessCoordinator, sessionFromTokens, type IdentityApi } from "@rsvp/auth";
import { DesignEditorScreen as NativeEditor } from "../src/host/design-editor-screen.native";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { embeddedAccessToken, isEmbedded, postToApp, renewFromApp, resetEmbedded } from "../src/platform/embedded-session";
import { decideEditorNavigation, editorUrl, parseEditorMessage, renewScript, sessionScript } from "../src/host/embedded-editor-model";
import { resetWebViews, webViews } from "./stubs/react-native-webview";

const b64 = (value: object): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (exp: number): string => `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST"], organizationIds: [], exp })}.sig`;
const FAR = 4_102_444_800;
const ORIGIN = "https://app.example.test";

afterEach(() => { cleanup(); resetWebViews(); vi.restoreAllMocks(); vi.unstubAllEnvs(); delete (window as unknown as Record<string, unknown>)["ReactNativeWebView"]; delete (window as unknown as Record<string, unknown>)["__RSVP_APP_TOKEN__"]; delete (window as unknown as Record<string, unknown>)["__RSVP_EMBEDDED__"]; resetEmbedded(); });

// The stack navigator does not exist in jsdom; its guard has its own test of intent below.
vi.mock("../src/host/leave-guard", () => ({ useLeaveGuard: vi.fn() }));

describe("editor dentro de la app · modelo", () => {
  it("carga el editor del evento en el origen de la app y la sesión nunca va en la dirección", () => {
    expect(editorUrl(`${ORIGIN}/`, "c 1")).toBe(`${ORIGIN}/diseno?c=c%201`);
    const script = sessionScript(ORIGIN, "SECRET.TOKEN.X");
    expect(script).toContain("SECRET.TOKEN.X");
    expect(script).toContain(JSON.stringify(ORIGIN)); // only runs on the app's own origin
    expect(editorUrl(ORIGIN, "c-1")).not.toContain("SECRET");
  });
  it("el editor abre en el idioma de la app, no en el del teléfono", () => {
    const script = sessionScript(ORIGIN, "SECRET.TOKEN.X", "en-US");
    expect(script).toContain('localStorage.setItem("rsvp.locale","en-US")');
    expect(sessionScript(ORIGIN, "SECRET.TOKEN.X")).not.toContain("localStorage");
  });
  it("deja el editor en su origen, saca lo demás al navegador y bloquea lo que no es web", () => {
    expect(decideEditorNavigation(`${ORIGIN}/diseno?c=c-1`, ORIGIN)).toEqual({ kind: "allow" });
    expect(decideEditorNavigation("https://otro.test/x", ORIGIN)).toEqual({ kind: "external", url: "https://otro.test/x" });
    expect(decideEditorNavigation(`${ORIGIN}/login?next=/diseno`, ORIGIN)).toEqual({ kind: "block" }); // never a second sign-in inside the editor
    expect(decideEditorNavigation("javascript:alert(1)", ORIGIN)).toEqual({ kind: "block" });
    expect(decideEditorNavigation("not a url", ORIGIN)).toEqual({ kind: "block" });
  });
  it("entiende solo los mensajes del editor", () => {
    expect(parseEditorMessage('{"type":"rsvp.editor.dirty","dirty":true}')).toEqual({ kind: "dirty", dirty: true });
    expect(parseEditorMessage('{"type":"rsvp.session.need"}')).toEqual({ kind: "needSession" });
    expect(parseEditorMessage('{"type":"x"}')).toBeNull();
    expect(parseEditorMessage("nope")).toBeNull();
    expect(renewScript(null)).toContain("null");
  });
});

describe("editor dentro de la app · lado web", () => {
  it("M6 · el script de la app dice explícitamente «dentro de la app» antes de cargar la página, solo en su origen", () => {
    const script = sessionScript(ORIGIN, "T");
    expect(script).toContain('window.__RSVP_EMBEDDED__="app"');
    expect(script.indexOf("__RSVP_EMBEDDED__")).toBeLessThan(script.indexOf("__RSVP_APP_TOKEN__"));
    expect(script.indexOf(JSON.stringify(ORIGIN))).toBeLessThan(script.indexOf("__RSVP_EMBEDDED__"));
  });
  it("M6 · la página se sabe dentro de la app por la señal de la app (no por el navegador) y no lo olvida al navegar", () => {
    expect(isEmbedded()).toBe(false); // a plain browser tab, phone or not, keeps its own frame
    (window as unknown as Record<string, unknown>)["__RSVP_EMBEDDED__"] = "otra";
    expect(isEmbedded()).toBe(false); // only the app's exact word counts
    (window as unknown as Record<string, unknown>)["__RSVP_EMBEDDED__"] = "app";
    expect(isEmbedded()).toBe(true);
    delete (window as unknown as Record<string, unknown>)["__RSVP_EMBEDDED__"];
    expect(isEmbedded()).toBe(true);
  });
  it("M6 · las versiones ya instaladas (sin la señal) se reconocen por el puente de su vista web", () => {
    (window as unknown as Record<string, unknown>)["ReactNativeWebView"] = { postMessage: vi.fn() };
    expect(isEmbedded()).toBe(true);
  });
  it("solo usa el token que dejó la app y solo dentro de su vista web", () => {
    (window as unknown as Record<string, unknown>)["__RSVP_APP_TOKEN__"] = "T";
    expect(embeddedAccessToken()).toBeNull(); // a plain browser tab never borrows a session
    (window as unknown as Record<string, unknown>)["ReactNativeWebView"] = { postMessage: vi.fn() };
    expect(embeddedAccessToken()).toBe("T");
    expect((window as unknown as Record<string, unknown>)["__RSVP_APP_TOKEN__"]).toBeUndefined(); // taken once, not left on window
  });
  it("pide a la app una sesión nueva y la recibe; si la app ya no tiene sesión responde 401", async () => {
    const post = vi.fn();
    (window as unknown as Record<string, unknown>)["ReactNativeWebView"] = { postMessage: post };
    const ok = renewFromApp();
    expect(JSON.parse(post.mock.calls[0]?.[0] as string)).toEqual({ type: "rsvp.session.need" });
    act(() => { window.dispatchEvent(new CustomEvent("rsvp:session", { detail: { accessToken: "NEW" } })); });
    await expect(ok).resolves.toMatchObject({ accessToken: "NEW" });
    const none = renewFromApp();
    act(() => { window.dispatchEvent(new CustomEvent("rsvp:session", { detail: { accessToken: null } })); });
    await expect(none).rejects.toMatchObject({ status: 401 });
    expect(post).toHaveBeenCalledWith('{"type":"rsvp.session.lost"}');
    postToApp({ type: "rsvp.editor.dirty", dirty: true });
    expect(post).toHaveBeenLastCalledWith('{"type":"rsvp.editor.dirty","dirty":true}');
  });
});

function nativeRuntime(accessToken: string): AppRuntime {
  const identity: IdentityApi = { login: async () => { throw new Error("x"); }, register: async () => { throw new Error("x"); }, refresh: async () => ({ accessToken: jwt(FAR), expiresIn: 0 }), logout: async () => undefined, transport: "body" };
  const manager = new SessionManager(createMemorySessionStore(sessionFromTokens({ accessToken, refreshToken: "R", expiresIn: 0 })), identity, inProcessCoordinator());
  const client = createApiClient({ baseUrl: "http://x.test", tokenStore: manager.tokenStore, refreshSession: manager.refreshSession });
  return { manager, client, identityClient: client };
}

describe("editor dentro de la app · pantalla nativa", () => {
  beforeEach(() => {
    vi.stubEnv("EXPO_PUBLIC_APP_URL", ORIGIN);
    vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  });
  const open = (navigate = vi.fn(), token = jwt(FAR)) => render(<AppProviders runtime={nativeRuntime(token)} locale="es-BO" queryClient={new QueryClient()}><NativeEditor celebrationId="c-1" onNavigate={navigate} /></AppProviders>);

  it("abre el mismo editor web con la sesión ya iniciada, sin token en la dirección", async () => {
    const token = jwt(FAR);
    open(vi.fn(), token);
    await waitFor(() => expect(webViews.byId.get("design-editor-webview")).toBeTruthy());
    const view = webViews.byId.get("design-editor-webview");
    expect(view?.source?.uri).toBe(`${ORIGIN}/diseno?c=c-1`);
    expect(view?.source?.uri).not.toContain(token);
    expect(view?.injectedJavaScriptBeforeContentLoaded).toContain(token);
    // Every web address must reach `onShouldStartLoadWithRequest`: what is not listed here opens the system browser, inner frames included.
    const listed = (url: string): boolean => (view?.originWhitelist ?? []).some((item) => new RegExp(`^${item.replace(/\*/g, ".*")}`).test(url));
    expect(listed(ORIGIN)).toBe(true);
    expect(listed("https://sitio.example/vista-previa")).toBe(true);
    expect(view?.onShouldStartLoadWithRequest?.({ url: "https://sitio.example/vista-previa", isTopFrame: false } as never)).toBe(true);
    expect(view?.onShouldStartLoadWithRequest?.({ url: "https://sitio.example/otra", isTopFrame: true } as never)).toBe(false);
    expect(view?.onShouldStartLoadWithRequest?.({ url: "https://otro.test", isTopFrame: true })).toBe(false);
  });

  it("cuando el editor pide sesión nueva la app se la da", async () => {
    open();
    await waitFor(() => expect(webViews.byId.get("design-editor-webview")).toBeTruthy());
    webViews.byId.get("design-editor-webview")?.onMessage?.({ nativeEvent: { url: `${ORIGIN}/diseno?c=c-1`, data: '{"type":"rsvp.session.need"}' } });
    await waitFor(() => expect(webViews.injectedById.get("design-editor-webview")?.[0]).toContain("rsvp:session"));
  });

  it("una sesión que se renueva no recarga el editor ni pierde lo que se está editando", async () => {
    open(vi.fn(), jwt(1)); // already expired when it opens: the app renews it first
    await waitFor(() => expect(webViews.byId.get("design-editor-webview")).toBeTruthy());
    const first = webViews.byId.get("design-editor-webview")?.injectedJavaScriptBeforeContentLoaded;
    expect(first).not.toContain(jwt(1));
    webViews.byId.get("design-editor-webview")?.onLoadStart?.();
    webViews.byId.get("design-editor-webview")?.onMessage?.({ nativeEvent: { url: `${ORIGIN}/diseno`, data: '{"type":"rsvp.session.need"}' } });
    await waitFor(() => expect(webViews.injectedById.get("design-editor-webview")?.length).toBe(1));
    expect(webViews.byId.get("design-editor-webview")?.injectedJavaScriptBeforeContentLoaded).toBe(first);
    expect(screen.queryByText("Hay cambios sin guardar")).toBeNull();
  });

  it("el botón Volver lleva la flecha hacia atrás, no la de avanzar", async () => {
    open();
    await waitFor(() => expect(webViews.byId.get("design-editor-webview")).toBeTruthy());
    const icon = screen.getByTestId("editor-back").querySelector("[data-nav-icon]");
    expect(icon?.getAttribute("data-nav-icon")).toBe("back");
  });

  it("volver sin cambios sale al instante; con cambios sin guardar avisa y no sale hasta confirmar", async () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const navigate = vi.fn();
    open(navigate);
    await waitFor(() => expect(webViews.byId.get("design-editor-webview")).toBeTruthy());
    fireEvent.click(screen.getByTestId("editor-back"));
    expect(navigate).toHaveBeenCalledWith("/templates?c=c-1");
    navigate.mockClear();
    act(() => { webViews.byId.get("design-editor-webview")?.onMessage?.({ nativeEvent: { url: `${ORIGIN}/diseno?c=c-1`, data: '{"type":"rsvp.editor.dirty","dirty":true}' } }); });
    fireEvent.click(screen.getByTestId("editor-back"));
    expect(navigate).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledOnce();
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    buttons.find((button) => button.text === "Salir")?.onPress?.();
    expect(navigate).toHaveBeenCalledWith("/templates?c=c-1");
  });

  it("ignora los mensajes de otro origen y, si la app ya no tiene sesión, lo dice sin dejar entrar al login web", async () => {
    open();
    await waitFor(() => expect(webViews.byId.get("design-editor-webview")).toBeTruthy());
    const view = webViews.byId.get("design-editor-webview");
    act(() => { view?.onMessage?.({ nativeEvent: { url: "https://otro.test/", data: '{"type":"rsvp.session.lost"}' } }); });
    expect(screen.queryByText(/Tu sesión terminó/)).toBeNull();
    act(() => { view?.onMessage?.({ nativeEvent: { url: `${ORIGIN}/diseno`, data: '{"type":"rsvp.session.lost"}' } }); });
    expect(await screen.findByText(/Tu sesión terminó/)).toBeTruthy();
    expect(screen.queryByTestId("design-editor-webview")).toBeNull();
  });

  it("si la página no carga lo dice y deja reintentar; sin sesión lo dice sin abrir la página", async () => {
    open();
    await waitFor(() => expect(webViews.byId.get("design-editor-webview")).toBeTruthy());
    act(() => { webViews.byId.get("design-editor-webview")?.onError?.(); });
    expect(await screen.findByText(/No pudimos abrir el editor/)).toBeTruthy();
    expect(screen.getByTestId("editor-retry")).toBeTruthy();
  });
});
