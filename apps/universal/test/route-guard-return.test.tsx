import { act, render, screen } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore, sessionFromTokens } from "@rsvp/auth";
import { RouteGuard } from "../src/auth/route-guard";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { resetRouter, setLocation } from "./stubs/expo-router";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { fakeClient } from "./support";

/**
 * A session that ends while a host screen is open (found in the P2 review of FE #282, «Pedir cotización»): the guard sends the person to sign in
 * carrying the screen they were on. While that redirect navigates, the router reports a transitional location ("/" with no params) and the guard
 * renders again; that second render used to win, so sign-in brought the person to their home instead of back to the form (and its kept draft).
 */

const b64 = (value: object): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST"], organizationIds: [], exp: 4102444800 })}.x`;
const QUOTE = "/evento/proveedores/foto-andina/cotizar";

function signedIn(): SessionManager {
  const { client } = fakeClient({});
  const manager = new SessionManager(createMemorySessionStore(sessionFromTokens({ accessToken: jwt, refreshToken: "r".repeat(40), expiresIn: 900 })), new IdentityClient(client));
  const runtime: AppRuntime = { manager, client, identityClient: client };
  render(<AppProviders runtime={runtime} locale="es-BO" queryClient={new QueryClient()}><RouteGuard group="host"><p>formulario</p></RouteGuard></AppProviders>);
  return manager;
}

beforeEach(() => { resetRouter(); resetSecureStore(); });

describe("RouteGuard · the way back after a session ends", () => {
  it("keeps the screen the person was on (nested dynamic route and its celebration) through the transitional location of the redirect", async () => {
    setLocation(QUOTE, { slug: "foto-andina", c: "c-1" });
    const manager = signedIn();
    expect(await screen.findByText("formulario")).toBeTruthy();
    // The API client could not refresh: it clears the session (what tokenStore.clear does on a final 401).
    await act(async () => { await manager.tokenStore.clear(); });
    const expected = `redirect:/login?returnTo=${encodeURIComponent(`${QUOTE}?c=c-1`)}`;
    expect(screen.getByText(expected)).toBeTruthy();
    // The redirect starts navigating: the router now says "/" with no params and the guard renders again. The way back must not change.
    setLocation("/", {});
    await act(async () => { await manager.tokenStore.clear(); });
    expect(screen.getByText(expected)).toBeTruthy();
    expect(screen.queryByText("redirect:/login?returnTo=%2F")).toBeNull();
  });

  it("a later sign-out starts from the screen open at that moment, not from an earlier one", async () => {
    setLocation("/invitados", { c: "c-1" });
    const manager = signedIn();
    expect(await screen.findByText("formulario")).toBeTruthy();
    await act(async () => { await manager.tokenStore.clear(); });
    expect(screen.getByText(`redirect:/login?returnTo=${encodeURIComponent("/invitados?c=c-1")}`)).toBeTruthy();
  });
});
