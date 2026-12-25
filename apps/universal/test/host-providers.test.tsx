import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createApiClient, toApiError } from "@rsvp/api-client";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Linking } from "react-native";
import { SummaryScreen } from "../src/host/guests/summary-screen";
import { CATEGORY_ART_SLUGS } from "../src/host/providers/category-art";
import { MyQuotesScreen } from "../src/host/providers/my-quotes-screen";
import { HostProviderSheetScreen } from "../src/host/providers/provider-sheet-screen";
import { openThroughPicker, w5ProviderRoutes } from "./w5-support";
import { HostProvidersScreen } from "../src/host/providers/providers-screen";
import { HostQuoteScreen } from "../src/host/providers/quote-screen";
import { quoteDraftKeys, resetQuoteDrafts } from "../src/host/providers/quote-draft";
import { resolveCity } from "../src/host/providers/parts";
import { peekCardWidth, rowSlides } from "../src/host/providers/home-section";
import { hostNav, hostProvidersListPath } from "../src/host/routes";
import { baseHandlers, CELEBRATION, fakeClient, HOST, HttpFailure, renderApp, type Call } from "./support";

/**
 * P2 · «Proveedores para tu evento» in the host's app: the Inicio row, the full screen with filters, the provider's sheet, «Pedir cotización» with the event's data
 * filled in and «Mis cotizaciones». Against the fake client in the shape of Provider Catalog 3.17.0 (`view=host`, GET /providers/me/quotes); the live walk
 * against the real backend is in e2e (see the lane's evidence).
 */

const navigate = vi.fn();
afterEach(() => { navigate.mockReset(); vi.restoreAllMocks(); resetQuoteDrafts(); });

