import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { Linking } from "react-native";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore, sessionFromTokens, type Role } from "@rsvp/auth";
import { OrganizerProviderCard, forgetOrganizerReviews } from "../src/host/organizer-provider-card";
import { OnboardingScreen, OverviewScreen } from "../src/provider/overview-screen";
import { resetRouter, routerCalls } from "./stubs/expo-router";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { RedirectIfSignedIn } from "../src/auth/route-guard";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { fakeClient, HttpFailure, renderApp, type Handler } from "./support";

/**
 * P1 · «Organizador = proveedor» in the app: the way back to the portal for an organizer, the offer to an organizer created before
 * Identity 2.6.0 (PLANNER only) and the sign-up of the organizer's provider profile in «Organizadores de eventos».
 */
const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (roles: Role[], lifetime = 900): string => `${b64({ alg: "RS256" })}.${b64({ sub: "user-1", roles, organizationIds: [], exp: Math.floor(Date.now() / 1000) + lifetime })}.sig`;
const tokens = (roles: Role[], refresh = "r".repeat(40), lifetime = 900) => ({ accessToken: jwt(roles, lifetime), refreshToken: refresh, tokenType: "Bearer", expiresIn: 900 });

const FORBIDDEN = { type: "https://rsvp.local/problems/forbidden", title: "Forbidden", status: 403 };
const SUSPENDED = { type: "https://rsvp.local/problems/account-suspended", title: "This account is suspended", status: 403 };
/** Identity 2.7.0 (A24 / DPA-1, option b): PROVIDER_SELF_SERVICE_SIGNUP is closed and an administrator reviews the organizer's PROVIDER. */
const UNDER_REVIEW = { type: "https://rsvp.local/problems/provider-enrollment-closed", title: "Provider self-service enrollment is closed: an administrator reviews it", status: 403, code: "PROVIDER_ENROLLMENT_CLOSED" };
const REVIEW_ES = "Por ahora el equipo de DOne habilita las fichas de organización de eventos. Escríbenos y te avisamos cuando la tuya esté lista:";

/**
 * The card inside the real provider stack. With `withSignIn`, the sign-in page's real guard (RedirectIfSignedIn) is mounted beside it:
 * while a session is open it renders `redirect:/celebraciones` (the expo-router stub), and the sign-in form only once the session is closed.
 */
function signedIn(roles: Role[], handlers: Record<string, Handler> = {}, lifetime = 900, withSignIn = false) {
  const { client, calls } = fakeClient(handlers);
  const manager = new SessionManager(createMemorySessionStore(sessionFromTokens(tokens(roles, "r".repeat(40), lifetime))), new IdentityClient(client));
  const runtime: AppRuntime = { manager, client, identityClient: client };
  const navigate = vi.fn();
  render(<AppProviders runtime={runtime} locale="es-BO" queryClient={new QueryClient()}>
    <OrganizerProviderCard onNavigate={navigate} />
    {withSignIn ? <RedirectIfSignedIn returnTo="/celebraciones"><p>formulario de inicio de sesión</p></RedirectIfSignedIn> : null}
  </AppProviders>);
  return { manager, calls, navigate };
}

beforeEach(() => { resetSecureStore(); localStorage.clear(); resetRouter(); forgetOrganizerReviews(); });

