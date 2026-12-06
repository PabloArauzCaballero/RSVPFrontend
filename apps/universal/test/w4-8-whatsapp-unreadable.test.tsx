import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProviderCatalogComponents } from "@rsvp/contracts";
import { createTranslator } from "@rsvp/i18n/server";
import { ServicesScreen } from "../src/provider/services-screen";
import { ProductEditorScreen } from "../src/provider/product-editor/product-editor-screen";
import { whatsappFixable, whatsappNeedsFix } from "../src/provider/whatsapp-unreadable-notice";
import { writeLocal } from "../src/platform/local-store";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { resetRouter, routerCalls, setSearchParams } from "./stubs/expo-router";
import { fakeClient, GEO, HOST, renderApp, type Handler } from "./support";

vi.mock("../src/platform/pick-image", () => ({ pickImage: async () => null }));
vi.mock("../src/platform/file-drop", () => import("../src/platform/file-drop.web"));
vi.mock("../src/platform/pick-media", () => import("../src/platform/pick-media.web"));

/**
 * W4-8 (provider-catalog 3.20.0, BE #251, decision of 2026-12-06) · «Revisa tu número de WhatsApp». The owner's own view of an offer says
 * `whatsappReadable: false` when the stored WhatsApp cannot be read (the customer's button answers 404 at `/r`). The portal warns, says how
 * to fix it and opens the field; an absent field (no WhatsApp, or a catalog older than 3.20.0) never warns. The fixtures are typed with the
 * generated contract, so they cannot carry a field the vendored OpenAPI does not have. Against handlers, NOT the real catalog.
 */
type Listing = ProviderCatalogComponents["schemas"]["Listing"];
type Sheet = ProviderCatalogComponents["schemas"]["ProductSheet"];
const PID = "4f0f2d3d-0000-4000-8000-0000000000bb";
const SVC = "5e0f2d3d-0000-4000-8000-0000000000aa";
const PRD = "7a1e2b3c-0000-4000-8000-0000000000aa";
const OLD = "5e0f2d3d-0000-4000-8000-0000000000ac";
const OK = "5e0f2d3d-0000-4000-8000-0000000000ad";
const profile = { id: PID, slug: "dulce-sol", name: "Dulce Sol", status: "VERIFIED", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz", version: 1, ownerId: "u-host" };
const fulfillment = { responsible: "PROVIDER" as const, coverageZones: ["la-paz"], leadTimeDays: 2, conditions: "", disclaimer: "" };
const service = (id: string, title: string, extra: Partial<Listing> = {}): Listing => ({ id, providerId: PID, type: "SERVICE", category: "DECORATION", city: "la-paz", title, published: true, destinations: ["WHATSAPP"], version: 4, completeness: null, fulfillment, ...extra });
const SHEET: Sheet = {
  id: PRD, providerId: PID, type: "PRODUCT", category: "TABLEWARE", city: "la-paz", title: "Juego de 6 copas", titles: { "es-BO": "Juego de 6 copas" }, descriptions: { "es-BO": "Seis copas de cristal soplado." },
  published: true, disclaimer: "", version: 3, completeness: "COMPLETE", missing: [], featured: false, destinations: ["WHATSAPP"], whatsappReadable: false,
  priceMinor: 35000, currency: "BOB", stock: "AVAILABLE", giftIdeas: ["GLASSWARE"], variants: [], photos: [], whatsappTemplate: null,
  delivery: { coverageCities: ["la-paz"], leadTimeDays: 3, shippingCostMinor: 0, pickupAvailable: false, conditions: {} }
} as Sheet;
const sheetOf = (listing: Listing): Sheet => ({ ...listing, titles: { "es-BO": listing.title }, descriptions: {}, whatsappTemplate: null, photos: [], disclaimer: "", featured: false, missing: [] } as Sheet);

const base = (listings: () => readonly Listing[], extra: Record<string, Handler> = {}): Record<string, Handler> => ({
  "GET /providers/mine": () => ({ items: [profile] }),
  [`GET /providers/${PID}`]: () => profile,
  [`GET /providers/${PID}/listings`]: () => ({ items: listings() }),
  [`GET /providers/${PID}/whatsapp-template`]: () => ({ providerId: PID, template: null, defaultTemplate: { "es-BO": "Hola {proveedor}, quiero {producto}" }, variables: [] }),
  [`GET /providers/${PID}/message-templates`]: () => ({ items: [], defaults: {}, limits: { perCase: 10, offered: 3 } }),
  "GET /providers/geo": () => GEO,
  "GET /providers/categories": () => ({ items: [{ code: "DECORATION", name: "Decoración", listingType: "SERVICE" }, { code: "TABLEWARE", name: "Vajilla", listingType: "PRODUCT" }] }),
  "GET /providers/gift-ideas": () => ({ items: [] }),
  ...extra
});

// jsdom has no layout, so `scrollIntoView` does not exist: record who asks to be scrolled into view, and how.
let scrolled: { node: Element; options: unknown }[] = [];
beforeEach(async () => {
  resetSecureStore(); resetRouter(); await writeLocal("rsvp.provider.u-host", PID);
  scrolled = [];
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, writable: true, value(this: Element, options: unknown) { scrolled.push({ node: this, options }); } });
});
afterEach(() => { cleanup(); delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView; });