const PROVIDER_ID = "11111111-1111-4111-8111-111111111111";
const LISTING = "22222222-2222-4222-8222-222222222222";
const LISTING_2 = "33333333-3333-4333-8333-333333333333";
// A celebration whose venue is in Cochabamba (the city the catalogue serves): the address saved with the map point names it.
const IN_COCHABAMBA = { ...CELEBRATION, status: "PUBLISHED" as const, publishedAt: "2026-10-18T00:00:00Z", content: { ...CELEBRATION.content, locations: { main: { address: "Av. América 123, Cochabamba, Bolivia" } } } };
const SUMMARY = { celebrationId: "c-1", total: 100, confirmed: 40, declined: 5, pending: 55, companions: 20, openCompanionRequests: 0, freshness: { pendingEvents: 0 } };
const CATEGORIES = { items: [{ code: "VENUE", slug: "salones", name: "Salones", order: 1, count: 3 }, { code: "PHOTOGRAPHY", slug: "fotografia", name: "Fotografía", order: 2, count: 1 }, { code: "ADMIN_NEW", slug: "categoria-nueva", name: "Nueva", order: 3, count: 2 }] };
const CARD = { listingId: LISTING, providerId: PROVIDER_ID, providerSlug: "foto-andina", providerName: "Foto Andina", name: "Cobertura completa", category: "PHOTOGRAPHY", city: "Cochabamba", department: "Cochabamba", verified: true, sponsored: true, summary: "Fotos y video", priceFrom: { amountMinor: 350_000, currency: "BOB" }, imageUrl: "https://media.test/foto.webp" };
const PARTNER_CARDS = { items: [{ ...CARD, coverage: ["Cochabamba", "Sacaba"], destinations: ["WHATSAPP", "EMAIL"] }, { ...CARD, listingId: LISTING_2, name: "Álbum de boda", priceFrom: { amountMinor: 90_000, currency: "BOB" }, imageUrl: "https://media.test/album.webp" }], total: 2, page: 1, pageSize: 12 };
const PROFILE = { id: PROVIDER_ID, name: "Foto Andina", currency: "BOB", timeZone: "America/La_Paz", status: "VERIFIED" };
const ME = { id: "u-host", email: "ana@correo.bo", roles: ["HOST"], emailVerified: true, profile: { givenName: "Ana", familyName: "Pérez", phone: "+59170000001", country: "BO", city: null, locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false }, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" };

const query = (call: Call): URLSearchParams => new URLSearchParams(call.url.split("?")[1] ?? "");
function catalogue(overrides: Record<string, (call: Call) => unknown> = {}) {
  return {
    ...baseHandlers(IN_COCHABAMBA),
    "GET /guests/celebrations/c-1/guest-summary": () => SUMMARY,
    "GET /providers/categories": (call: Call) => (query(call).get("view") === "host" ? CATEGORIES : { items: [{ code: "PHOTOGRAPHY", name: "Fotografía" }] }),
    "GET /providers": (call: Call) => (query(call).get("slug") ? PARTNER_CARDS : { items: [CARD], total: 1, page: 1, pageSize: 12 }),
    [`GET /providers/${PROVIDER_ID}`]: () => PROFILE,
    [`GET /providers/${PROVIDER_ID}/microsite`]: () => ({ gallery: [{ url: "https://media.test/galeria-1.webp", alt: { "es-BO": "Novios" } }], logo: null }),
    "GET /identity/users/me": () => ME,
    ...overrides
  };
}

describe("P2 · Inicio: «Proveedores para tu evento»", () => {
  it("shows the categories for this event in the celebration's city, asked with view=host and without the host's session", async () => {
    const { client, calls } = fakeClient(catalogue());
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const section = await screen.findByTestId("home-providers");
    expect(within(section).getByText("Proveedores para tu evento")).toBeTruthy();
    expect(within(section).getByTestId("home-providers-where").textContent).toBe("Proveedores en Cochabamba");
    const row = await within(section).findByTestId("home-providers-row");
    expect(within(row).getByText("Salones")).toBeTruthy();
    expect(within(row).getByText("3 proveedores")).toBeTruthy();
    expect(within(row).getByText("1 proveedor")).toBeTruthy();
    // A category without art (created by an admin) still gets its tile and name.
    expect(within(row).getByText("Nueva")).toBeTruthy();
    const asked = calls.find((call) => call.path === "/providers/categories");
    expect(Object.fromEntries(query(asked!))).toEqual({ view: "host", eventType: "WEDDING", city: "cochabamba", locale: "es-BO" });
    expect(asked?.headers.get("authorization")).toBeNull();
    fireEvent.click(within(row).getByTestId("home-category-PHOTOGRAPHY"));
    expect(navigate).toHaveBeenCalledWith("/evento/proveedores?c=c-1&categoria=fotografia&ciudad=cochabamba");
  });

  it("V21 · with no provider in the city it falls back to the whole country by itself and says so; «Ver todos» keeps the country", async () => {
    const { client, calls } = fakeClient(catalogue({ "GET /providers/categories": (call: Call) => (query(call).get("city") ? { items: [] } : CATEGORIES) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByTestId("home-providers-row")).toBeTruthy();
    // One honest sentence instead of «Proveedores en Cochabamba» above providers that are not in Cochabamba.
    expect(screen.getByTestId("home-providers-where").textContent).toBe("Aún no hay proveedores en Cochabamba. Te mostramos los de toda Bolivia: muchos viajan para atender eventos.");
    expect(calls.filter((call) => call.path === "/providers/categories").map((call) => query(call).get("city"))).toEqual(["cochabamba", null]);
    // The recommended providers end in the same scope, the whole country. They are asked with the categories (AN-13), so the city was asked once too.
    await screen.findByTestId("home-featured-row");
    expect(calls.filter((call) => call.path === "/providers" && query(call).get("pageSize") === "12" && query(call).get("page") === "1").map((call) => query(call).get("city"))).toEqual(["cochabamba", null]);
    fireEvent.click(screen.getByTestId("home-providers-see-all"));
    expect(navigate).toHaveBeenLastCalledWith("/evento/proveedores?c=c-1&ciudad=bolivia");
    fireEvent.click(screen.getByTestId("home-providers-my-quotes"));
    expect(navigate).toHaveBeenLastCalledWith("/evento/cotizaciones?c=c-1");
  });

  it("V21 · a celebration without a known city reads «de toda Bolivia» and asks once, without a city", async () => {
    const { client, calls } = fakeClient(catalogue({ ...baseHandlers({ ...CELEBRATION, status: "PUBLISHED" as const, publishedAt: "2026-10-18T00:00:00Z" }) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByTestId("home-providers-row")).toBeTruthy();
    expect(screen.getByTestId("home-providers-where").textContent).toBe("Proveedores de toda Bolivia");
    expect(calls.filter((call) => call.path === "/providers/categories").map((call) => query(call).get("city"))).toEqual([null]);
  });

  it("nothing anywhere: one empty sentence, no contradicting subtitle, no «Ver todos», and «Mis cotizaciones» still there", async () => {
    const { client } = fakeClient(catalogue({ "GET /providers/categories": () => ({ items: [] }) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect((await screen.findByTestId("home-providers-empty")).textContent).toContain("Pronto habrá proveedores aquí");
    expect(screen.queryByTestId("home-providers-where")).toBeNull();
    expect(screen.queryByTestId("home-providers-see-all")).toBeNull();
    expect(screen.queryByTestId("home-featured")).toBeNull();
    expect(screen.getByTestId("home-providers-my-quotes")).toBeTruthy();
  });

  it("V20 · a category that arrives with no providers is not drawn", async () => {
    const { client } = fakeClient(catalogue({ "GET /providers/categories": () => ({ items: [...CATEGORIES.items, { code: "HOTEL", slug: "hospedaje", name: "Hospedaje", order: 4, count: 0 }] }) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const row = await screen.findByTestId("home-providers-row");
    expect(within(row).queryByText("Hospedaje")).toBeNull();
    expect(within(row).getAllByRole("listitem")).toHaveLength(3);
  });

  it("V19 · «Destacados»: only paid plans with a photo, with name, category and city, in the catalogue's order; a tap opens the sheet", async () => {
    const NO_PHOTO = { ...CARD, listingId: LISTING_2, providerSlug: "sin-foto", providerName: "Sin Foto", imageUrl: undefined, logoUrl: "https://media.test/logo.webp" };
    const FREE = { ...CARD, listingId: "55555555-5555-4555-8555-555555555555", providerSlug: "plan-gratis", providerName: "Plan Gratis", sponsored: false, imageUrl: "https://media.test/gratis.webp" };
    const SECOND = { ...CARD, listingId: "44444444-4444-4444-8444-444444444444", providerSlug: "salon-real", providerName: "Salón Real", category: "VENUE", imageUrl: "https://media.test/salon.webp" };
    const { client, calls } = fakeClient(catalogue({ "GET /providers": () => ({ items: [CARD, NO_PHOTO, FREE, SECOND], total: 4, page: 1, pageSize: 12 }) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const row = await screen.findByTestId("home-featured-row");
    expect(within(screen.getByTestId("home-featured")).getByRole("heading", { level: 3 }).textContent).toBe("Destacados");
    const cards = within(row).getAllByRole("listitem");
    expect(cards.map((card) => card.textContent)).toEqual(["Foto AndinaFotografíaCochabamba", "Salón RealSalonesCochabamba"]);
    expect(within(row).queryByText("Sin Foto")).toBeNull();
    expect(within(row).queryByText("Plan Gratis")).toBeNull();
    const asked = calls.filter((call) => call.path === "/providers");
    expect(asked).toHaveLength(1);
    expect(Object.fromEntries(query(asked[0]!))).toEqual({ view: "host", groupBy: "provider", city: "cochabamba", eventType: "WEDDING", locale: "es-BO", page: "1", pageSize: "12" });
    expect(asked[0]?.headers.get("authorization")).toBeNull();
    // WCAG 2.5.3: no aria-label that could drift from the card; the name is its visible text.
    const andina = screen.getByTestId("home-featured-foto-andina");
    expect(andina.getAttribute("aria-label")).toBeNull();
    expect(within(row).getByRole("button", { name: /Foto Andina.*Fotografía.*Cochabamba/ })).toBe(andina);
    for (const category of within(screen.getByTestId("home-providers-row")).getAllByRole("button")) expect(category.getAttribute("aria-label")).toBeNull();
    fireEvent.click(screen.getByTestId("home-featured-salon-real"));
    expect(navigate).toHaveBeenLastCalledWith("/evento/proveedores/salon-real?c=c-1");
  });

  it("V19 · no paid provider in the city: «Destacados» come from the whole country; none in the country either: the row is not there", async () => {
    const FREE = { ...CARD, sponsored: false };
    const NATIONAL = { ...CARD, providerSlug: "foto-nacional", providerName: "Foto Nacional", city: "La Paz", department: "La Paz" };
    const { client, calls } = fakeClient(catalogue({ "GET /providers": (call: Call) => ({ items: [query(call).get("city") ? FREE : NATIONAL], total: 1, page: 1, pageSize: 12 }) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const row = await screen.findByTestId("home-featured-row");
    expect(within(row).getAllByRole("listitem").map((card) => card.textContent)).toEqual(["Foto NacionalFotografíaLa Paz"]);
    expect(calls.filter((call) => call.path === "/providers").map((call) => query(call).get("city"))).toEqual(["cochabamba", null]);
    cleanup();

    const nobody = fakeClient(catalogue({ "GET /providers": () => ({ items: [FREE], total: 1, page: 1, pageSize: 12 }) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, nobody.client);
    await screen.findByTestId("home-providers-row");
    await waitFor(() => expect(nobody.calls.filter((call) => call.path === "/providers")).toHaveLength(2));
    expect(screen.queryByTestId("home-featured")).toBeNull();
  });

  it("V19 · a «Destacado» from the whole country keeps its category although the city has none of that kind (names from the country's list)", async () => {
    const SWEETS = { ...CARD, providerSlug: "dulce-la-paz", providerName: "Dulce La Paz", category: "PASTRY", city: "La Paz", department: "La Paz" };
    const COUNTRY = { items: [...CATEGORIES.items, { code: "PASTRY", slug: "pasteleria", name: "Pastelería", order: 4, count: 1 }] };
    const { client, calls } = fakeClient(catalogue({
      "GET /providers/categories": (call: Call) => (query(call).get("city") ? CATEGORIES : COUNTRY),
      "GET /providers": (call: Call) => ({ items: query(call).get("city") ? [] : [SWEETS], total: 1, page: 1, pageSize: 12 })
    }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const row = await screen.findByTestId("home-featured-row");
    await waitFor(() => expect(within(row).getAllByRole("listitem").map((card) => card.textContent)).toEqual(["Dulce La PazPasteleríaLa Paz"]));
    // The category row itself stays the city's (Pastelería is not drawn there): only the names come from the country.
    expect(within(screen.getByTestId("home-providers-row")).queryByText("Pastelería")).toBeNull();
    expect(calls.filter((call) => call.path === "/providers/categories").map((call) => query(call).get("city"))).toEqual(["cochabamba", null]);
  });

  it("a card without a slug (the contract allows null) is not drawn and never opens /evento/proveedores/null", async () => {
    const NO_SLUG = { ...CARD, listingId: LISTING_2, providerSlug: null, providerName: "Sin Slug" };
    const OTHER = { ...CARD, listingId: "44444444-4444-4444-8444-444444444444", providerSlug: "salon-real", providerName: "Salón Real", category: "VENUE" };
    const { client } = fakeClient(catalogue({ "GET /providers": () => ({ items: [NO_SLUG, OTHER], total: 2, page: 1, pageSize: 12 }) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const row = await screen.findByTestId("home-featured-row");
    expect(within(row).getAllByRole("listitem").map((card) => card.textContent)).toEqual(["Salón RealSalonesCochabamba"]);
    expect(within(row).queryByText("Sin Slug")).toBeNull();
    expect(screen.queryByTestId("home-featured-null")).toBeNull();
  });

  it("V17 · web: every card of both rows tells the screen reader «Desliza para ver más» (aria-describedby to a hidden text, read once)", async () => {
    const { client } = fakeClient(catalogue());
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const featured = await screen.findByTestId("home-featured-row");
    const categories = screen.getByTestId("home-providers-row");
    for (const row of [categories, featured]) {
      const buttons = within(row).getAllByRole("button");
      expect(buttons.length).toBeGreaterThan(0);
      for (const button of buttons) {
        const id = button.getAttribute("aria-describedby");
        expect(id).toBeTruthy();
        const hint = document.getElementById(id!);
        expect(hint?.textContent).toBe("Desliza para ver más");
        // Hidden from view and from the reading order, so it is not read a second time as its own line.
        expect(hint?.getAttribute("aria-hidden")).toBe("true");
      }
      // The accessible description the browser computes (dom-accessibility-api, as Chrome does) is the hint, on every card.
      expect(within(row).getAllByRole("button", { description: "Desliza para ver más" })).toHaveLength(buttons.length);
    }
  });

  it("V-P · the providers show ALWAYS: published with no guests (welcome step), draft with no guests, and while the guests' panel fails", async () => {
    const empty = { ...SUMMARY, total: 0, confirmed: 0, declined: 0, pending: 0, companions: 0 };
    const published = fakeClient(catalogue({ "GET /guests/celebrations/c-1/guest-summary": () => empty }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, published.client);
    expect(await screen.findByTestId("home-providers-row")).toBeTruthy();
    cleanup();

    const draft = fakeClient({ ...catalogue({ "GET /guests/celebrations/c-1/guest-summary": () => empty }), ...baseHandlers({ ...IN_COCHABAMBA, status: "DRAFT" as const, publishedAt: null }) , "GET /guests/celebrations/c-1/guest-summary": () => empty });
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, draft.client);
    expect(await screen.findByTestId("home-providers-row")).toBeTruthy();
    cleanup();

    const failing = fakeClient(catalogue({ "GET /guests/celebrations/c-1/guest-summary": () => new HttpFailure(503) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, failing.client);
    expect(await screen.findByTestId("home-providers-row", {}, { timeout: 4000 })).toBeTruthy();
  });

  it("V18 · «Ver todos» and «Mis cotizaciones» are full rows, not underlined words", async () => {
    const { client } = fakeClient(catalogue());
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("home-providers-row");
    const actions = screen.getByTestId("home-providers-actions");
    // The name is the row's own visible text, label then hint (no aria-label to drift from it, WCAG 2.5.3).
    const seeAll = within(actions).getByRole("link", { name: /^Ver todos los proveedores\s*Filtra por categoría, ciudad y precio$/ });
    const quotes = within(actions).getByRole("link", { name: /^Mis cotizaciones\s*Lo que pediste y en qué quedó$/ });
    for (const link of [seeAll, quotes]) expect(link.getAttribute("aria-label")).toBeNull();
    fireEvent.click(screen.getByTestId("home-providers-see-all"));
    expect(navigate).toHaveBeenLastCalledWith("/evento/proveedores?c=c-1&ciudad=cochabamba");
  });

  it("V16 · V17 · equal cards sized so the next one always shows a slice", () => {
    // A 390 pt phone: 318 pt inside the card plus the 20 pt it bleeds to the right edge.
    const space = 318 + 20;
    const category = peekCardWidth(space, 12, 112, 140);
    expect(category).toBe(130);
    const fit = Math.floor((space + 12) / (category + 12));
    const slice = space - fit * (category + 12);
    expect(slice).toBeGreaterThan(category * 0.25);
    expect(slice).toBeLessThan(category * 0.75);
    expect(peekCardWidth(space, 12, 220, 280)).toBe(232);
    // Wide screens keep the card at its largest; nothing measured yet gives the smallest.
    expect(peekCardWidth(2000, 12, 112, 140)).toBe(140);
    expect(peekCardWidth(0, 12, 112, 140)).toBe(112);
    // 1280 wide: 4 categories fit at their largest, so they are not shrunk to make a slice show (118 before).
    expect(peekCardWidth(1200 + 32, 12, 112, 140, 4, 1200)).toBe(140);
    expect(peekCardWidth(space, 12, 112, 140, 8, 318)).toBe(130);
  });

  it("V17 · the swipe hint only where the row really slides: all cards fitting say nothing; unmeasured counts as sliding", () => {
    expect(rowSlides(2, 130, 12, 318)).toBe(false);
    expect(rowSlides(3, 130, 12, 318)).toBe(true);
    expect(rowSlides(4, 140, 12, 1200)).toBe(false);
    expect(rowSlides(2, 232, 12, 318)).toBe(true);
    expect(rowSlides(1, 232, 12, 318)).toBe(false);
    expect(rowSlides(2, 130, 12, 0)).toBe(true);
  });

  it("a failing catalogue says so with a retry and never takes Inicio down", async () => {
    let fail = true;
    const { client } = fakeClient(catalogue({ "GET /providers/categories": () => (fail ? new HttpFailure(503) : CATEGORIES) }));
    renderApp(<SummaryScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByTestId("home-providers-error", {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByTestId("event-hero")).toBeTruthy();
    fail = false;
    fireEvent.click(screen.getByTestId("home-providers-retry"));
    expect(await screen.findByTestId("home-providers-row")).toBeTruthy();
  });

  it("the home destination carries the two new tabs", () => {
    const home = hostNav(((key: string) => key) as never, "c-1").find((item) => item.key === "home");
    expect(home?.tabs?.map((tab) => tab.href)).toEqual(["/inicio?c=c-1", "/evento/proveedores?c=c-1", "/evento/cotizaciones?c=c-1"]);
  });
});

describe("P2 · the full screen", () => {
  it("opens filtered from the address, lists photos, price and badges, and filters by city and price", async () => {
    const { client, calls } = fakeClient(catalogue());
    renderApp(<HostProvidersScreen celebrationId="c-1" category="fotografia" city="cochabamba" onNavigate={navigate} />, client);
    const card = await screen.findByTestId("host-provider-foto-andina");
    expect(within(card).getByText("Foto Andina")).toBeTruthy();
    expect(within(card).getByText(/Desde Bs/)).toBeTruthy();
    expect(within(card).getByText("Verificado")).toBeTruthy();
    expect(within(card).getByTestId("host-sponsored-foto-andina").textContent).toBe("Destacado");
    expect(screen.getByTestId("host-providers-count").textContent).toBe("1 proveedor");
    const searches = () => calls.filter((call) => call.path === "/providers" && query(call).get("view") === "host").map((call) => Object.fromEntries(query(call)));
    expect(searches()[0]).toEqual({ view: "host", groupBy: "provider", category: "fotografia", city: "cochabamba", eventType: "WEDDING", locale: "es-BO", page: "1", pageSize: "12" });
    expect(screen.queryByTestId("host-providers-price")).toBeNull();
    fireEvent.click(screen.getByTestId("host-providers-price-toggle"));
    fireEvent.change(screen.getByTestId("host-providers-price"), { target: { value: "2.500x" } });
    fireEvent.click(screen.getByTestId("host-providers-apply"));
    await waitFor(() => expect(searches().at(-1)?.maxPriceMinor).toBe("250000"));
    expect(screen.getByTestId("host-providers-price-toggle").textContent).toMatch(/^Precio hasta Bs/);
    fireEvent.click(within(card).getByTestId("host-view-provider-foto-andina"));
    // V56 · the sheet's address carries the list's category and city, so «Volver» lands on the same list.
    expect(navigate).toHaveBeenCalledWith("/evento/proveedores/foto-andina?c=c-1&categoria=fotografia&ciudad=cochabamba");
  });

  it("nothing in the city: offers the whole country; nothing at all: says so and clears the filters", async () => {
    const { client, calls } = fakeClient(catalogue({ "GET /providers": (call: Call) => (query(call).get("city") ? { items: [], total: 0, page: 1, pageSize: 12 } : { items: [CARD], total: 1, page: 1, pageSize: 12 }) }));
    renderApp(<HostProvidersScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect((await screen.findByTestId("host-providers-empty-city")).textContent).toContain("Cochabamba");
    fireEvent.click(screen.getByTestId("host-providers-widen"));
    expect(await screen.findByTestId("host-provider-foto-andina")).toBeTruthy();
    expect(query(calls.filter((call) => call.path === "/providers").at(-1)!).get("city")).toBeNull();
  });

  it("an unreachable catalogue shows the error with a retry", async () => {
    let fail = true;
    const { client } = fakeClient(catalogue({ "GET /providers": () => (fail ? new HttpFailure(503) : { items: [CARD], total: 1, page: 1, pageSize: 12 }) }));
    renderApp(<HostProvidersScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByTestId("host-providers-error", {}, { timeout: 4000 })).toBeTruthy();
    fail = false;
    fireEvent.click(screen.getByTestId("host-providers-retry"));
    expect(await screen.findByTestId("host-provider-foto-andina")).toBeTruthy();
  });

  it("the city in the address: a known slug wins, «bolivia» is the whole country, anything else falls back to the celebration's", () => {
    expect(resolveCity("la-paz", "cochabamba")).toBe("la-paz");
    expect(resolveCity("bolivia", "cochabamba")).toBeUndefined();
    expect(resolveCity("atlantida", "cochabamba")).toBe("cochabamba");
    expect(resolveCity(undefined, undefined)).toBeUndefined();
    expect(hostProvidersListPath("c-1", { category: "salones", city: "" })).toBe("/evento/proveedores?c=c-1&categoria=salones&ciudad=bolivia");
  });
});

describe("P2 · the provider's sheet inside the app", () => {
  it("shows photos, services with price, coverage and the enabled contact through /r/, and «Pedir cotización»", async () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const { client } = fakeClient(catalogue(w5ProviderRoutes("foto-andina", "Foto Andina", { messageCase: "PROVIDER_INBOUND_GENERAL" })));
    renderApp(<HostProviderSheetScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, client);
    const sheet = await screen.findByTestId("host-provider-sheet");
    expect(within(sheet).getByTestId("host-provider-gallery")).toBeTruthy();
    expect(within(sheet).getByText("Álbum de boda")).toBeTruthy();
    expect(within(screen.getByTestId("host-provider-coverage")).getByText(/Cochabamba · Sacaba/)).toBeTruthy();
    expect(within(sheet).getByTestId("host-provider-disclaimer").textContent).toContain("DOne te conecta con Foto Andina");
    // W5-2: WhatsApp first shows the provider's messages, then opens /r about THIS celebration (its id, public slug and type; the card's case),
    // so /r names the celebration and its date; never a guest's or the host's data (PF-1).
    await openThroughPicker(screen.getByTestId("host-contact-WHATSAPP"));
    const whatsapp = new URL(String(open.mock.calls[0]?.[0]));
    expect(whatsapp.pathname).toBe(`/r/${LISTING}`);
    expect(Object.fromEntries(whatsapp.searchParams)).toEqual({ destination: "WHATSAPP", surface: "APP", celebrationId: "c-1", celebrationSlug: "ana-y-luis", eventType: "WEDDING", locale: "es-BO", messageCase: "PROVIDER_INBOUND_GENERAL" });
    fireEvent.click(screen.getAllByTestId("host-provider-quote")[0]!);
    expect(navigate).toHaveBeenCalledWith("/evento/proveedores/foto-andina/cotizar?c=c-1");
  });

  it("an unknown provider is a not-found with the way back, and no quote button", async () => {
    const { client } = fakeClient(catalogue({ "GET /providers": () => ({ items: [], total: 0, page: 1, pageSize: 12 }) }));
    renderApp(<HostProviderSheetScreen celebrationId="c-1" slug="ya-no-existe" onNavigate={navigate} />, client);
    expect(await screen.findByTestId("host-provider-not-found")).toBeTruthy();
    expect(screen.queryByTestId("host-provider-quote")).toBeNull();
    fireEvent.click(screen.getByTestId("host-provider-back"));
    expect(navigate).toHaveBeenCalledWith("/evento/proveedores?c=c-1");
  });
});

describe("P2 · «Pedir cotización» with the event's data filled in", () => {
  // The fixture's event is on 19 December 2026: the clock stays before it, so these tests do not expire with the calendar.
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-20T12:00:00Z") }); });
  afterEach(() => { vi.useRealTimers(); });

  it("fills date (celebration's zone), city, guests with companions and the host's contact, and sends them with the host's session and origin APP", async () => {
    const posted: Call[] = [];
    const { client } = fakeClient(catalogue({ [`POST /providers/${PROVIDER_ID}/quotes`]: (call: Call) => { posted.push(call); return { id: "44444444-4444-4444-8444-444444444444", providerId: PROVIDER_ID, status: "REQUESTED", leadId: "l", disclaimer: "DOne no presta el servicio.", listings: [] }; } }));
    renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, client);
    await screen.findByTestId("host-quote-form");
    await waitFor(() => expect((screen.getByTestId("host-quote-guests") as HTMLInputElement).value).toBe("120"));
    expect(screen.getByText("Tu lista suma 120 con acompañantes.")).toBeTruthy();
    await waitFor(() => expect((screen.getByTestId("host-quote-email") as HTMLInputElement).value).toBe("ana@correo.bo"));
    expect((screen.getByTestId("host-quote-name") as HTMLInputElement).value).toBe("Ana Pérez");
    // The host's own change wins over the default and stays.
    fireEvent.change(screen.getByTestId("host-quote-guests"), { target: { value: "150" } });
    fireEvent.click(screen.getByText(/Álbum de boda/));
    fireEvent.click(screen.getAllByTestId("host-quote-submit")[0]!);
    expect(await screen.findByTestId("host-quote-sent")).toBeTruthy();
    expect(screen.getByText("Foto Andina recibió tu pedido y te responderá a ana@correo.bo.")).toBeTruthy();
    expect(posted[0]?.body).toEqual({
      listingIds: [LISTING_2], eventDate: "2026-12-19", guestCount: 150, eventCity: "cochabamba", contact: { name: "Ana Pérez", email: "ana@correo.bo", phone: "+59170000001" }, locale: "es-BO",
      origin: { surface: "APP", celebrationId: "c-1", eventType: "WEDDING" }
    });
    expect(posted[0]?.url).toBe(`/providers/${PROVIDER_ID}/quotes?locale=es-BO`);
    fireEvent.click(screen.getByTestId("host-quote-my-quotes"));
    expect(navigate).toHaveBeenCalledWith("/evento/cotizaciones?c=c-1");
  });

  it("without an offer chosen it asks for one and sends nothing; a provider out of coverage names the city; what was typed stays", async () => {
    const posted: Call[] = [];
    const { client } = fakeClient(catalogue({ [`POST /providers/${PROVIDER_ID}/quotes`]: (call: Call) => { posted.push(call); return new HttpFailure(422, { code: "OUT_OF_COVERAGE" }); } }));
    renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, client);
    await screen.findByTestId("host-quote-form");
    await waitFor(() => expect((screen.getByTestId("host-quote-email") as HTMLInputElement).value).toBe("ana@correo.bo"));
    fireEvent.click(screen.getAllByTestId("host-quote-submit")[0]!);
    expect((await screen.findByTestId("host-quote-items-error")).textContent).toBe("Elige al menos una oferta.");
    expect(posted).toHaveLength(0);
    fireEvent.click(screen.getByText(/Cobertura completa/));
    fireEvent.change(screen.getByTestId("host-quote-message"), { target: { value: "Boda en Tiquipaya" } });
    fireEvent.click(screen.getAllByTestId("host-quote-submit")[0]!);
    expect((await screen.findByTestId("host-quote-error")).textContent).toContain("no atiende en la ciudad que elegiste");
    expect((screen.getByTestId("host-quote-message") as HTMLInputElement).value).toBe("Boda en Tiquipaya");
  });

  it("a session that ends while sending: the real API client ends it (no false promise on screen) and what was typed is there after signing in again", async () => {
    resetQuoteDrafts();
    const handlers = catalogue();
    const onUnauthorized = vi.fn();
    const fetchFn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(input));
      const method = init?.method ?? "GET";
      const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json" } });
      if (method === "POST" && url.pathname === `/providers/${PROVIDER_ID}/quotes`) return json(401, { title: "Unauthorized", status: 401 });
      const handler = (handlers as Record<string, (call: Call) => unknown>)[`${method} ${url.pathname}`];
      return handler ? json(200, handler({ method, path: url.pathname, url: `${url.pathname}${url.search}`, body: undefined, headers: new Headers() })) : json(404, { title: "Not found", status: 404 });
    };
    const real = createApiClient({
      baseUrl: "http://gw.test", fetchFn,
      tokenStore: { getAccessToken: async () => "a.b.c", getRefreshToken: async () => "r", setTokens: async () => undefined, clear: async () => undefined },
      refreshSession: { refresh: async () => { throw toApiError(401, "test", { title: "Session ended", status: 401 }); } },
      onUnauthorized
    });
    const first = renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, real);
    await screen.findByTestId("host-quote-form");
    await waitFor(() => expect((screen.getByTestId("host-quote-email") as HTMLInputElement).value).toBe("ana@correo.bo"));
    fireEvent.click(screen.getByText(/Cobertura completa/));
    fireEvent.change(screen.getByTestId("host-quote-message"), { target: { value: "Boda en Tiquipaya, 150 personas" } });
    fireEvent.click(screen.getAllByTestId("host-quote-submit")[0]!);
    // The client could not refresh: it ended the session (the route guard then opens «Entra a DOne» with returnTo). The form promises nothing it cannot keep.
    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/sigue aquí/)).toBeNull();
    // The draft is kept under this user only: nothing is ever copied to an anonymous key (PF-1, review of FE #282).
    expect(quoteDraftKeys().some((key) => key.startsWith("u-host|"))).toBe(true);
    expect(quoteDraftKeys().some((key) => key.startsWith("anonymous|"))).toBe(false);
    first.unmount();
    // Back after signing in: the same user, celebration and provider find what they wrote.
    renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, fakeClient(catalogue()).client);
    await screen.findByTestId("host-quote-form");
    expect((screen.getByTestId("host-quote-message") as HTMLInputElement).value).toBe("Boda en Tiquipaya, 150 personas");
    // Another account on this device does not.
    cleanup();
    renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, fakeClient(catalogue()).client, { ...HOST, userId: "u-otra" });
    await screen.findByTestId("host-quote-form");
    expect((screen.getByTestId("host-quote-message") as HTMLInputElement).value).toBe("");
  });

  it("PF-1 in use: a person without a user id writes in the form and nothing is kept (the screen goes through shouldKeepQuoteDraft)", async () => {
    resetQuoteDrafts();
    // An empty subject still opens the host screens (canUseHostWorkspace only refuses null), so the form is on screen with no one to keep the draft for.
    renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, fakeClient(catalogue()).client, { ...HOST, userId: "" });
    await screen.findByTestId("host-quote-form");
    fireEvent.click(screen.getByText(/Cobertura completa/));
    fireEvent.change(screen.getByTestId("host-quote-message"), { target: { value: "Boda en Tiquipaya" } });
    expect((screen.getByTestId("host-quote-message") as HTMLInputElement).value).toBe("Boda en Tiquipaya");
    await act(async () => { await Promise.resolve(); });
    expect(quoteDraftKeys()).toEqual([]);
  });

  it("a sent request forgets the draft; «future» is the celebration's calendar, not the provider's", async () => {
    resetQuoteDrafts();
    // 23:30 UTC on 19 December: still the 19th in La Paz (the celebration), already the 20th in Tokyo (this provider's zone).
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-19T23:30:00Z") });
    const posted: Call[] = [];
    const { client } = fakeClient(catalogue({
      [`GET /providers/${PROVIDER_ID}`]: () => ({ ...PROFILE, timeZone: "Asia/Tokyo" }),
      [`POST /providers/${PROVIDER_ID}/quotes`]: (call: Call) => { posted.push(call); return { id: "44444444-4444-4444-8444-444444444444", providerId: PROVIDER_ID, status: "REQUESTED", leadId: "l", disclaimer: "x", listings: [] }; }
    }));
    try {
      const view = renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, client);
      await screen.findByTestId("host-quote-form");
      await waitFor(() => expect((screen.getByTestId("host-quote-email") as HTMLInputElement).value).toBe("ana@correo.bo"));
      fireEvent.click(screen.getByText(/Cobertura completa/));
      fireEvent.change(screen.getByTestId("host-quote-message"), { target: { value: "Hola" } });
      fireEvent.click(screen.getAllByTestId("host-quote-submit")[0]!);
      expect(await screen.findByTestId("host-quote-sent")).toBeTruthy();
      expect((posted[0]?.body as { eventDate: string }).eventDate).toBe("2026-12-19");
      view.unmount();
      renderApp(<HostQuoteScreen celebrationId="c-1" slug="foto-andina" onNavigate={navigate} />, client);
      await screen.findByTestId("host-quote-form");
      expect((screen.getByTestId("host-quote-message") as HTMLInputElement).value).toBe("");
    } finally { vi.useRealTimers(); }
  });
});

describe("P2 · «Mis cotizaciones»", () => {
  const QUOTE = { id: "q-1", providerId: PROVIDER_ID, providerName: "Foto Andina", providerSlug: "foto-andina", status: "REQUESTED", listings: [{ listingId: LISTING, title: "Cobertura completa" }, { listingId: LISTING_2, title: null }], eventDate: "2026-12-19", guestCount: 120, budget: { amountMinor: 500_000, currency: "BOB" }, eventCity: "cochabamba", createdAt: "2026-12-01T03:30:00.000Z" };

  it("lists each request with provider, offers, day, guests, budget and its state in words, signed in, page by page", async () => {
    const { client, calls } = fakeClient(catalogue({ "GET /providers/me/quotes": (call: Call) => (query(call).get("cursor") ? { items: [{ ...QUOTE, id: "q-2", status: "ANSWERED", providerName: "Salón Real" }], nextCursor: null } : { items: [QUOTE], nextCursor: "abc" }) }));
    renderApp(<MyQuotesScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const row = await screen.findByTestId("my-quote-q-1");
    expect(within(row).getByText("Foto Andina")).toBeTruthy();
    expect(within(row).getByText("Cobertura completa, Oferta sin nombre")).toBeTruthy();
    expect(within(row).getByText("Para el 19 de diciembre de 2026 · 120 invitados · Cochabamba")).toBeTruthy();
    expect(within(row).getByText(/Presupuesto: Bs/)).toBeTruthy();
    // Asked at 03:30 UTC on the 1st: still the 30th of November in La Paz.
    expect(within(row).getByText(/Pedida el 30 nov/)).toBeTruthy();
    expect(within(row).getByTestId("my-quote-status-q-1").textContent).toBe("Enviada");
    expect(calls.find((call) => call.path === "/providers/me/quotes")?.url).toBe("/providers/me/quotes?limit=20&locale=es-BO");
    fireEvent.click(screen.getByTestId("my-quotes-more"));
    const next = await screen.findByTestId("my-quote-q-2");
    // A state this build does not know yet reads as sent, never as an error or a raw code.
    expect(within(next).getByTestId("my-quote-status-q-2").textContent).toBe("Enviada");
    expect(screen.queryByTestId("my-quotes-more")).toBeNull();
    fireEvent.click(within(row).getByTestId("my-quote-provider-q-1"));
    expect(navigate).toHaveBeenCalledWith("/evento/proveedores/foto-andina?c=c-1");
  });

  it("empty: invites to find providers; failure: offers a retry", async () => {
    const empty = fakeClient(catalogue({ "GET /providers/me/quotes": () => ({ items: [], nextCursor: null }) }));
    const view = renderApp(<MyQuotesScreen celebrationId="c-1" onNavigate={navigate} />, empty.client);
    fireEvent.click(within(await screen.findByTestId("my-quotes-empty")).getByTestId("my-quotes-browse"));
    expect(navigate).toHaveBeenCalledWith("/evento/proveedores?c=c-1");
    view.unmount();
    let fail = true;
    const failing = fakeClient(catalogue({ "GET /providers/me/quotes": () => (fail ? new HttpFailure(503) : { items: [QUOTE], nextCursor: null }) }));
    renderApp(<MyQuotesScreen celebrationId="c-1" onNavigate={navigate} />, failing.client);
    expect(await screen.findByTestId("my-quotes-error", {}, { timeout: 4000 })).toBeTruthy();
    fail = false;
    await act(async () => { fireEvent.click(screen.getByTestId("my-quotes-retry")); });
    expect(await screen.findByTestId("my-quote-q-1")).toBeTruthy();
  });

  it("in en-US the offer titles and the provider cards are asked in English (the native app sends no Accept-Language)", async () => {
    const { client, calls } = fakeClient(catalogue({ "GET /providers/me/quotes": () => ({ items: [{ ...QUOTE, listings: [{ listingId: LISTING, title: "Full coverage" }] }], nextCursor: null }) }));
    const quotes = renderApp(<MyQuotesScreen celebrationId="c-1" onNavigate={navigate} />, client, HOST, "en-US");
    expect(within(await screen.findByTestId("my-quote-q-1")).getByText("Full coverage")).toBeTruthy();
    expect(query(calls.find((call) => call.path === "/providers/me/quotes")!).get("locale")).toBe("en-US");
    quotes.unmount();
    renderApp(<HostProvidersScreen celebrationId="c-1" onNavigate={navigate} />, client, HOST, "en-US");
    await screen.findByTestId("host-provider-foto-andina");
    const search = calls.find((call) => call.path === "/providers" && query(call).get("view") === "host");
    expect(query(search!).get("locale")).toBe("en-US");
  });
});

describe("P2 · category art", () => {
  it("every art slug has both files in the app's assets", () => {
    expect(CATEGORY_ART_SLUGS).toHaveLength(20);
    for (const slug of CATEGORY_ART_SLUGS) for (const theme of ["light", "dark"]) expect(existsSync(resolve(__dirname, `../assets/marketplace/v1/${slug}-${theme}-176.webp`)), `${slug}-${theme}`).toBe(true);
  });
});