describe("P1 · the organizer on its clients' events", () => {
  it("an organizer (PLANNER + PROVIDER) gets the way back to its provider portal and no offer", async () => {
    const { navigate } = signedIn(["PLANNER", "PROVIDER"]);
    fireEvent.click(await screen.findByRole("button", { name: "Ir a mi portal" }));
    expect(navigate).toHaveBeenCalledWith("/portal");
    expect(screen.queryByTestId("organizer-enroll-card")).toBeNull();
  });

  it("an organizer created before Identity 2.6.0 adds PROVIDER only when it taps, renews the session and opens its provider sign-up", async () => {
    const { manager, calls, navigate } = signedIn(["PLANNER"], {
      "POST /identity/users/me/provider-enrollment": () => ({ roles: ["PLANNER", "PROVIDER"], accessToken: jwt(["PLANNER", "PROVIDER"]), tokenType: "Bearer", expiresIn: 900 }),
      "POST /identity/auth/refresh": () => tokens(["PLANNER", "PROVIDER"], "n".repeat(40))
    });
    expect(await screen.findByRole("heading", { name: "Aparece en el marketplace como organizador" })).toBeTruthy();
    expect(calls).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Crear mi ficha de proveedor" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/portal/alta"));
    const enroll = calls.find((call) => call.path === "/identity/users/me/provider-enrollment");
    expect(enroll?.method).toBe("POST");
    expect(enroll?.headers.get("authorization")).toMatch(/^Bearer /);
    expect(calls.findIndex((call) => call.path === "/identity/auth/refresh")).toBeGreaterThan(calls.indexOf(enroll!));
    expect(manager.getState().session?.roles).toEqual(["PLANNER", "PROVIDER"]);
  });

  it("a page left open past the token's life renews the session before asking Identity, instead of failing for ever", async () => {
    let refreshes = 0;
    const { calls, navigate } = signedIn(["PLANNER"], {
      "POST /identity/auth/refresh": () => { refreshes += 1; return tokens(["PLANNER", "PROVIDER"], `${refreshes}`.repeat(40)); },
      "POST /identity/users/me/provider-enrollment": (call) => {
        const token = call.headers.get("authorization")?.slice("Bearer ".length) ?? "";
        const exp = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()).exp as number;
        return exp * 1000 > Date.now() ? { roles: ["PLANNER", "PROVIDER"] } : new HttpFailure(401, { title: "Unauthorized" });
      }
    });
    await screen.findByRole("button", { name: "Crear mi ficha de proveedor" });
    expect(calls).toHaveLength(0);
    // The page stays open 20 minutes: the 15-minute access token it holds has expired.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 20 * 60 * 1000);
    try {
      fireEvent.click(screen.getByRole("button", { name: "Crear mi ficha de proveedor" }));
      await waitFor(() => expect(navigate).toHaveBeenCalledWith("/portal/alta"));
    } finally { vi.useRealTimers(); }
    const paths = calls.map((call) => call.path);
    expect(paths.indexOf("/identity/auth/refresh")).toBeLessThan(paths.indexOf("/identity/users/me/provider-enrollment"));
    expect(calls.filter((call) => call.path === "/identity/users/me/provider-enrollment")).toHaveLength(1);
  });

  it("a 401 in flight (token revoked or expired on the way) renews once and retries once; a second 401 sends the person to sign in", async () => {
    let enrollments = 0;
    const retried = signedIn(["PLANNER"], {
      "POST /identity/auth/refresh": () => tokens(["PLANNER", "PROVIDER"], "n".repeat(40)),
      "POST /identity/users/me/provider-enrollment": () => { enrollments += 1; return enrollments === 1 ? new HttpFailure(401, { title: "Unauthorized" }) : { roles: ["PLANNER", "PROVIDER"] }; }
    });
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    await waitFor(() => expect(retried.navigate).toHaveBeenCalledWith("/portal/alta"));
    expect(enrollments).toBe(2);
    cleanup();
    const refused = signedIn(["PLANNER"], {
      "POST /identity/auth/refresh": () => tokens(["PLANNER"], "m".repeat(40)),
      "POST /identity/users/me/provider-enrollment": () => new HttpFailure(401, { title: "Unauthorized" })
    }, 900, true);
    // Signed in, the sign-in page's real guard sends the person back to the list: that is what made the first fix do nothing.
    expect(await screen.findByText("redirect:/celebraciones")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    // The session is over: it is closed, so the guard now shows the sign-in form, and the person comes back to this list afterwards.
    // Replaced, never pushed: the host guard already redirects once the session closes, and a push left two sign-in pages behind «Back».
    await waitFor(() => expect(routerCalls).toContainEqual({ method: "replace", target: "/login?returnTo=%2Fcelebraciones" }));
    expect(routerCalls.filter((call) => call.method === "push")).toHaveLength(0);
    expect(refused.navigate).not.toHaveBeenCalled();
    expect(await screen.findByText("formulario de inicio de sesión")).toBeTruthy();
    expect(refused.manager.getState().session).toBeNull();
    expect(refused.calls.filter((call) => call.path === "/identity/users/me/provider-enrollment")).toHaveLength(2);
    expect(screen.queryByText("No pudimos activar tu ficha de proveedor. Revisa tu conexión e inténtalo de nuevo.")).toBeNull();
  });

  it("a 403 (an administrator blocked the provider role) says so, hides the button and is remembered on this device", async () => {
    const blocked = signedIn(["PLANNER"], { "POST /identity/users/me/provider-enrollment": () => new HttpFailure(403, FORBIDDEN) });
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    expect(await screen.findByText("Tu cuenta no puede activar la ficha de proveedor. Si crees que es un error, escríbenos:")).toBeTruthy();
    // The address is visible and selectable, for a phone where mailto: opens nothing.
    expect(screen.getByTestId("organizer-enroll-refused-email").textContent).toBe("contacto@doneapp.events");
    // Not a dead end: the notice says where to write and opens the e-mail to support.
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Escribir a soporte" }));
    expect(open).toHaveBeenCalledWith("mailto:contacto@doneapp.events");
    open.mockRestore();
    expect(screen.queryByRole("button", { name: "Crear mi ficha de proveedor" })).toBeNull();
    expect(screen.queryByText(/Revisa tu conexión/)).toBeNull();
    // Compact: the offer it cannot keep is gone with the button.
    expect(screen.queryByText("Aparece en el marketplace como organizador")).toBeNull();
    expect(blocked.navigate).not.toHaveBeenCalled();
    cleanup();
    // Back on the list later: the card says why, offers no button and asks Identity nothing.
    const again = signedIn(["PLANNER"]);
    expect(await screen.findByTestId("organizer-enroll-refused")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Crear mi ficha de proveedor" })).toBeNull();
    expect(again.calls.filter((call) => call.path === "/identity/users/me/provider-enrollment")).toHaveLength(0);
  });

  it("the closed switch (403 provider-enrollment-closed) says the request is under review, and is never remembered as a block", async () => {
    const closed = signedIn(["PLANNER"], { "POST /identity/users/me/provider-enrollment": () => new HttpFailure(403, UNDER_REVIEW) });
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    expect(await screen.findByText(REVIEW_ES)).toBeTruthy();
    expect(screen.getByTestId("organizer-enroll-review")).toBeTruthy();
    // It invents no request: it says how to reach the team, with the address and the same 44 pt way to write.
    expect(screen.getByTestId("organizer-enroll-review-email").textContent).toBe("contacto@doneapp.events");
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Escribir a soporte" }));
    expect(open).toHaveBeenCalledWith("mailto:contacto@doneapp.events");
    open.mockRestore();
    expect(screen.queryByRole("button", { name: "Crear mi ficha de proveedor" })).toBeNull();
    // Neither the administrator's block nor a connection failure.
    expect(screen.queryByTestId("organizer-enroll-refused")).toBeNull();
    expect(screen.queryByText(/Revisa tu conexión/)).toBeNull();
    expect(closed.navigate).not.toHaveBeenCalled();
    expect(closed.manager.getState().session?.roles).toEqual(["PLANNER"]);
    expect(Object.keys(localStorage).filter((key) => key.includes("enroll-refused"))).toHaveLength(0);
    cleanup();
    // Back on the list in the same app session: still the notice, not the offer again, and Identity is not asked on every visit.
    const sameSession = signedIn(["PLANNER"]);
    expect(await screen.findByTestId("organizer-enroll-review")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Crear mi ficha de proveedor" })).toBeNull();
    expect(sameSession.calls.filter((call) => call.path === "/identity/users/me/provider-enrollment")).toHaveLength(0);
    cleanup();
    // A fresh app start, once an administrator approved or the switch opened: the button is back and the enrollment goes through.
    forgetOrganizerReviews();
    const reopened = signedIn(["PLANNER"], {
      "POST /identity/users/me/provider-enrollment": () => ({ roles: ["PLANNER", "PROVIDER"] }),
      "POST /identity/auth/refresh": () => tokens(["PLANNER", "PROVIDER"], "n".repeat(40))
    });
    expect(screen.queryByTestId("organizer-enroll-refused")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    await waitFor(() => expect(reopened.navigate).toHaveBeenCalledWith("/portal/alta"));
  });

  it("the review is recognised by its stable code too, even if a proxy rewrites the problem type", async () => {
    signedIn(["PLANNER"], { "POST /identity/users/me/provider-enrollment": () => new HttpFailure(403, { title: "Forbidden", status: 403, code: "PROVIDER_ENROLLMENT_CLOSED" }) });
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    expect(await screen.findByText(REVIEW_ES)).toBeTruthy();
    expect(Object.keys(localStorage).filter((key) => key.includes("enroll-refused"))).toHaveLength(0);
  });

  it("a suspended account (Identity's 403 account-suspended) is signed out and sent to sign in; nothing is remembered on the device", async () => {
    const suspended = signedIn(["PLANNER"], { "POST /identity/users/me/provider-enrollment": () => new HttpFailure(403, SUSPENDED) }, 900, true);
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    await waitFor(() => expect(routerCalls).toContainEqual({ method: "replace", target: "/login?returnTo=%2Fcelebraciones" }));
    expect(suspended.navigate).not.toHaveBeenCalled();
    expect(await screen.findByText("formulario de inicio de sesión")).toBeTruthy();
    expect(screen.queryByTestId("organizer-enroll-refused")).toBeNull();
    expect(Object.keys(localStorage).filter((key) => key.includes("enroll-refused"))).toHaveLength(0);
  });

  it("a 403 that is not Identity's (a gateway rule, no problem type) is a retryable failure, never remembered", async () => {
    const { calls } = signedIn(["PLANNER"], { "POST /identity/users/me/provider-enrollment": () => new HttpFailure(403, { title: "Forbidden" }) });
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    expect(await screen.findByText("No pudimos activar tu ficha de proveedor. Revisa tu conexión e inténtalo de nuevo.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Crear mi ficha de proveedor" })).toBeTruthy();
    expect(Object.keys(localStorage).filter((key) => key.includes("enroll-refused"))).toHaveLength(0);
    expect(calls.filter((call) => call.path === "/identity/users/me/provider-enrollment")).toHaveLength(1);
  });

  it("a failed enrollment says so, keeps the account as it was and does not leave the screen", async () => {
    const { manager, navigate } = signedIn(["PLANNER"], { "POST /identity/users/me/provider-enrollment": () => new HttpFailure(503, { title: "Unavailable" }) });
    fireEvent.click(await screen.findByRole("button", { name: "Crear mi ficha de proveedor" }));
    expect(await screen.findByText("No pudimos activar tu ficha de proveedor. Revisa tu conexión e inténtalo de nuevo.")).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    expect(manager.getState().session?.roles).toEqual(["PLANNER"]);
    expect(screen.getByRole("button", { name: "Crear mi ficha de proveedor" })).toBeTruthy();
  });

  it("a host and a provider see nothing", async () => {
    for (const roles of [["HOST"], ["PROVIDER"]] as Role[][]) {
      const { calls } = signedIn(roles);
      await waitFor(() => expect(screen.queryByTestId("organizer-enroll-card")).toBeNull());
      expect(screen.queryByTestId("organizer-portal-card")).toBeNull();
      expect(calls).toHaveLength(0);
    }
  });
});

describe("P1 · the organizer's provider profile", () => {
  const created = { id: "11111111-2222-4333-8444-555555555555", ownerId: "u-org", slug: "bodas-x", name: "Bodas Illimani", status: "DRAFT", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz" };
  const portal = (): ReturnType<typeof fakeClient> => fakeClient({ "GET /providers/mine": () => ({ items: [] }), "POST /providers": () => created });

  it("is filed under «Organizadores de eventos» (WEDDING_PLANNER) and says so", async () => {
    const { client, calls } = portal();
    const done = vi.fn();
    renderApp(<OnboardingScreen onDone={done} />, client, { userId: "u-org", roles: ["PLANNER", "PROVIDER"], organizationIds: [] });
    expect(await screen.findByText("Categoría: Organizadores de eventos")).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Nombre del negocio"), { target: { value: "Bodas Illimani" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Crear mi ficha" })[0]!);
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(calls.find((call) => call.path === "/providers" && call.method === "POST")?.body).toEqual({ name: "Bodas Illimani", categoryCode: "WEDDING_PLANNER" });
  });

  it("a provider that is not an organizer keeps the usual sign-up, without a category", async () => {
    const { client, calls } = portal();
    const done = vi.fn();
    renderApp(<OnboardingScreen onDone={done} />, client, { userId: "u-pro", roles: ["PROVIDER"], organizationIds: [] });
    fireEvent.change(await screen.findByLabelText("Nombre del negocio"), { target: { value: "Fotos Sucre" } });
    expect(screen.queryByText("Categoría: Organizadores de eventos")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Crear mi ficha" })[0]!);
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(calls.find((call) => call.path === "/providers" && call.method === "POST")?.body).toEqual({ name: "Fotos Sucre" });
  });
});

