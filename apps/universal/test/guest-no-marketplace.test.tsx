import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MARKETPLACE_THUMBS } from "@rsvp/query-hooks";
import { resetRouter, setSearchParams } from "expo-router";
import OldGuestMarketplaceRoute from "../app/(guest)/c/[slug]/proveedores";
import { MARKETPLACE_THUMB_ART } from "../src/guest/marketplace-art";
import { InvitationScreen, Misconfigured } from "../src/guest/invitation-screen";
import { decideNavigation } from "../src/guest/invitation-web-model";
import { forgetMarketplaceOrigin } from "../src/guest/marketplace-origin";
import { PartnerScreen, QuoteScreen } from "../src/partner/partner-screens";
import { resetWebViews, webViews } from "./stubs/react-native-webview";
import { GUEST, fakeClient, renderApp, type Handler } from "./support";
import { openThroughPicker, w5ProviderRoutes } from "./w5-support";

/**
 * P3 · «Fuera de la invitación». Owner's decision (2026-12-01): providers are for the host; the guest does not see a marketplace in the invitation.
 * Guests still see providers' products inside the gift list (covered by the gift suites, untouched here). Every test below sets the OLD switch on
 * (EXPO_PUBLIC_GUEST_MARKETPLACE=on) and gives the catalogue providers, the exact conditions under which the guest used to get the entry: it must not come back.
 */
const SLUG = "ana-y-luis";
const CELEBRATION_ID = "0b7e7c3a-5d2f-4c1e-9a8b-2f6d4e1c3a90";
const SITE = "https://site.test";
const PROVIDER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const L3 = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a03";

const card = (listingId: string, over: Record<string, unknown> = {}) => ({
  listingId, providerId: PROVIDER, providerSlug: "dulce-sol", providerName: "Dulce Sol", name: "Torta de bodas", category: "CATERING", city: "La Paz", department: "La Paz", verified: true,
  summary: "Torta de tres pisos", priceFrom: { amountMinor: 120000, currency: "BOB" }, ...over
});
/** A catalogue with providers to offer: what used to turn the guest's entry on. */
function world(extra: Readonly<Record<string, Handler>> = {}) {
  return fakeClient({
    [`GET /celebrations/public/${SLUG}`]: () => ({ celebrationId: CELEBRATION_ID, slug: SLUG, content: { title: "Ana y Luis", city: "La Paz" }, eventType: { code: "WEDDING" } }),
    "GET /providers/categories": () => ({ items: [{ code: "VENUE", slug: "salones", name: "Salones", order: 1, count: 3 }] }),
    "GET /providers": () => ({ items: [card(L3)], total: 1, page: 1, pageSize: 12 }),
    ...extra
  });
}
const catalogueCalls = (calls: readonly { readonly path: string }[]) => calls.filter((call) => call.path.startsWith("/providers"));

beforeEach(() => { vi.stubEnv("EXPO_PUBLIC_GUEST_MARKETPLACE", "on"); vi.stubEnv("EXPO_PUBLIC_SITE_URL", SITE); forgetMarketplaceOrigin(); resetWebViews(); resetRouter(); });
afterEach(() => { vi.unstubAllEnvs(); });

describe("la dirección vieja /c/{slug}/proveedores lleva a la invitación", () => {
  it("la ruta estática sigue existiendo (si no, [section] respondería «no encontrado») y redirige a /c/{slug}", () => {
    expect(readdirSync(resolve(__dirname, "../app/(guest)/c/[slug]"))).toContain("proveedores.tsx");
    setSearchParams({ slug: SLUG });
    expect(render(<OldGuestMarketplaceRoute />).container.textContent).toBe(`redirect:/c/${SLUG}`);
  });
  it("codifica el slug y, sin slug, va al inicio en vez de a una dirección rota", () => {
    setSearchParams({ slug: "ana y luis" });
    expect(render(<OldGuestMarketplaceRoute />).container.textContent).toBe("redirect:/c/ana%20y%20luis");
    resetRouter();
    expect(render(<OldGuestMarketplaceRoute />).container.textContent).toBe("redirect:/");
  });
  it("no queda pantalla de marketplace del invitado en la app", () => {
    expect(readdirSync(resolve(__dirname, "../src/guest"))).not.toContain("marketplace-screen.tsx");
    expect(readFileSync(resolve(__dirname, "../app/(guest)/c/[slug]/proveedores.tsx"), "utf8")).not.toMatch(/Marketplace(Screen|Entry)/);
  });
});

