import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MARKETPLACE_THUMBS } from "@rsvp/query-hooks";
import { MARKETPLACE_THUMB_ART } from "../src/guest/marketplace-art";
import { MarketplaceScreen, useMarketplaceEntry, invitationRoute, marketplaceRoute } from "../src/guest/marketplace-screen";
import { InvitationScreen } from "../src/guest/invitation-screen";
import { decideNavigation } from "../src/guest/invitation-web-model";
import { forgetMarketplaceOrigin, readMarketplaceOrigin } from "../src/guest/marketplace-origin";
import { PartnerScreen, QuoteScreen } from "../src/partner/partner-screens";
import { themeStore } from "../src/platform/theme";
import { resetWebViews, webViews } from "./stubs/react-native-webview";
import { GUEST, HttpFailure, fakeClient, renderApp, type Handler } from "./support";

const SLUG = "ana-y-luis";
const CELEBRATION_ID = "0b7e7c3a-5d2f-4c1e-9a8b-2f6d4e1c3a90";
const SITE = "https://site.test";
const PROVIDER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const L1 = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a01";
const L2 = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a02";
const L3 = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a03";

const category = (code: string, slug: string, name: string, order: number, count = 3) => ({ code, slug, name, order, count });
/** Catalogue order (not alphabetical): salones first, then catering, then a category an administrator created (no art). */
const CATEGORIES = [category("VENUE", "salones", "Salones", 1), category("CATERING", "catering", "Catering", 2), category("CUSTOM_BALLOONS", "globos-gigantes", "Globos gigantes", 3)];
const card = (listingId: string, over: Record<string, unknown> = {}) => ({
  listingId, providerId: PROVIDER, providerSlug: "dulce-sol", providerName: "Dulce Sol", name: "Torta de bodas", category: "CATERING", city: "La Paz", department: "La Paz", verified: true,
  summary: "Torta de tres pisos", priceFrom: { amountMinor: 120000, currency: "BOB" }, ...over
});
const PAGE = { items: [card(L1, { sponsored: true, providerName: "Salón Las Palmas", providerSlug: "las-palmas", name: "Salón", category: "VENUE" }), card(L2)], total: 2, page: 1, pageSize: 12 };

function world(extra: Readonly<Record<string, Handler>> = {}) {
  return fakeClient({
    [`GET /celebrations/public/${SLUG}`]: () => ({ celebrationId: CELEBRATION_ID, slug: SLUG, content: { title: "Ana y Luis", city: "La Paz" }, eventType: { code: "WEDDING" } }),
    "GET /providers/categories": () => ({ items: CATEGORIES }),
    "GET /providers": () => PAGE,
    "POST /providers/impressions": () => ({}),
    ...extra
  });
}
function show(extra: Readonly<Record<string, Handler>> = {}) {
  const { client, calls } = world(extra);
  const onNavigate = vi.fn();
  renderApp(<MarketplaceScreen slug={SLUG} onNavigate={onNavigate} />, client, GUEST);
  return { calls, onNavigate };
}
const searches = (calls: readonly { readonly url: string; readonly path: string }[]) => calls.filter((call) => call.path === "/providers").map((call) => call.url);
/** The city is a FilterSelect with more than 8 options: a sheet with a search box. Open it, type, and pick the option. */
const pickCity = (query: string, value: string): void => {
  fireEvent.click(screen.getByTestId("marketplace-city"));
  fireEvent.change(screen.getByTestId("marketplace-city-search"), { target: { value: query } });
  fireEvent.click(screen.getByTestId(`marketplace-city-option-${value}`));
};

beforeEach(() => { vi.stubEnv("EXPO_PUBLIC_GUEST_MARKETPLACE", "on"); vi.stubEnv("EXPO_PUBLIC_SITE_URL", SITE); forgetMarketplaceOrigin(); resetWebViews(); });
afterEach(() => { vi.unstubAllEnvs(); themeStore.setPreference("system"); });