describe("W4-8 · whatsappNeedsFix", () => {
  it("warns only on an explicit false: absent (no WhatsApp, or a catalog before 3.20.0) and true never warn", () => {
    expect(whatsappNeedsFix({ whatsappReadable: false })).toBe(true);
    expect(whatsappNeedsFix({ whatsappReadable: true })).toBe(false);
    expect(whatsappNeedsFix({})).toBe(false);
    expect(whatsappNeedsFix(undefined)).toBe(false);
  });

  it("whatsappFixable is THE rule of every place that warns: unreadable AND fixable from the portal (an administrator's hide still can be fixed)", () => {
    expect(whatsappFixable({ type: "SERVICE", completeness: null, whatsappReadable: false })).toBe(true);
    expect(whatsappFixable({ type: "PRODUCT", completeness: "COMPLETE", whatsappReadable: false })).toBe(true);
    expect(whatsappFixable({ type: "PRODUCT", completeness: "INCOMPLETE", whatsappReadable: false })).toBe(true);
    // R8b: the owner still edits the sheet (PATCH accepted, HIDDEN_BY_ADMIN survives the edit) and «show» brings the button back.
    expect(whatsappFixable({ type: "PRODUCT", completeness: "HIDDEN_BY_ADMIN", whatsappReadable: false })).toBe(true);
    // Nothing the portal can edit: hidden by the platform (R1), own catalog without a sheet, a product with no sheet at all.
    expect(whatsappFixable({ type: "SERVICE", completeness: null, hiddenReason: "CATEGORY_TYPE_MISMATCH", whatsappReadable: false })).toBe(false);
    expect(whatsappFixable({ type: "PRODUCT", completeness: "INCOMPLETE", incompleteReason: "OWN_CATALOG_NO_SHEET", whatsappReadable: false })).toBe(false);
    expect(whatsappFixable({ type: "PRODUCT", completeness: null, whatsappReadable: false })).toBe(false);
    // And never without an explicit false.
    expect(whatsappFixable({ type: "PRODUCT", completeness: "HIDDEN_BY_ADMIN", whatsappReadable: true })).toBe(false);
    expect(whatsappFixable({ type: "SERVICE", completeness: null })).toBe(false);
    expect(whatsappFixable(undefined)).toBe(false);
  });

  it("has its words in es-BO, en-US and pt-BR (never the fallback key)", () => {
    const titles = (["es-BO", "en-US", "pt-BR"] as const).map((locale) => createTranslator(locale)("providerMessages.unreadable.title"));
    expect(titles).toEqual(["Revisa tu número de WhatsApp", "Check your WhatsApp number", "Confira seu número de WhatsApp"]);
    for (const locale of ["es-BO", "en-US", "pt-BR"] as const) {
      const t = createTranslator(locale);
      for (const key of ["bodyOffer", "body", "how", "howHere", "fix", "fixOffer"]) expect(t(`providerMessages.unreadable.${key}`, { title: "X" })).not.toContain("providerMessages.");
    }
  });
});