describe("P1 · «Eventos de mis clientes» from the portal home", () => {
  const provider = { id: "11111111-2222-4333-8444-555555555555", ownerId: "u-org", slug: "bodas-x", name: "Bodas Illimani", status: "DRAFT", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz" };
  const handlers: Record<string, Handler> = { "GET /providers/mine": () => ({ items: [provider] }), [`GET /providers/${provider.id}`]: () => provider, [`GET /providers/${provider.id}/listings`]: () => ({ items: [] }), [`GET /providers/${provider.id}/metrics`]: () => ({ totals: { impressions: 0, clicks: 0, validLeads: 0, invalidLeads: 0 }, days: [] }) };

  it("an organizer sees its clients' events on the portal home and opens them", async () => {
    const { client } = fakeClient(handlers);
    renderApp(<OverviewScreen />, client, { userId: "u-org", roles: ["PLANNER", "PROVIDER"], organizationIds: [] });
    expect(await screen.findByRole("heading", { name: "Eventos de mis clientes" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver eventos de mis clientes" }));
    expect(routerCalls).toContainEqual({ method: "push", target: "/celebraciones" });
  });

  it("a provider that is not an organizer does not see it", async () => {
    const { client } = fakeClient(handlers);
    renderApp(<OverviewScreen />, client, { userId: "u-org", roles: ["PROVIDER"], organizationIds: [] });
    expect(await screen.findByText("Tu ficha")).toBeTruthy();
    expect(screen.queryByTestId("client-events")).toBeNull();
  });
});