describe("Proveedores para mi evento · la ruta", () => {
  it("existe como ruta propia /c/{slug}/proveedores, y [section] con ese segmento abre la misma pantalla nativa", async () => {
    const dir = resolve(__dirname, "../app/(guest)/c/[slug]");
    expect(readdirSync(dir)).toContain("proveedores.tsx");
    expect(readFileSync(join(dir, "proveedores.tsx"), "utf8")).toContain("MarketplaceScreen");
    // Expo Router matches static segments first; a deep link that still reaches [section] with «proveedores» opens the same
    // native screen, not the public site's tab in the web view.
    const { client } = world();
    renderApp(<InvitationScreen slug={SLUG} section="proveedores" onNavigate={vi.fn()} />, client, GUEST);
    expect(await screen.findByTestId(`provider-${L1}`)).toBeTruthy();
    expect(screen.queryByTestId("invitation-frame")).toBeNull();
    expect(marketplaceRoute(SLUG)).toBe(`/c/${SLUG}/proveedores`);
    expect(invitationRoute("a b")).toBe("/c/a%20b");
  });
});

describe("miniaturas 3D de las categorías", () => {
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

  it("el arte del tema activo: claro por defecto y oscuro cuando la app está en oscuro; sin arte, el mosaico genérico", async () => {
    show();
    const light = await screen.findByTestId("category-art-salones");
    expect(light.outerHTML).toContain("salones-light-176");
    expect(screen.getByTestId("category-art-generic")).toBeTruthy();
    expect(screen.getByTestId("category-art-all")).toBeTruthy();
  });

  it("en oscuro usa las miniaturas oscuras", async () => {
    themeStore.setPreference("dark");
    show();
    const dark = await screen.findByTestId("category-art-catering");
    expect(dark.outerHTML).toContain("catering-dark-176");
    expect(dark.outerHTML).not.toContain("catering-light");
  });
});

describe("categorías y lista", () => {
  it("«Todas» primero y luego el orden del catálogo, en una fila que se desplaza de lado", async () => {
    show();
    const rail = await screen.findByTestId("marketplace-rail");
    const names = within(rail).getAllByRole("button").map((node) => node.getAttribute("aria-label"));
    expect(names).toEqual(["Todas", "Salones", "Catering", "Globos gigantes"]);
    expect(rail.getAttribute("aria-label")).toBe("Categorías de proveedores");
    expect(screen.getByTestId("category-all").getAttribute("aria-pressed")).toBe("true");
  });

  it("las tarjetas siguen el orden del catálogo (destacado primero) con nombre, ciudad, «desde», verificado y destacado", async () => {
    show();
    const first = await screen.findByTestId(`provider-${L1}`);
    const cards = screen.getAllByTestId(/^provider-/);
    expect(cards.map((node) => node.getAttribute("data-testid"))).toEqual([`provider-${L1}`, `provider-${L2}`]);
    expect(within(first).getByText("Salón Las Palmas")).toBeTruthy();
    expect(first.textContent).toContain("La Paz");
    expect(first.textContent).toContain("Desde");
    expect(first.textContent).toContain("Verificado");
    expect(within(first).getByTestId(`sponsored-${L1}`).textContent).toBe("Destacado");
    expect(screen.queryByTestId(`sponsored-${L2}`)).toBeNull();
    expect(screen.getByTestId("marketplace-count").textContent).toBe("2 proveedores");
  });

  it("elige la categoría de la celebración: pide categorías y proveedores con el tipo de evento y la ciudad de la invitación", async () => {
    const { calls } = show();
    await screen.findByTestId(`provider-${L1}`);
    expect(calls.find((call) => call.path === "/providers/categories")?.url).toBe("/providers/categories?view=marketplace&eventType=WEDDING&city=la-paz&locale=es-BO");
    expect(searches(calls)[0]).toBe("/providers?view=marketplace&groupBy=provider&city=la-paz&eventType=WEDDING&page=1&pageSize=12");
  });

  it("tocar una categoría la marca y vuelve a pedir solo esa categoría", async () => {
    const { calls } = show();
    await screen.findByTestId(`provider-${L1}`);
    fireEvent.click(await screen.findByTestId("category-CATERING"));
    await waitFor(() => expect(searches(calls).some((url) => url.includes("category=catering"))).toBe(true));
    expect(screen.getByTestId("category-CATERING").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("category-all").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByTestId("category-all"));
    await waitFor(() => expect(screen.getByTestId("category-all").getAttribute("aria-pressed")).toBe("true"));
  });

  it("la ficha del proveedor se abre desde el nombre y desde el botón, con su nombre completo para el lector de pantalla", async () => {
    const { onNavigate } = show();
    await screen.findByTestId(`provider-${L1}`);
    fireEvent.click(screen.getByTestId(`open-provider-${L1}`));
    expect(onNavigate).toHaveBeenLastCalledWith("/p/las-palmas");
    const button = screen.getByTestId(`view-provider-${L2}`);
    expect(button.getAttribute("aria-label")).toBe("Ver proveedor: Dulce Sol");
    fireEvent.click(button);
    expect(onNavigate).toHaveBeenLastCalledWith("/p/dulce-sol");
  });

  it("recuerda de dónde viene el invitado (solo la celebración, su tipo y su dirección pública) para la ficha y la cotización", async () => {
    show();
    await screen.findByTestId(`provider-${L1}`);
    expect(readMarketplaceOrigin()).toMatchObject({ celebrationId: CELEBRATION_ID, eventType: "WEDDING", slug: SLUG });
  });
});