describe("W4-8 · Ofertas: «Revisa tu número de WhatsApp»", () => {
  it("names the offer whose WhatsApp cannot be read, in a named status region; an old server (no field) and a readable one do not warn", async () => {
    const listings = [service(SVC, "Decoración de salón", { whatsappReadable: false }), service(OLD, "Arreglos florales"), service(OK, "Torta de bodas", { whatsappReadable: true })];
    const { client } = fakeClient(base(() => listings));
    renderApp(<ServicesScreen />, client, HOST);
    const notice = await screen.findByRole("status", { name: "Revisa tu número de WhatsApp" });
    expect(notice.getAttribute("data-testid")).toBe(`listing-whatsapp-unreadable-${SVC}`);
    expect(within(screen.getByTestId(`listing-${SVC}`)).getByRole("status", { name: "Revisa tu número de WhatsApp" })).toBe(notice);
    expect(notice.textContent).toContain("No podemos leer el número de WhatsApp guardado en «Decoración de salón», así que tus clientes no pueden abrir el chat desde esta oferta.");
    expect(notice.textContent).toContain("vuelve a escribir tu número con el código de país y guarda");
    expect(within(notice).getByRole("button", { name: "Volver a escribir el número de WhatsApp de «Decoración de salón»" })).toBeTruthy();
    // Never an interrupting alert, and only one offer warns.
    expect(screen.getAllByRole("status", { name: "Revisa tu número de WhatsApp" })).toHaveLength(1);
    expect(screen.queryByTestId(`listing-whatsapp-unreadable-${OLD}`)).toBeNull();
    expect(screen.queryByTestId(`listing-whatsapp-unreadable-${OK}`)).toBeNull();
  });

  it("in en-US it says the same in English", async () => {
    const { client } = fakeClient(base(() => [service(SVC, "Hall decoration", { whatsappReadable: false })]));
    renderApp(<ServicesScreen />, client, HOST, "en-US");
    const notice = await screen.findByRole("status", { name: "Check your WhatsApp number" });
    expect(notice.textContent).toContain("We can't read the WhatsApp number saved for «Hall decoration»");
    expect(within(notice).getByRole("button", { name: "Enter the WhatsApp number of «Hall decoration» again" })).toBeTruthy();
  });

  it("«Volver a escribir el número» opens the service's WhatsApp field with the focus; the PATCH sends E.164 with If-Match and the warning goes away", async () => {
    let readable = false;
    const listings = (): readonly Listing[] => [service(SVC, "Decoración de salón", { whatsappReadable: readable })];
    const { client, calls } = fakeClient(base(listings, {
      [`GET /providers/${PID}/listings/${SVC}`]: () => sheetOf(listings()[0] as Listing),
      [`PATCH /providers/${PID}/listings/${SVC}`]: () => { readable = true; return { ...sheetOf(listings()[0] as Listing), version: 5 }; }
    }));
    renderApp(<ServicesScreen />, client, HOST);
    fireEvent.click(await screen.findByTestId(`listing-whatsapp-unreadable-${SVC}-fix`));
    const editor = await screen.findByTestId(`service-contact-${SVC}`);
    // The editor shows its own notice beside the field (the row's would repeat it) and points to the field below.
    const inEditor = within(editor).getByRole("status", { name: "Revisa tu número de WhatsApp" });
    expect(inEditor.textContent).toContain("en el campo de WhatsApp de abajo");
    expect(screen.queryByTestId(`listing-whatsapp-unreadable-${SVC}`)).toBeNull();
    const input = within(editor).getByLabelText("WhatsApp");
    await waitFor(() => expect(document.activeElement).toBe(input));
    // Below 960 px the «Nueva oferta» bar is fixed at the bottom edge and `focus()` alone leaves the field behind it: it is centred too.
    await waitFor(() => expect(scrolled).toContainEqual({ node: input, options: { block: "center" } }));
    fireEvent.change(input, { target: { value: "70012345" } });
    fireEvent.click(within(editor).getByTestId(`service-contact-save-${SVC}`));
    expect(await within(editor).findByText("Contacto y mensaje guardados.")).toBeTruthy();
    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch?.headers.get("if-match")).toBe("\"4\"");
    expect(patch?.body).toMatchObject({ destinations: { WHATSAPP: "+59170012345" } });
    // The response says true: neither the editor nor the list (read again) warns.
    await waitFor(() => expect(within(editor).queryByRole("status", { name: "Revisa tu número de WhatsApp" })).toBeNull());
    fireEvent.click(screen.getByTestId(`listing-contact-${SVC}`));
    await waitFor(() => expect(screen.queryByTestId(`listing-whatsapp-unreadable-${SVC}`)).toBeNull());
  });

  it("the same rule as the sheet: a product hidden by an administrator warns (its owner can fix it), one hidden by the platform does not", async () => {
    const adminHidden: Listing = { id: PRD, providerId: PID, type: "PRODUCT", category: "TABLEWARE", city: "la-paz", title: "Juego de 6 copas", published: false, destinations: ["WHATSAPP"], version: 3, completeness: "HIDDEN_BY_ADMIN", missing: [], whatsappReadable: false };
    const platformHidden = service(OLD, "Arreglos florales", { published: false, hiddenReason: "CATEGORY_TYPE_MISMATCH", whatsappReadable: false });
    const { client } = fakeClient(base(() => [adminHidden, platformHidden]));
    renderApp(<ServicesScreen />, client, HOST);
    const notice = await screen.findByTestId(`listing-whatsapp-unreadable-${PRD}`);
    expect(notice.getAttribute("role")).toBe("status");
    expect(screen.getByTestId(`listing-hidden-${OLD}`)).toBeTruthy();
    expect(screen.queryByTestId(`listing-whatsapp-unreadable-${OLD}`)).toBeNull();
    fireEvent.click(within(notice).getByRole("button", { name: "Volver a escribir el número de WhatsApp de «Juego de 6 copas»" }));
    expect(routerCalls).toContainEqual({ method: "push", target: `/portal/productos/${PRD}?paso=contacto` });
  });

  it("a product's warning opens the «Contacto» step of its sheet", async () => {
    const product: Listing = { id: PRD, providerId: PID, type: "PRODUCT", category: "TABLEWARE", city: "la-paz", title: "Juego de 6 copas", published: true, destinations: ["WHATSAPP"], version: 3, completeness: "COMPLETE", missing: [], whatsappReadable: false };
    const { client } = fakeClient(base(() => [product]));
    renderApp(<ServicesScreen />, client, HOST);
    fireEvent.click(await screen.findByTestId(`listing-whatsapp-unreadable-${PRD}-fix`));
    expect(routerCalls).toContainEqual({ method: "push", target: `/portal/productos/${PRD}?paso=contacto` });
  });
});