describe("la invitación no ofrece proveedores al invitado (aunque la bandera vieja esté encendida y haya proveedores)", () => {
  it("cargando: solo «Ver regalos», sin acceso a proveedores y sin preguntar al catálogo", () => {
    const { client, calls } = world();
    renderApp(<InvitationScreen slug={SLUG} onNavigate={vi.fn()} />, client, GUEST);
    expect(screen.getByTestId("invitation-loading")).toBeTruthy();
    expect(screen.getByTestId("invitation-gifts")).toBeTruthy();
    expect(screen.queryByTestId("invitation-providers")).toBeNull();
    expect(catalogueCalls(calls)).toEqual([]);
  });
  it("sin conexión: «Ver regalos» sigue, proveedores no", async () => {
    const { client, calls } = world();
    renderApp(<InvitationScreen slug={SLUG} onNavigate={vi.fn()} />, client, GUEST);
    act(() => { webViews.current?.onError?.(); });
    expect(await screen.findByTestId("invitation-gifts")).toBeTruthy();
    expect(screen.queryByTestId("invitation-providers")).toBeNull();
    expect(screen.queryByText("Proveedores para mi evento")).toBeNull();
    expect(catalogueCalls(calls)).toEqual([]);
  });
  it("despliegue mal configurado: «Ver regalos» sigue, proveedores no", () => {
    const { client, calls } = world();
    renderApp(<Misconfigured slug={SLUG} onNavigate={vi.fn()} />, client, GUEST);
    expect(screen.getByTestId("invitation-gifts")).toBeTruthy();
    expect(screen.queryByTestId("invitation-providers")).toBeNull();
    expect(catalogueCalls(calls)).toEqual([]);
  });
  it("«Ver regalos» lleva a la lista de regalos, donde siguen los productos de proveedores", () => {
    const { client } = world();
    const onNavigate = vi.fn();
    renderApp(<Misconfigured slug={SLUG} onNavigate={onNavigate} />, client, GUEST);
    fireEvent.click(screen.getByTestId("invitation-gifts"));
    expect(onNavigate).toHaveBeenCalledWith(`/c/${SLUG}/regalos`);
  });
});

describe("la vista web de la invitación y la dirección vieja", () => {
  it("/c/{slug}/proveedores se queda en la vista web (el sitio la redirige a la portada): nunca abre una pantalla de la app ni el navegador", () => {
    const { client } = world();
    const onNavigate = vi.fn();
    const openUrl = vi.fn();
    renderApp(<InvitationScreen slug={SLUG} onNavigate={onNavigate} openUrl={openUrl} />, client, GUEST);
    const ask = webViews.current?.onShouldStartLoadWithRequest;
    expect(ask?.({ url: `${SITE}/c/${SLUG}/proveedores?categoria=catering&lang=es-BO`, isTopFrame: true })).toBe(true);
    expect(onNavigate).not.toHaveBeenCalled();
    expect(openUrl).not.toHaveBeenCalled();
    expect(decideNavigation(`${SITE}/c/${SLUG}/proveedores`, { origin: SITE, slug: SLUG })).toEqual({ kind: "allow" });
  });
  it("negativo: la de otra celebración sale al navegador, como cualquier otra página ajena a esta invitación", () => {
    expect(decideNavigation(`${SITE}/c/otra-boda/proveedores`, { origin: SITE, slug: SLUG }).kind).toBe("external");
  });
});

describe("arte de las categorías (se conserva para la pantalla del anfitrión, P2)", () => {
  it("las 20 categorías tienen arte en claro y oscuro, y cada copia es idéntica a su fuente en seo-web", () => {
    expect(MARKETPLACE_THUMBS).toHaveLength(20);
    const source = resolve(__dirname, "../../seo-web/public/marketplace/v1");
    for (const slug of MARKETPLACE_THUMBS) {
      for (const theme of ["light", "dark"] as const) {
        expect(MARKETPLACE_THUMB_ART[slug][theme], `${slug}/${theme}`).toBeTruthy();
        const copy = readFileSync(resolve(__dirname, `../assets/marketplace/v1/${slug}-${theme}-176.webp`));
        expect(copy.equals(readFileSync(join(source, `${slug}-${theme}-176.webp`))), `${slug}-${theme} drifted from seo-web`).toBe(true);
      }
    }
    expect(readdirSync(resolve(__dirname, "../assets/marketplace/v1"))).toHaveLength(40);
  });
});