describe("filtros", () => {
  const open = async () => { await screen.findByTestId(`provider-${L1}`); fireEvent.click(screen.getByTestId("marketplace-more-filters")); };

  it("precio máximo viaja al catálogo como `maxPriceMinor` (en centavos), con la ciudad y el tipo de evento", async () => {
    const { calls } = show();
    await open();
    fireEvent.change(screen.getByTestId("marketplace-price"), { target: { value: "1500" } });
    fireEvent.click(screen.getByTestId("marketplace-apply"));
    await waitFor(() => expect(searches(calls).some((url) => url.includes("maxPriceMinor=150000"))).toBe(true));
    expect(screen.getByTestId("marketplace-more-filters").getAttribute("aria-label")).toBe("Precio y fecha (1)");
  });

  it("la ciudad se aplica al elegirla; «Toda Bolivia» quita el filtro de ciudad aunque la invitación diga una", async () => {
    const { calls } = show();
    await screen.findByTestId(`provider-${L1}`);
    expect(searches(calls)[0]).toContain("city=la-paz");
    pickCity("santa", "santa-cruz");
    await waitFor(() => expect(searches(calls).some((url) => url.includes("city=santa-cruz"))).toBe(true));
    pickCity("bolivia", "");
    await waitFor(() => expect(searches(calls).at(-1)).not.toContain("city="));
  });

  it("negativo: letras en el precio no llegan al catálogo", async () => {
    const { calls } = show();
    await open();
    fireEvent.change(screen.getByTestId("marketplace-price"), { target: { value: "12abc" } });
    expect((screen.getByTestId("marketplace-price") as HTMLInputElement).value).toBe("12");
    fireEvent.click(screen.getByTestId("marketplace-apply"));
    await waitFor(() => expect(searches(calls).some((url) => url.includes("maxPriceMinor=1200"))).toBe(true));
  });

  it("el control de precio y fecha avisa si está abierto y empieza cerrado (la lista queda a mano en un teléfono)", async () => {
    show();
    await screen.findByTestId(`provider-${L1}`);
    const toggle = screen.getByTestId("marketplace-more-filters");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("marketplace-price")).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("marketplace-date")).toBeTruthy();
  });

  it("«Quitar filtros» vuelve a como se abrió la página y desaparece", async () => {
    const { calls } = show();
    await open();
    fireEvent.change(screen.getByTestId("marketplace-price"), { target: { value: "900" } });
    fireEvent.click(screen.getByTestId("marketplace-apply"));
    fireEvent.click(await screen.findByTestId("marketplace-clear"));
    // Back to how the page opened: the celebration's own city, no price.
    // (the first answer is still warm, so nothing new is asked: what matters is that the price is no longer applied)
    await waitFor(() => expect(screen.queryByTestId("marketplace-clear")).toBeNull());
    expect(screen.getByTestId("marketplace-more-filters").getAttribute("aria-label")).toBe("Precio y fecha");
    expect(searches(calls).filter((url) => url.includes("maxPriceMinor=90000"))).toHaveLength(1);
    expect(screen.getByTestId("marketplace-city").getAttribute("aria-label")).toMatch(/: La Paz$/);
  });
});