describe("W4-8 · ficha del producto", () => {
  it("the summary warns and opens «Contacto»; the step shows the warning beside the WhatsApp field", async () => {
    setSearchParams({ lid: PRD, paso: "resumen" });
    const { client } = fakeClient(base(() => [], { [`GET /providers/${PID}/listings/${PRD}`]: () => SHEET }));
    renderApp(<ProductEditorScreen />, client, HOST);
    const notice = await screen.findByRole("status", { name: "Revisa tu número de WhatsApp" });
    expect(notice.getAttribute("data-testid")).toBe("summary-whatsapp-unreadable");
    fireEvent.click(within(notice).getByRole("button", { name: "Volver a escribir el número" }));
    await waitFor(() => expect(routerCalls).toContainEqual({ method: "setParams", target: { paso: "contacto" } }));
    const inStep = await screen.findByTestId("contact-whatsapp-unreadable");
    expect(inStep.textContent).toContain("en el campo de WhatsApp de abajo");
    expect(screen.getByTestId("product-whatsapp")).toBeTruthy();
  });

  it("the same rule as the row: a sheet hidden by an administrator still warns in the summary and the step, beside the hidden notice", async () => {
    const hidden = { ...SHEET, published: false, completeness: "HIDDEN_BY_ADMIN", adminHiddenReason: "Fotos de otra tienda" } as Sheet;
    setSearchParams({ lid: PRD, paso: "resumen" });
    const { client } = fakeClient(base(() => [], { [`GET /providers/${PID}/listings/${PRD}`]: () => hidden }));
    renderApp(<ProductEditorScreen />, client, HOST);
    const notice = await screen.findByTestId("summary-whatsapp-unreadable");
    expect(notice.getAttribute("role")).toBe("status");
    expect(screen.getByText(/Fotos de otra tienda/)).toBeTruthy();
    fireEvent.click(within(notice).getByRole("button", { name: "Volver a escribir el número" }));
    expect(await screen.findByTestId("contact-whatsapp-unreadable")).toBeTruthy();
  });

  it("«Guardar y seguir» in «Contacto» sends the number; the sheet the PATCH answers (true) replaces the cached one and the summary stops warning", async () => {
    setSearchParams({ lid: PRD, paso: "contacto" });
    // The GET keeps answering the old sheet: only the PATCH response (cached by `setQueryData`) can take the warning away.
    const { client, calls } = fakeClient(base(() => [], {
      [`GET /providers/${PID}/listings/${PRD}`]: () => SHEET,
      [`PATCH /providers/${PID}/listings/${PRD}`]: () => ({ ...SHEET, version: 4, whatsappReadable: true })
    }));
    renderApp(<ProductEditorScreen />, client, HOST);
    expect(await screen.findByTestId("contact-whatsapp-unreadable")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("WhatsApp para pedidos"), { target: { value: "70012345" } });
    fireEvent.click(screen.getByTestId("step-next"));
    await waitFor(() => expect(routerCalls).toContainEqual({ method: "setParams", target: { paso: "resumen" } }));
    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch?.headers.get("if-match")).toBe("\"3\"");
    expect(patch?.body).toMatchObject({ destinations: { WHATSAPP: "+59170012345" } });
    expect(await screen.findByTestId("summary-published")).toBeTruthy();
    expect(screen.queryByTestId("summary-whatsapp-unreadable")).toBeNull();
    expect(screen.queryByRole("status", { name: "Revisa tu número de WhatsApp" })).toBeNull();
    expect(calls.filter((call) => call.method === "GET" && call.path.endsWith(`/listings/${PRD}`))).toHaveLength(1);
  });

  it("a sheet from a catalog before 3.20.0 (no field) shows no warning in the summary or the step", async () => {
    const { whatsappReadable: _dropped, ...old } = SHEET;
    setSearchParams({ lid: PRD, paso: "contacto" });
    const { client } = fakeClient(base(() => [], { [`GET /providers/${PID}/listings/${PRD}`]: () => old }));
    renderApp(<ProductEditorScreen />, client, HOST);
    expect(await screen.findByTestId("product-whatsapp")).toBeTruthy();
    expect(screen.queryByTestId("contact-whatsapp-unreadable")).toBeNull();
    expect(screen.queryByRole("status", { name: "Revisa tu número de WhatsApp" })).toBeNull();
  });
});