describe("ficha del proveedor: el origen guardado sigue funcionando para quien lo registre", () => {
  const providerWorld = (extra: Readonly<Record<string, Handler>> = {}) => fakeClient({
    "GET /providers": () => ({ items: [card(L3, { destinations: ["WHATSAPP"], coverage: ["la-paz"] })], total: 1, page: 1, pageSize: 12 }),
    [`GET /listings/${L3}`]: () => ({ id: L3, providerId: PROVIDER }),
    [`GET /providers/${PROVIDER}`]: () => ({ id: PROVIDER, name: "Dulce Sol", currency: "BOB", timeZone: "America/La_Paz", status: "VERIFIED" }),
    "GET /providers/categories": () => ({ items: [{ code: "CATERING", name: "Catering" }] }),
    [`POST /providers/${PROVIDER}/quotes`]: () => ({ id: "11111111-2222-4333-8444-555555555555", disclaimer: "DOne no presta el servicio." }),
    ...extra
  });

  it("la ficha ofrece volver a la invitación de donde vino el invitado, y «Pedir cotización» queda fijo abajo", async () => {
    const { rememberMarketplaceOrigin } = await import("../src/guest/marketplace-origin");
    rememberMarketplaceOrigin({ celebrationId: CELEBRATION_ID, eventType: "WEDDING", slug: SLUG });
    const { client } = providerWorld();
    const onNavigate = vi.fn();
    renderApp(<PartnerScreen slug="dulce-sol" onNavigate={onNavigate} />, client, GUEST);
    const quote = await screen.findByTestId("partner-quote");
    expect(quote.closest('[aria-label="Acciones"]')).toBeTruthy();
    fireEvent.click(screen.getByText("Volver a la invitación"));
    expect(onNavigate).toHaveBeenCalledWith(`/c/${SLUG}`);
  });

  it("negativo: sin origen (se abrió desde el directorio) no hay enlace de regreso", async () => {
    const { client } = providerWorld();
    renderApp(<PartnerScreen slug="dulce-sol" onNavigate={vi.fn()} />, client, GUEST);
    await screen.findByTestId("partner-quote");
    expect(screen.queryByText("Volver a la invitación")).toBeNull();
  });

  it("los contactos cuentan como de la pestaña: surface CELEBRATION_SITE y la celebración, nunca un invitado", async () => {
    const { rememberMarketplaceOrigin } = await import("../src/guest/marketplace-origin");
    rememberMarketplaceOrigin({ celebrationId: CELEBRATION_ID, eventType: "WEDDING", slug: SLUG });
    const open = vi.spyOn(await import("react-native").then((module) => module.Linking), "openURL").mockResolvedValue(true);
    const { client } = providerWorld(w5ProviderRoutes("dulce-sol", "Dulce Sol", { messageCase: "PROVIDER_INBOUND_GENERAL" }));
    renderApp(<PartnerScreen slug="dulce-sol" onNavigate={vi.fn()} />, client, GUEST);
    // W5-2: the provider's messages first; then /r with the tab's celebration (and its public slug, so /r can name it), never a guest.
    await openThroughPicker(await screen.findByTestId("contact-WHATSAPP"));
    const url = new URL(String(open.mock.calls[0]?.[0]));
    expect(url.pathname).toBe(`/r/${L3}`);
    expect(url.searchParams.get("surface")).toBe("CELEBRATION_SITE");
    expect(url.searchParams.get("celebrationId")).toBe(CELEBRATION_ID);
    expect(url.searchParams.get("celebrationSlug")).toBe(SLUG);
    expect(url.searchParams.get("messageCase")).toBe("PROVIDER_INBOUND_GENERAL");
    expect([...url.searchParams.keys()].some((key) => /guest|token/i.test(key))).toBe(false);
    open.mockRestore();
  });

  it("con un origen guardado, la pantalla de cotización abre sin enviar nada y el origen que usará el formulario es {CELEBRATION_SITE, celebrationId, eventType}", async () => {
    const { rememberMarketplaceOrigin } = await import("../src/guest/marketplace-origin");
    rememberMarketplaceOrigin({ celebrationId: CELEBRATION_ID, eventType: "WEDDING", slug: SLUG });
    const { client, calls } = providerWorld();
    renderApp(<QuoteScreen slug="dulce-sol" preselected={L3} onNavigate={vi.fn()} />, client, GUEST);
    await screen.findByTestId("quote-screen");
    // The origin is read when the form is sent; the form's own validation is covered by partner-mirror. Here: the helper the form uses.
    const { currentQuoteOrigin } = await import("../src/guest/marketplace-origin");
    expect(currentQuoteOrigin()).toEqual({ surface: "CELEBRATION_SITE", celebrationId: CELEBRATION_ID, eventType: "WEDDING" });
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("negativo: el origen vence a las 2 horas y nunca viene del futuro", async () => {
    const { rememberMarketplaceOrigin, currentQuoteOrigin } = await import("../src/guest/marketplace-origin");
    const now = 1_800_000_000_000;
    rememberMarketplaceOrigin({ celebrationId: CELEBRATION_ID, slug: SLUG }, now);
    expect(currentQuoteOrigin(now + 60_000)).toEqual({ surface: "CELEBRATION_SITE", celebrationId: CELEBRATION_ID });
    expect(currentQuoteOrigin(now + 2 * 60 * 60 * 1000 + 1)).toBeUndefined();
    expect(currentQuoteOrigin(now - 1)).toBeUndefined();
  });
});

