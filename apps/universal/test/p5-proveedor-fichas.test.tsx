import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toApiError } from "@rsvp/api-client";
import { contrastRatio } from "@rsvp/celebration-theme/model";
import { colors } from "@rsvp/design-tokens";
import { createTranslator } from "@rsvp/i18n/server";
import * as queryHooks from "@rsvp/query-hooks";
import { hoursLines, weekdayShort } from "@rsvp/query-hooks";
import { ACTIONS_IN_HEADER } from "../src/host/shell";
import { ProductEditorScreen } from "../src/provider/product-editor/product-editor-screen";
import { MicrositeScreen } from "../src/provider/microsite-screen";
import { OnboardingScreen, OverviewScreen, planLabel } from "../src/provider/overview-screen";
import { AgendaScreen as PortalAgendaScreen, blackoutLabel } from "../src/provider/agenda-screen";
import { PortalErrorNotice } from "../src/provider/errors";
import { ServicesScreen } from "../src/provider/services-screen";
import { AgendaScreen, CatalogScreen, OfferScreen, PartnerScreen, QuoteScreen, AGENDA_DAY_ROLES, dayLook } from "../src/partner/partner-screens";
import { SearchForm } from "../src/directory/directory-screens";
import { AppLanguageOnly, GuestLanguage, useGuestLocale } from "../src/guest/guest-language";
import { writeLocal } from "../src/platform/local-store";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { resetRouter, setSearchParams } from "./stubs/expo-router";
import { fakeClient, GEO, GUEST, HOST, renderApp, type Handler } from "./support";

vi.mock("../src/platform/file-drop", () => import("../src/platform/file-drop.web"));
vi.mock("../src/platform/pick-media", () => import("../src/platform/pick-media.web"));

