import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore, sessionFromTokens, type Role } from "@rsvp/auth";
import { OrganizerProviderCard } from "../src/host/organizer-provider-card";
import { OnboardingScreen, OverviewScreen } from "../src/provider/overview-screen";
import { resetRouter, routerCalls } from "./stubs/expo-router";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { fakeClient, HttpFailure, renderApp, type Handler } from "./support";

/**
 * P1 · «Organizador = proveedor» in the app: the way back to the portal for an organizer, the offer to an organizer created before
 * Identity 2.6.0 (PLANNER only) and the sign-up of the organizer's provider profile in «Organizadores de eventos».
 */
const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (roles: Role[]): string => `${b64({ alg: "RS256" })}.${b64({ sub: "user-1", roles, organizationIds: [], exp: Math.floor(Date.now() / 1000) + 900 })}.sig`;
const tokens = (roles: Role[], refresh = "r".repeat(40)) => ({ accessToken: jwt(roles), refreshToken: refresh, tokenType: "Bearer", expiresIn: 900 });

function signedIn(roles: Role[], handlers: Record<string, Handler> = {}) {
  const { client, calls } = fakeClient(handlers);
  const manager = new SessionManager(createMemorySessionStore(sessionFromTokens(tokens(roles))), new IdentityClient(client));
  const runtime: AppRuntime = { manager, client, identityClient: client };
  const navigate = vi.fn();
  render(<AppProviders runtime={runtime} locale="es-BO" queryClient={new QueryClient()}><OrganizerProviderCard onNavigate={navigate} /></AppProviders>);
  return { manager, calls, navigate };
}

beforeEach(() => { resetSecureStore(); localStorage.clear(); resetRouter(); });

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