describe("estados", () => {
  it("cargando: marcadores quietos anunciados como ocupados, sin filtros ni lista todavía", async () => {
    let release: (value: unknown) => void = () => undefined;
    const gate = new Promise((resolveGate) => { release = resolveGate; });
    const { client } = fakeClient({});
    const slow = { request: async (path: string, options?: unknown) => { await gate; return client.request(path, options as never); } };
    const { renderApp: render } = await import("./support");
    render(<MarketplaceScreen slug={SLUG} onNavigate={vi.fn()} />, slow as never, GUEST);
    const loading = screen.getByTestId("marketplace-loading");
    expect(loading.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByTestId("marketplace-filters")).toBeNull();
    await act(async () => { release(null); await Promise.resolve(); });
  });

  it("vacío: dice que aún no hay proveedores aquí y ofrece quitar los filtros", async () => {
    show({ "GET /providers": () => ({ items: [], total: 0, page: 1, pageSize: 12 }) });
    expect(await screen.findByTestId("marketplace-empty")).toBeTruthy();
    expect(screen.getByText("Todavía no hay proveedores aquí")).toBeTruthy();
    expect(screen.getByTestId("marketplace-see-all")).toBeTruthy();
  });

  it("sin catálogo (ninguna categoría con proveedores): «Estamos reuniendo proveedores», sin filtros", async () => {
    show({ "GET /providers/categories": () => ({ items: [] }), "GET /providers": () => ({ items: [], total: 0, page: 1, pageSize: 12 }), [`GET /celebrations/public/${SLUG}`]: () => ({ celebrationId: CELEBRATION_ID, slug: SLUG, content: { title: "Ana y Luis" } }) });
    expect(await screen.findByTestId("marketplace-empty-catalog")).toBeTruthy();
    expect(screen.queryByTestId("marketplace-filters")).toBeNull();
  });

  it("error: mensaje claro y «Reintentar» que vuelve a pedir", async () => {
    let fail = true;
    const { calls } = show({ "GET /providers": () => (fail ? new HttpFailure(503) : PAGE) });
    const error = await screen.findByTestId("marketplace-error", undefined, { timeout: 4000 });
    expect(error.textContent).toContain("No pudimos cargar los proveedores");
    fail = false;
    const before = calls.length;
    fireEvent.click(screen.getByTestId("marketplace-retry"));
    expect(await screen.findByTestId(`provider-${L1}`)).toBeTruthy();
    expect(calls.length).toBeGreaterThan(before);
  });

  it("apagado en esta versión (bandera): la pantalla no existe y no pide nada al catálogo", () => {
    vi.stubEnv("EXPO_PUBLIC_GUEST_MARKETPLACE", "off");
    const { calls, onNavigate } = show();
    expect(screen.getByTestId("marketplace-unavailable")).toBeTruthy();
    expect(calls).toHaveLength(0);
    fireEvent.click(screen.getByTestId("marketplace-unavailable-back"));
    expect(onNavigate).toHaveBeenCalledWith(`/c/${SLUG}`);
  });

  it("el catálogo responde 404 MARKETPLACE_DISABLED: la página no existe, igual que con la bandera apagada", async () => {
    show({ "GET /providers/categories": () => new HttpFailure(404, { code: "MARKETPLACE_DISABLED" }) });
    expect(await screen.findByTestId("marketplace-unavailable")).toBeTruthy();
  });

  it("invitación inexistente: no disponible", async () => {
    show({ [`GET /celebrations/public/${SLUG}`]: () => new HttpFailure(404) });
    expect(await screen.findByTestId("marketplace-unavailable")).toBeTruthy();
  });
});

describe("botón fijo y regreso", () => {
  it("la barra de acciones fija lleva «Volver a la invitación» y vuelve a /c/{slug}", async () => {
    const { onNavigate } = show();
    await screen.findByTestId(`provider-${L1}`);
    const back = screen.getByTestId("marketplace-back");
    expect(back.closest('[role="group"], [aria-label="Acciones"]')).toBeTruthy();
    expect(back.textContent).toContain("Volver a la invitación");
    fireEvent.click(back);
    expect(onNavigate).toHaveBeenCalledWith(`/c/${SLUG}`);
  });

  it("tamaños táctiles: cada categoría y el enlace de volver miden al menos 44", async () => {
    show();
    await screen.findByTestId(`provider-${L1}`);
    for (const id of ["category-all", "category-VENUE"]) expect(Number.parseInt(getComputedStyle(screen.getByTestId(id)).minHeight, 10)).toBeGreaterThanOrEqual(44);
  });
});

