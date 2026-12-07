import { cleanup, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApiClient } from "@rsvp/api-client";
import { createContractMock, MOCK_VALID_TOKEN, type ContractMock } from "@rsvp/testing/contract-mock";
import { ILLUSTRATION_GROUPS, ILLUSTRATION_NAMES, ILLUSTRATION_PASTEL } from "@rsvp/ui";
import { ADMIN_ART } from "../src/admin/screen-art";
import { ADMIN_ROUTES, ADMIN_ACCOUNT_SCREENS, type AdminRoute } from "../src/admin/routes";
import { DashboardScreen } from "../src/admin/other-screens";
import { GuestRsvpScreen } from "../src/guest/rsvp-screen";
import { PORTAL_ART } from "../src/provider/screen-art";
import { PORTAL_ACCOUNT_SCREENS, PORTAL_ROUTES, type PortalRoute } from "../src/provider/routes";
import { QuotesScreen } from "../src/provider/quotes-screen";
import { writeLocal } from "../src/platform/local-store";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { ADMIN, fakeClient, GUEST, HOST, renderApp, type Handler } from "./support";

/**
 * C2 · Pablo (7-12): «en la mayoría de pantallas tengamos dibujitos minimalistas». Each guest, provider and administration screen
 * carries one drawing at its header (or its empty state), never two, never yellow, always decorative.
 */
const headerArt = (): string | null => document.querySelector('[data-testid="screen-art"] svg')?.getAttribute("data-illustration") ?? null;
const drawings = (): string[] => [...document.querySelectorAll("svg[data-illustration]")].map((svg) => svg.getAttribute("data-illustration") ?? "");

afterEach(() => { cleanup(); });

describe("C2 · one drawing per portal and administration screen", () => {
  it("every portal screen of the daily work has its drawing; «Mis mensajes» and the account keep their own design", () => {
    const expected = (Object.keys(PORTAL_ROUTES) as PortalRoute[]).filter((route) => route !== "messages" && route !== "account" && route !== "onboarding" && !PORTAL_ACCOUNT_SCREENS.includes(route));
    for (const route of expected) expect(PORTAL_ART[route], route).toBeTruthy();
    expect(PORTAL_ART.messages).toBeUndefined();
  });

  it("every administration module has its drawing; the account keeps the shared design", () => {
    const expected = (Object.keys(ADMIN_ROUTES) as AdminRoute[]).filter((route) => route !== "account" && !ADMIN_ACCOUNT_SCREENS.includes(route));
    for (const route of expected) expect(ADMIN_ART[route], route).toBeTruthy();
  });

  it("only known drawings, none of the host group (its scenes are C1's) and never yellow", () => {
    for (const name of [...Object.values(PORTAL_ART), ...Object.values(ADMIN_ART)]) {
      expect(ILLUSTRATION_NAMES).toContain(name);
      expect(ILLUSTRATION_GROUPS[name]).not.toBe("host");
      expect(ILLUSTRATION_PASTEL[ILLUSTRATION_GROUPS[name]]).not.toBe("yellow");
    }
  });
});

describe("C2 · the drawing is on the screen, decorative, and gives way to an empty state", () => {
  const PID = "4f0f2d3d-0000-4000-8000-0000000000bb";
  const profile = { id: PID, slug: "dulce-sol", name: "Dulce Sol", status: "VERIFIED", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz", version: 1, ownerId: "u-host" };
  const summary = { id: "q0", providerId: PID, status: "REQUESTED", eventDate: "2027-03-20", guestCount: 80, budget: null, eventCity: "sacaba", listingIds: [], createdAt: "2026-12-01T10:00:00Z" };
  const portal = (quotes: unknown[]): Record<string, Handler> => ({ [`GET /providers/${PID}`]: () => profile, [`GET /providers/${PID}/quotes`]: () => ({ items: quotes, nextCursor: null }) });
  beforeEach(async () => { resetSecureStore(); await writeLocal("rsvp.provider.u-host", PID); });

  it("provider · Cotizaciones shows the receipt drawing beside its title, out of the reading and focus order", async () => {
    renderApp(<QuotesScreen />, fakeClient(portal([summary])).client, HOST);
    await screen.findByTestId("quote-q0");
    expect(headerArt()).toBe("quoteNote");
    const art = document.querySelector('[data-testid="screen-art"]') as HTMLElement;
    expect(art.getAttribute("aria-hidden")).toBe("true");
    expect(art.querySelector("[tabindex], button, a")).toBeNull();
    const result = await axe.run(art);
    expect(result.violations).toEqual([]);
  });

  it("provider · with no quotes yet, the empty state's drawing is the only one", async () => {
    renderApp(<QuotesScreen />, fakeClient(portal([])).client, HOST);
    await screen.findByText("Aún no tienes cotizaciones");
    await waitFor(() => expect(headerArt()).toBeNull());
    expect(drawings()).toHaveLength(1);
  });

  it("admin · Resumen shows the panel drawing", async () => {
    renderApp(<DashboardScreen onNavigate={() => undefined} />, fakeClient({}).client, ADMIN);
    await waitFor(() => expect(headerArt()).toBe("adminPanel"));
    expect(drawings().filter((name) => name === "adminPanel")).toHaveLength(1);
  });
});

describe("C2 · the guest answers with the reply drawing at the top of the sheet", () => {
  const NOW = new Date("2026-12-04T12:00:00Z");
  const anonymous = { getAccessToken: async () => null, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined };
  const clientFor = (mock: ContractMock) => createApiClient({ baseUrl: "http://gw.test", fetchFn: mock.fetch, tokenStore: anonymous, refreshSession: { refresh: async () => { throw new Error("none"); } } });

  it("first answer: «rsvpAnswer», decorative, and only one drawing", async () => {
    const mock = createContractMock({ now: () => NOW });
    mock.addGuest({ name: "Marta Quispe", allowedCompanions: 2, token: MOCK_VALID_TOKEN });
    renderApp(<GuestRsvpScreen slug={mock.slug} token={MOCK_VALID_TOKEN} />, clientFor(mock), GUEST);
    await screen.findByTestId("rsvp-submit");
    expect(headerArt()).toBe("rsvpAnswer");
    expect(drawings()).toEqual(["rsvpAnswer"]);
  });

  it("negative: a link that does not work shows the broken chain and no reply drawing", async () => {
    const mock = createContractMock({ now: () => NOW });
    renderApp(<GuestRsvpScreen slug={mock.slug} token="tok-that-does-not-exist" />, clientFor(mock), GUEST);
    await waitFor(() => expect(drawings()).toContain("linkExpired"));
    expect(headerArt()).toBeNull();
  });
});