/** P5 · Proveedor, organizador y fichas públicas (V63–V80 del barrido visual 04-12). */
const PID = "4f0f2d3d-0000-4000-8000-0000000000bb";
const LID = "7a1e2b3c-0000-4000-8000-0000000000aa";
const profile = { id: PID, slug: "dulce-sol", name: "Dulce Sol", status: "VERIFIED", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz", version: 1, ownerId: "u-host" };
const MICROSITE = { providerId: PID, version: 7, descriptions: { "es-BO": "Tortas" }, gallery: [], logo: null, hours: { weekly: [{ weekdays: [1, 2, 3], opens: "09:00", closes: "18:00" }] }, social: {}, address: null };
const SHEET = {
  id: LID, providerId: PID, type: "PRODUCT", category: "TABLEWARE", city: "la-paz", title: "Juego de 6 copas", titles: { "es-BO": "Juego de 6 copas" }, descriptions: { "es-BO": "Seis copas de cristal soplado, 250 ml, en caja de regalo." },
  published: false, disclaimer: "", version: 3, completeness: "INCOMPLETE", missing: ["PHOTO"], featured: false, destinations: ["WHATSAPP"],
  priceMinor: 35000, currency: "BOB", stock: "AVAILABLE", giftIdeas: [], variants: [], photos: [], details: null, whatsappTemplate: null,
  delivery: { coverageCities: [], leadTimeDays: 3, shippingCostMinor: 0, pickupAvailable: false, conditions: {} }
};
const portal = (extra: Record<string, Handler> = {}): Record<string, Handler> => ({
  "GET /providers/mine": () => ({ items: [profile] }),
  [`GET /providers/${PID}`]: () => profile,
  [`GET /providers/${PID}/microsite`]: () => MICROSITE,
  [`GET /providers/${PID}/media`]: () => ({ items: [] }),
  [`GET /providers/${PID}/listings`]: () => ({ items: [] }),
  [`GET /providers/${PID}/listings/${LID}`]: () => SHEET,
  [`GET /providers/${PID}/whatsapp-template`]: () => ({ providerId: PID, template: null, defaultTemplate: { "es-BO": "Hola" }, variables: [] }),
  [`GET /providers/${PID}/metrics`]: () => ({ totals: { impressions: 0, clicks: 0, validLeads: 0, invalidLeads: 0 }, days: [] }),
  [`GET /providers/${PID}/availability`]: () => ({ providerId: PID, timeZone: "America/La_Paz", capacityPerDay: 1, rules: [], blackouts: [{ start: "2026-12-24", end: "2026-12-31", reason: "Fiestas" }] }),
  [`GET /providers/${PID}/bookings`]: () => ({ items: [] }),
  "GET /providers/categories": () => ({ items: [{ code: "TABLEWARE", name: "Vajilla y cristalería", listingType: "PRODUCT" }] }),
  "GET /providers/gift-ideas": () => ({ items: [] }),
  "GET /providers/geo": () => GEO,
  ...extra
});

const PROVIDER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const L1 = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a01";
const card = { listingId: L1, providerSlug: "dulce-sol", name: "Torta de bodas", category: "PASTRY", city: "La Paz", department: "La Paz", verified: true, summary: "Una torta de tres pisos con flores de azúcar para tu boda",
  priceFrom: { amountMinor: 120000, currency: "BOB" }, coverage: ["la-paz"], destinations: ["WHATSAPP"], hours: { weekly: [{ weekdays: [1, 2, 5], opens: "09:00", closes: "18:00" }] },
  fulfillment: { responsible: "PROVIDER", coverageZones: ["La Paz"], transportCostMinor: 5000, leadTimeDays: 3, conditions: "Pago al confirmar", disclaimer: "DOne no presta el servicio." } };
const publicWorld = (extra: Record<string, Handler> = {}) => fakeClient({
  "GET /providers": () => ({ items: [card], total: 1, page: 1, pageSize: 12 }),
  [`GET /listings/${L1}`]: () => ({ id: L1, providerId: PROVIDER }),
  [`GET /providers/${PROVIDER}`]: () => ({ id: PROVIDER, name: "Dulce Sol", currency: "BOB", timeZone: "America/La_Paz", status: "VERIFIED" }),
  "GET /providers/categories": () => ({ items: [{ code: "PASTRY", name: "Pastelería" }] }),
  [`GET /providers/${PROVIDER}/calendar`]: () => ({ providerId: PROVIDER, timeZone: "America/La_Paz", month: "2027-02", days: [
    { date: "2027-02-01", weekday: 1, available: true }, { date: "2027-02-02", weekday: 2, available: false, reason: "BLACKOUT" }, { date: "2027-02-03", weekday: 3, available: false, reason: "FULL" }
  ] }),
  ...extra
});

beforeEach(async () => { resetSecureStore(); resetRouter(); await writeLocal("rsvp.provider.u-host", PID); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("V63 · the product sheet's fixed bar holds one button", () => {
  const width = (value: number): void => { Object.defineProperty(window, "innerWidth", { configurable: true, value }); window.dispatchEvent(new Event("resize")); };
  afterEach(() => width(1024));

  // The widths come from the shell (`ACTIONS_IN_HEADER`): if it moves, «Atrás» follows it and these tests follow too.
  it.each([390, ACTIONS_IN_HEADER - 1])("phone (%i px): «Guardar y seguir» stays in the bar; «Atrás» reads in the flow of the step, outside the bar", async (value) => {
    width(value);
    setSearchParams({ lid: LID, paso: "precio" });
    renderApp(<ProductEditorScreen />, fakeClient(portal()).client, HOST);
    const back = await screen.findByTestId("step-back");
    const next = screen.getByTestId("step-next");
    const bar = next.closest("[role='group']");
    expect(bar).toBeTruthy();
    expect(bar?.contains(back)).toBe(false);
    expect(within(bar as HTMLElement).getAllByRole("button")).toHaveLength(1);
  });

  it.each([ACTIONS_IN_HEADER, 1440])("wide screen (%i px): both actions stay together in the header, where they cover nothing", async (value) => {
    width(value);
    setSearchParams({ lid: LID, paso: "precio" });
    renderApp(<ProductEditorScreen />, fakeClient(portal()).client, HOST);
    const back = await screen.findByTestId("step-back");
    expect(back.parentElement?.contains(screen.getByTestId("step-next")) || back.parentElement?.parentElement?.contains(screen.getByTestId("step-next"))).toBe(true);
  });
});

describe("V65, V67, V78 · public profile", () => {
  it("the networks use the address keyboard with no automatic capital; the days are buttons; saving says «Perfil guardado.» without a version", async () => {
    let saved: { hours?: { weekly: { weekdays: number[] }[] }; social?: Record<string, string> } | undefined;
    const { client } = fakeClient(portal({ [`PUT /providers/${PID}/microsite`]: (call) => { saved = call.body as typeof saved; return { ...MICROSITE, version: 8 }; } }));
    renderApp(<MicrositeScreen />, client, HOST);
    const website = await screen.findByTestId("microsite-website");
    expect(website.getAttribute("autocapitalize")).toBe("none");
    expect(website.getAttribute("inputmode") ?? website.getAttribute("type")).toMatch(/url/);
    // The profile has weekly hours, so «Más opciones» is already open: the days are toggles named Lun, Mar…, never a field of numbers.
    const days = await screen.findByTestId("microsite-days");
    expect(screen.queryByText(/0 = domingo/)).toBeNull();
    expect(within(days).getByTestId("microsite-day-1").getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(days).getByTestId("microsite-day-5"));
    fireEvent.click(within(days).getByTestId("microsite-day-2"));
    fireEvent.change(website, { target: { value: "Https://dulce.example" } });
    fireEvent.click(screen.getByTestId("microsite-save"));
    await waitFor(() => expect(saved).toBeTruthy());
    expect(saved?.hours?.weekly[0]?.weekdays).toEqual([1, 3, 5]);
    expect(saved?.social?.["website"]).toBe("https://dulce.example");
    expect(await screen.findByText("Perfil guardado.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/versión/i);
  });

  it("hours with no day chosen ask for one, next to the day buttons", async () => {
    renderApp(<MicrositeScreen />, fakeClient(portal()).client, HOST);
    const days = await screen.findByTestId("microsite-days");
    for (const day of [1, 2, 3]) fireEvent.click(within(days).getByTestId(`microsite-day-${day}`));
    fireEvent.click(screen.getByTestId("microsite-save"));
    expect((await screen.findByTestId("microsite-days-error")).textContent).toBe("Elige al menos un día de atención.");
  });
});

describe("V66 · WhatsApp of a new offer is a phone with its country", () => {
  it("the field has the country picker with Bolivia chosen and no «wa.me» in sight", async () => {
    renderApp(<ServicesScreen />, fakeClient(portal()).client, HOST);
    fireEvent.click(await screen.findByTestId("offer-new"));
    expect(await screen.findByTestId("listing-whatsapp")).toBeTruthy();
    expect(screen.getByTestId("listing-whatsapp-country").textContent).toMatch(/\+591/);
    expect(document.body.textContent).not.toMatch(/wa\.me/);
  });
});

describe("V69, V71 · portal home and sign-up", () => {
  it("the home names the plan and the zone as people read them", async () => {
    renderApp(<OverviewScreen />, fakeClient(portal()).client, HOST);
    const facts = await screen.findByTestId("provider-facts");
    expect(facts.textContent).toBe("Dulce Sol · Plan gratuito · hora de Bolivia");
    expect(document.body.textContent).not.toMatch(/America\/La_Paz|FREE/);
  });

  it("planLabel: every plan in both languages; an unknown code still reads as a plan", () => {
    const es = createTranslator("es-BO");
    const en = createTranslator("en-US");
    expect(["FREE", "FEATURED", "PREMIUM"].map((plan) => planLabel(plan, es))).toEqual(["Plan gratuito", "Plan destacado", "Plan premium"]);
    expect(["FREE", "FEATURED", "PREMIUM"].map((plan) => planLabel(plan, en))).toEqual(["Free plan", "Featured plan", "Premium plan"]);
    expect(planLabel("GOLD", es)).toBe("Plan GOLD");
  });

  it("«¿Ya tienes una ficha?» never asks for a 36-character code: without businesses it says how to reach it", async () => {
    renderApp(<OnboardingScreen onDone={() => undefined} />, fakeClient({ "GET /providers/mine": () => ({ items: [] }) }).client, { userId: "u-pro", roles: ["PROVIDER"], organizationIds: [] });
    expect((await screen.findByTestId("provider-existing-help")).textContent).toMatch(/Entra con la cuenta con la que la creaste/);
    expect(screen.queryByText(/Código de proveedor/)).toBeNull();
    expect(screen.queryByTestId("provider-code")).toBeNull();
  });
});

describe("V69, V73 · portal agenda", () => {
  it("the intro names the zone and a blocked span reads as dates, not «2026-12-24 → 2026-12-31»", async () => {
    renderApp(<PortalAgendaScreen />, fakeClient(portal()).client, HOST);
    expect(await screen.findByText(/hora de Bolivia/)).toBeTruthy();
    const row = await screen.findByTestId("blackout-2026-12-24");
    expect(row.textContent).toMatch(/^Del 24 dic(\.)? (de )?2026 al 31 dic(\.)? (de )?2026 · Fiestas/);
    expect(document.body.textContent).not.toMatch(/America\/La_Paz|→/);
  });

  it("blackoutLabel: one day, a span and English", () => {
    expect(blackoutLabel({ start: "2026-12-24" }, "es-BO", createTranslator("es-BO"))).toMatch(/^24 dic(\.)? (de )?2026$/);
    expect(blackoutLabel({ start: "2026-12-24", end: "2026-12-31" }, "en-US", createTranslator("en-US"))).toBe("From Dec 24, 2026 to Dec 31, 2026");
  });
});

describe("V76 · the portal words 404 and 403 about its own things", () => {
  it.each([
    [404, "No encontramos lo que buscabas"],
    [403, "Esta cuenta no puede gestionar este negocio."]
  ])("%s", (status, text) => {
    renderApp(<PortalErrorNotice error={toApiError(status, "x", { title: "x", status })} onReload={() => undefined} />, fakeClient({}).client, HOST);
    expect(document.body.textContent).toContain(text);
    expect(document.body.textContent).not.toMatch(/celebración/);
  });
});

describe("V80 · the HEIC note is for the browser only", () => {
  it("the web shows it; the phone app, whose picker converts HEIC, does not", async () => {
    const first = renderApp(<MicrositeScreen />, fakeClient(portal()).client, HOST);
    expect((await screen.findByTestId("microsite-heic-web")).textContent).toMatch(/HEIC/);
    expect(screen.getByTestId("microsite-photos").textContent).not.toMatch(/HEIC del iPhone no se aceptan: expórtalas como JPG\)/);
    first.unmount();
    vi.spyOn(Platform, "OS", "get").mockReturnValue("ios");
    renderApp(<MicrositeScreen />, fakeClient(portal()).client, HOST);
    await screen.findByTestId("microsite-photos");
    expect(screen.queryByTestId("microsite-heic-web")).toBeNull();
    expect(screen.getByTestId("microsite-photos").textContent).not.toMatch(/HEIC/);
  });
});

describe("V68 · the provider's microsite speaks one language", () => {
  it("on a Portuguese phone the whole page is in the app's language, not half Portuguese and half Spanish", async () => {
    const { client } = publicWorld();
    renderApp(<GuestLanguage device={["pt-BR"]}><PartnerScreen slug="dulce-sol" onNavigate={() => undefined} /></GuestLanguage>, client, GUEST);
    await screen.findByTestId("partner-services");
    const text = document.body.textContent ?? "";
    // Before V68 the shared words were Portuguese (the breadcrumb «Fornecedores», «Verificado pela DOne») around Spanish ones.
    expect(text).toContain("Proveedores");
    expect(text).toContain("Ver disponibilidad");
    expect(text).not.toMatch(/Fornecedor|Ver disponibilidade|Escrever/);
  });
});

describe("V68 × V26 · the microsite's language switch offers only the page's languages", () => {
  // After FE #302 the switch inside the guest area reads the guest's control (ES · EN · PT); `AppLanguageOnly` must cut it off on `/p/**`.
  // This test is the guard of that combination: on a Portuguese phone PT is never offered or marked over a Spanish page.
  it("Portuguese phone on /p/{slug}: ES · EN, ES marked, no PT; and the guest locale under it is the app's", async () => {
    let seen: string | undefined;
    const Probe = (): null => { seen = useGuestLocale(); return null; };
    renderApp(<GuestLanguage device={["pt-BR"]}><PartnerScreen slug="dulce-sol" onNavigate={() => undefined} /><AppLanguageOnly><Probe /></AppLanguageOnly></GuestLanguage>, publicWorld().client, GUEST);
    await screen.findByTestId("partner-services");
    const radios = within(screen.getByTestId("auth-language")).getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("data-testid"))).toEqual(["auth-language-es-BO", "auth-language-en-US"]);
    expect(screen.getByTestId("auth-language-es-BO").getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByTestId("auth-language-pt-BR")).toBeNull();
    expect(seen).toBe("es-BO");
  });

  it("with FE #302 merged: PT is not marked over the Spanish page, and tapping EN does turn the page (and the guest locale) to English", async () => {
    let seen: string | undefined;
    const Probe = (): null => { seen = useGuestLocale(); return null; };
    renderApp(<GuestLanguage device={["pt-BR"]}><PartnerScreen slug="dulce-sol" onNavigate={() => undefined} /><AppLanguageOnly><Probe /></AppLanguageOnly></GuestLanguage>, publicWorld().client, GUEST);
    await screen.findByTestId("partner-services");
    expect(screen.queryByTestId("auth-language-pt-BR")).toBeNull();
    expect(screen.getByTestId("auth-language-es-BO").getAttribute("aria-checked")).toBe("true");
    expect(document.body.textContent).toContain("Ver disponibilidad");
    fireEvent.click(screen.getByTestId("auth-language-en-US"));
    await waitFor(() => expect(screen.getByTestId("auth-language-en-US").getAttribute("aria-checked")).toBe("true"));
    expect(screen.getByTestId("auth-language-es-BO").getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByTestId("auth-language-pt-BR")).toBeNull();
    await waitFor(() => expect(document.body.textContent).toContain("See availability"));
    expect(document.body.textContent).not.toContain("Ver disponibilidad");
    expect(seen).toBe("en-US");
  });
});

describe("V69, V70, V74, V79 · public microsite", () => {
  it("V70 · the hours have their own heading (not «Zona de cobertura») and name the days in English for an English reader", async () => {
    renderApp(<PartnerScreen slug="dulce-sol" onNavigate={() => undefined} />, publicWorld().client, GUEST, "en-US");
    const hours = await screen.findByTestId("partner-hours");
    expect(within(hours).getByRole("heading", { level: 2 }).textContent).toBe("Opening hours");
    expect(hours.textContent).toContain("Mon, Tue, Fri 09:00-18:00");
    expect(screen.getByTestId("partner-coverage").textContent).not.toMatch(/09:00/);
  });

  it("V79 · the catalogue and the offer are titled with the offer's name; the summary reads under it", async () => {
    const first = renderApp(<CatalogScreen slug="dulce-sol" onNavigate={() => undefined} />, publicWorld().client, GUEST);
    const offer = await screen.findByTestId(`offer-${L1}`);
    expect(within(offer).getByRole("heading", { level: 2 }).textContent).toBe("Torta de bodas");
    expect(offer.textContent).toContain(card.summary);
    first.unmount();
    renderApp(<OfferScreen slug="dulce-sol" sku={L1} onNavigate={() => undefined} />, publicWorld().client, GUEST);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Torta de bodas");
  });

  it("V79 · the quote form lists each offer by its name, not by its summary", async () => {
    renderApp(<QuoteScreen slug="dulce-sol" preselected={L1} onNavigate={() => undefined} />, publicWorld().client, GUEST);
    const items = await screen.findByTestId("quote-items");
    expect(items.textContent).toContain("Torta de bodas");
    expect(items.textContent).not.toContain(card.summary);
    expect(screen.getByTestId("quote-summary").textContent).not.toContain(card.summary);
  });

  it("V69, V74 · the agenda names the zone as the portal does (one name, «hora de» once) and its legend shows a sample of each kind of day", async () => {
    renderApp(<AgendaScreen slug="dulce-sol" onNavigate={() => undefined} />, publicWorld().client, GUEST);
    await screen.findByTestId("agenda-grid");
    expect(document.body.textContent).toContain("Los días libres siguen la zona del proveedor: hora de Bolivia.");
    expect(document.body.textContent).not.toMatch(/America\/La_Paz|hora de hora|hora de La Paz/);
    const legend = screen.getByTestId("agenda-legend");
    for (const kind of ["free", "blocked", "full"]) expect(within(legend).getByTestId(`agenda-legend-${kind}`)).toBeTruthy();
  });

  it("V69 · in English the agenda's sentence carries the same zone name as the portal, «Time» once", async () => {
    renderApp(<AgendaScreen slug="dulce-sol" onNavigate={() => undefined} />, publicWorld().client, GUEST, "en-US");
    await screen.findByTestId("agenda-grid");
    expect(document.body.textContent).toContain("Free days follow the vendor's time zone: Bolivia Time.");
    expect(document.body.textContent).not.toMatch(/America\/La_Paz|in Bolivia Time time/);
  });

  it("the month title raises only its first letter («… de 2026», never «… De 2026»)", async () => {
    renderApp(<AgendaScreen slug="dulce-sol" onNavigate={() => undefined} />, publicWorld().client, GUEST);
    const title = (await screen.findByTestId("agenda-month")).textContent ?? "";
    expect(title).toMatch(/^\p{Lu}\p{Ll}+ de \d{4}$/u);
  });

  it("inside a sentence the month keeps its lower case («Calendario de diciembre de 2026»)", async () => {
    renderApp(<AgendaScreen slug="dulce-sol" onNavigate={() => undefined} />, publicWorld().client, GUEST);
    const grid = await screen.findByTestId("agenda-grid");
    expect(grid.getAttribute("aria-label")).toMatch(/^Calendario de \p{Ll}+ de \d{4}$/u);
  });

  it("the grid follows the contract (`CalendarDay.weekday`, 0 = Sunday, as the backend's `weekdayOf`): 1 Feb 2027, a Monday, sits under the second column", async () => {
    renderApp(<AgendaScreen slug="dulce-sol" onNavigate={() => undefined} />, publicWorld().client, GUEST);
    const grid = await screen.findByTestId("agenda-grid");
    expect(new Date(Date.UTC(2027, 1, 1)).getUTCDay()).toBe(1);
    const heads = (grid.firstElementChild as HTMLElement).children;
    expect(heads[0]?.textContent).toMatch(/^dom/i);
    // The cell of the 1st is preceded by exactly one empty cell (Sunday).
    const cell = screen.getByTestId("day-2027-02-01").parentElement as HTMLElement;
    expect(Array.from((cell.parentElement as HTMLElement).children).indexOf(cell)).toBe(1);
  });

  it("dayLook: blocked and full differ in shape, not only in colour", () => {
    const palette = colors.light;
    const blocked = dayLook("blocked", palette);
    const full = dayLook("full", palette);
    expect(blocked.cell).toMatchObject({ borderStyle: "dashed" });
    expect(blocked.text).toMatchObject({ textDecorationLine: "line-through" });
    expect(full.cell).toMatchObject({ borderStyle: "solid" });
    expect(full.text).toMatchObject({ textDecorationLine: "none" });
  });

  // V74: before, blocked was a dashed `border` edge on the canvas (1.2:1 on light, 1.4:1 on dark). The roles are pinned here for the app and
  // in apps/seo-web/tests/p5-ficha-web.test.tsx for the public site, which paints the same roles.
  it.each(["light", "dark"] as const)("V74 · AGENDA_DAY_ROLES: edge 3:1 on the page and the card, number 4.5:1, mark 3:1, never the divider, %s", (scheme) => {
    const palette = colors[scheme];
    for (const [kind, look] of Object.entries(AGENDA_DAY_ROLES) as [string, { edge: keyof typeof palette; ground: keyof typeof palette; ink: keyof typeof palette; mark?: keyof typeof palette }][]) {
      expect(look.edge, `${kind} is never outlined with the decorative divider`).not.toBe("border");
      for (const ground of ["canvas", "surface"] as const) expect(contrastRatio(palette[look.edge], palette[ground]), `${scheme} ${kind} edge on ${ground}`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(palette[look.ink], palette[look.ground]), `${scheme} ${kind} number`).toBeGreaterThanOrEqual(4.5);
      if (look.mark) expect(contrastRatio(palette[look.mark], palette[look.ground]), `${scheme} ${kind} mark`).toBeGreaterThanOrEqual(3);
    }
    expect(Object.keys(AGENDA_DAY_ROLES).sort()).toEqual(["blocked", "free", "full"]);
  });

  it.each(["light", "dark"] as const)("V74 · dayLook paints the roles of AGENDA_DAY_ROLES; every sample stands apart from the page at 3:1 (WCAG 1.4.11), %s", (scheme) => {
    const palette = colors[scheme];
    for (const kind of ["free", "blocked", "full"] as const) {
      const look = AGENDA_DAY_ROLES[kind];
      const { cell, text, mark } = dayLook(kind, palette) as { cell: { borderColor: string; backgroundColor: string }; text: { color: string }; mark: { backgroundColor: string } };
      expect(cell, kind).toMatchObject({ borderColor: palette[look.edge], backgroundColor: palette[look.ground] });
      expect(text.color, kind).toBe(palette[look.ink]);
      expect(cell.borderColor, `${kind} is never outlined with the decorative divider`).not.toBe(palette.border);
      for (const ground of [palette.canvas, palette.surface]) expect(contrastRatio(cell.borderColor, ground), `${scheme} ${kind} edge`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(text.color, cell.backgroundColor), `${scheme} ${kind} number`).toBeGreaterThanOrEqual(4.5);
      if (kind === "full") expect(contrastRatio(mark.backgroundColor, cell.backgroundColor), `${scheme} full bar`).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("V75 · the radius filter only where a location can be used", () => {
  it("without geolocation (the app on a phone) and no location in the search, there is no «Radio»", () => {
    vi.stubGlobal("navigator", { ...globalThis.navigator, geolocation: undefined });
    renderApp(<SearchForm values={{}} onNavigate={() => undefined} />, fakeClient({}).client, GUEST);
    expect(screen.queryByTestId("directory-radius")).toBeNull();
    expect(screen.queryByTestId("near-me")).toBeNull();
  });

  it("with geolocation, or with a location already in the search, the radius is offered", () => {
    vi.stubGlobal("navigator", { ...globalThis.navigator, geolocation: { getCurrentPosition: () => undefined } });
    const first = renderApp(<SearchForm values={{}} onNavigate={() => undefined} />, fakeClient({}).client, GUEST);
    expect(screen.getByTestId("directory-radius")).toBeTruthy();
    first.unmount();
    vi.stubGlobal("navigator", { ...globalThis.navigator, geolocation: undefined });
    renderApp(<SearchForm values={{ lat: "-16.50", lng: "-68.15" }} onNavigate={() => undefined} />, fakeClient({}).client, GUEST);
    expect(screen.getByTestId("directory-radius")).toBeTruthy();
  });
});

describe("V69, V70 · shared helpers", () => {
  it("the zone's name has a single source (@rsvp/i18n/format): query-hooks no longer carries its own copy", () => {
    expect("timeZoneName" in queryHooks).toBe(false);
    expect("timeZoneCity" in queryHooks).toBe(false);
  });


  it("the portal reads the weekday list through one typed helper, with no cast (review 70ccea9)", () => {
    const sources = ["../src/provider/microsite-screen.tsx", "../src/provider/agenda-screen.tsx"].map((file) => readFileSync(resolve(__dirname, file), "utf8"));
    for (const source of sources) {
      expect(source).toContain('translationList(locale, "portal.agenda.weekday")');
      expect(source).not.toContain("returnObjects");
    }
  });

  it("hoursLines names the days in the reader's language", () => {
    const hours = { weekly: [{ weekdays: [5, 1], opens: "09:00", closes: "18:00" }] };
    expect(hoursLines(hours)).toEqual(["Lun, Vie 09:00-18:00"]);
    expect(hoursLines(hours, "en-US")).toEqual(["Mon, Fri 09:00-18:00"]);
    expect(weekdayShort(0, "es-BO")).toBe("Dom");
  });
});