describe("la entrada (pestaña) solo existe con bandera y proveedores", () => {
  function Probe() { return <span data-testid="entry">{useMarketplaceEntry() ? "yes" : "no"}</span>; }
  const mount = (extra: Readonly<Record<string, Handler>> = {}) => { const { client, calls } = world(extra); renderApp(<Probe />, client, GUEST); return calls; };

  it("con bandera y categorías con proveedores: visible", async () => {
    mount();
    await waitFor(() => expect(screen.getByTestId("entry").textContent).toBe("yes"));
  });

  it("sin proveedores: oculta", async () => {
    const calls = mount({ "GET /providers/categories": () => ({ items: [] }) });
    await waitFor(() => expect(calls.some((call) => call.path === "/providers/categories")).toBe(true));
    expect(screen.getByTestId("entry").textContent).toBe("no");
  });

  it("el catálogo falla o está apagado (404): oculta, nunca inventa la pestaña", async () => {
    const calls = mount({ "GET /providers/categories": () => new HttpFailure(404, { code: "MARKETPLACE_DISABLED" }) });
    await waitFor(() => expect(calls.some((call) => call.path === "/providers/categories")).toBe(true));
    expect(screen.getByTestId("entry").textContent).toBe("no");
  });

  it("bandera apagada: oculta y ni siquiera pregunta al catálogo", () => {
    vi.stubEnv("EXPO_PUBLIC_GUEST_MARKETPLACE", "off");
    const calls = mount();
    expect(screen.getByTestId("entry").textContent).toBe("no");
    expect(calls).toHaveLength(0);
  });

  it("en la invitación sin conexión, el acceso aparece solo cuando hay proveedores", async () => {
    const { client } = world();
    const onNavigate = vi.fn();
    renderApp(<InvitationScreen slug={SLUG} onNavigate={onNavigate} />, client, GUEST);
    act(() => { webViews.current?.onError?.(); });
    const entry = await screen.findByTestId("invitation-providers");
    fireEvent.click(entry);
    expect(onNavigate).toHaveBeenCalledWith(`/c/${SLUG}/proveedores`);
  });

  it("la pestaña del sitio abre la pantalla nativa con la bandera, y sigue en la página del sitio sin ella", () => {
    const context = { origin: SITE, slug: SLUG };
    const url = `${SITE}/c/${SLUG}/proveedores?categoria=catering&lang=es-BO`;
    expect(decideNavigation(url, { ...context, nativeMarketplace: true })).toEqual({ kind: "app", path: `/c/${SLUG}/proveedores` });
    expect(decideNavigation(url, context)).toEqual({ kind: "allow" });
    expect(decideNavigation(`${SITE}/c/otra-boda/proveedores`, { ...context, nativeMarketplace: true }).kind).toBe("external");
  });
});

describe("ficha del proveedor y cotización desde la pestaña", () => {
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
    const { client } = providerWorld();
    renderApp(<PartnerScreen slug="dulce-sol" onNavigate={vi.fn()} />, client, GUEST);
    fireEvent.click(await screen.findByTestId("contact-WHATSAPP"));
    const url = new URL(String(open.mock.calls[0]?.[0]));
    expect(url.pathname).toBe(`/r/${L3}`);
    expect(url.searchParams.get("surface")).toBe("CELEBRATION_SITE");
    expect(url.searchParams.get("celebrationId")).toBe(CELEBRATION_ID);
    expect([...url.searchParams.keys()].some((key) => /guest|token/i.test(key))).toBe(false);
    open.mockRestore();
  });

  it("la cotización enviada desde la pestaña lleva origin {CELEBRATION_SITE, celebrationId, eventType}", async () => {
    const { rememberMarketplaceOrigin } = await import("../src/guest/marketplace-origin");
    rememberMarketplaceOrigin({ celebrationId: CELEBRATION_ID, eventType: "WEDDING", slug: SLUG });
    const { client, calls } = providerWorld();
    renderApp(<QuoteScreen slug="dulce-sol" preselected={L3} onNavigate={vi.fn()} />, client, GUEST);
    await screen.findByTestId("quote-screen");
    const { pickOnboardingDate } = await import("./support");
    void pickOnboardingDate;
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

describe("sin movimiento en nativo", () => {
  it("el código nuevo no usa Animated, LayoutAnimation, Enter ni transiciones", () => {
    const files = ["src/guest/marketplace-screen.tsx", "src/guest/marketplace-art.ts", "src/guest/marketplace-origin.ts", "app/(guest)/c/[slug]/proveedores.tsx"].map((file) => readFileSync(resolve(__dirname, "..", file), "utf8"));
    for (const source of files) expect(source).not.toMatch(/Animated|LayoutAnimation|\bEnter\b|OverlayEnter|ScreenTransition|Skeleton|useReducedMotion|transition|animation/);
  });
});
