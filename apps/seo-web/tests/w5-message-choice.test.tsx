// @vitest-environment jsdom
import axe from "axe-core";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "@rsvp/i18n/server";
import { MARKETPLACE_ORIGIN_KEY, type GiftItem } from "@rsvp/query-hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GiftExperience } from "../components/gift/gift-experience";
import { PartnerMicrosite } from "../components/partner-microsite";
import { partnerFromListings } from "../lib/partner";

/**
 * W5-1 and W5-3 (plan WhatsApp 04-12 §2.6, flow a) on the public site: «Escribir por WhatsApp» is a disclosure that, without JavaScript, still links to
 * /r with the provider's default message, and with it lists the provider's messages and DOne's, shows the final text (the shared core, the values /r
 * fills in) and links to /r with the chosen `template`. Never a `wa.me`, never the visitor's data.
 */
const LISTING = "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11";
const PROVIDER = "0d000000-0000-4000-8000-0000000000aa";
const OWN = "own:0c000000-0000-4000-8000-000000000001";
const DONE = "done:done.provider.inbound.general.consulta";
const CELEBRATION = "0b7e7c3a-5d2f-4c1e-9a8b-2f6d4e1c3a90";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const templates = (messageCase: string, locale: string) => ({
  messageCase, locale,
  default: { templateRef: null, text: "Hola {proveedor}, vengo de DOne. Quisiera saber más de lo que ofrecen." },
  items: [
    { templateRef: OWN, source: "own", name: locale === "pt-BR" ? "Consulta" : "Consulta rápida", text: locale === "pt-BR" ? "Olá {proveedor}, vocês têm {producto}? É para {celebracion}." : "Hola {proveedor}, ¿tienen {producto} disponible? Es para {celebracion}." },
    { templateRef: DONE, source: "done", name: "Consulta", text: "Hola {proveedor}, vengo de DOne. ¿Me cuentan qué ofrecen para {celebracion}?" }
  ]
});
let templateCalls: URL[] = [];
let templatesAnswer: (url: URL) => Response = (url) => json(200, templates(url.searchParams.get("listingId") ? "PROVIDER_INBOUND_PRODUCT" : "PROVIDER_INBOUND_GENERAL", url.searchParams.get("locale") ?? "es-BO"));

beforeEach(() => {
  templateCalls = [];
  templatesAnswer = (url) => json(200, templates(url.searchParams.get("listingId") ? "PROVIDER_INBOUND_PRODUCT" : "PROVIDER_INBOUND_GENERAL", url.searchParams.get("locale") ?? "es-BO"));
  window.sessionStorage.clear(); window.localStorage.clear();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear(); });

const partner = () => partnerFromListings("eventos-andinos", [{ listingId: LISTING, providerSlug: "eventos-andinos", name: "Eventos Andinos", category: "CATERING", city: "Cochabamba", department: "Cochabamba", verified: true, destinations: ["WHATSAPP", "PHONE"], coverage: [], hours: [] } as never])!;
const query = (anchor: Element): Record<string, string> => Object.fromEntries(new URL(anchor.getAttribute("href")!, "https://done.example").searchParams);

function stubCatalog(extra: (url: URL) => Response | undefined = () => undefined) {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "https://api.test");
    if (url.pathname.endsWith("/contact-templates")) { templateCalls.push(url); return templatesAnswer(url); }
    return extra(url) ?? json(404, { title: "Not found", status: 404 });
  }));
}
const openDisclosure = async (testId: string) => {
  const details = (await screen.findByTestId(testId)) as HTMLDetailsElement;
  act(() => { details.open = true; details.dispatchEvent(new Event("toggle")); });
  return details;
};

describe("W5-1 · the microsite", () => {
  it("without JavaScript the disclosure still links to /r with the provider's default message, the visitor's language and the general case", () => {
    const markup = renderToStaticMarkup(<PartnerMicrosite partner={partner()} t={createTranslator("en-US")} locale="en-US" />);
    const document = new DOMParser().parseFromString(markup, "text/html");
    const details = document.querySelector('[data-testid="partner-whatsapp"]')!;
    expect(details.tagName).toBe("DETAILS");
    expect(details.querySelector("summary")!.textContent).toBe("Message on WhatsApp");
    const link = details.querySelector('a[href^="/r/"]')!;
    expect(link.textContent).toBe("Open WhatsApp");
    expect(query(link)).toEqual({ destination: "WHATSAPP", surface: "PUBLIC_SITE", locale: "en-US", messageCase: "PROVIDER_INBOUND_GENERAL" });
    expect(link.getAttribute("rel")).toBe("sponsored nofollow noopener");
    expect(markup).not.toContain("wa.me");
    // The other contacts carry the language too.
    expect(query(document.querySelector('a[href*="destination=PHONE"]')!)).toMatchObject({ destination: "PHONE", locale: "en-US" });
  });

  it("opened: the provider's default first and checked, then its own and DOne's; the preview is the final text and the link follows the choice", async () => {
    stubCatalog();
    render(<PartnerMicrosite partner={partner()} t={createTranslator("es-BO")} locale="es-BO" />);
    await openDisclosure("partner-whatsapp");
    const group = await screen.findByTestId("partner-whatsapp-group");
    expect(templateCalls).toHaveLength(1);
    expect(templateCalls[0]!.pathname).toBe("/providers/eventos-andinos/contact-templates");
    expect(Object.fromEntries(templateCalls[0]!.searchParams)).toEqual({ messageCase: "PROVIDER_INBOUND_GENERAL", locale: "es-BO" });
    const radios = within(group).getAllByRole("radio") as HTMLInputElement[];
    expect(radios.map((radio) => radio.value)).toEqual(["default", OWN, DONE]);
    expect(radios[0]!.checked).toBe(true);
    expect(within(group).getByText("Del proveedor")).toBeTruthy();
    expect(within(group).getByText("De DOne")).toBeTruthy();
    expect(within(group).getByText("Por defecto")).toBeTruthy();
    expect(screen.getByTestId("partner-whatsapp-preview").textContent).toBe("Hola Eventos Andinos, vengo de DOne. Quisiera saber más de lo que ofrecen.");
    const open = screen.getByRole("link", { name: "Abrir WhatsApp para escribir a Eventos Andinos" });
    expect(query(open)).not.toHaveProperty("template");
    fireEvent.click(radios[2]!);
    // {celebracion} is empty on the public page (no celebration): the core drops it with the word that introduced it, as /r does.
    expect(screen.getByTestId("partner-whatsapp-preview").textContent).toBe("Hola Eventos Andinos, vengo de DOne. ¿Me cuentan qué ofrecen?");
    expect(screen.getByTestId("partner-whatsapp-count").textContent).toBe(`${Array.from("Hola Eventos Andinos, vengo de DOne. ¿Me cuentan qué ofrecen?").length}/1000`);
    expect(query(screen.getByRole("link", { name: "Abrir WhatsApp para escribir a Eventos Andinos" }))).toEqual({ destination: "WHATSAPP", surface: "PUBLIC_SITE", locale: "es-BO", messageCase: "PROVIDER_INBOUND_GENERAL", template: DONE });
  });

  it("came from a celebration's marketplace tab: the link keeps that attribution and the celebration's slug whatever template is picked", async () => {
    window.sessionStorage.setItem(MARKETPLACE_ORIGIN_KEY, JSON.stringify({ celebrationId: CELEBRATION, at: Date.now(), slug: "ana-y-luis", eventType: "WEDDING" }));
    stubCatalog((url) => (url.pathname === "/celebrations/public/ana-y-luis" ? json(200, { celebrationId: CELEBRATION, slug: "ana-y-luis", timeZone: "America/La_Paz", content: { title: "Ana y Luis", eventDate: "2027-03-14T00:30:00Z" } }) : undefined));
    render(<PartnerMicrosite partner={partner()} t={createTranslator("es-BO")} locale="es-BO" />);
    await openDisclosure("partner-whatsapp");
    const group = await screen.findByTestId("partner-whatsapp-group");
    fireEvent.click(within(group).getAllByRole("radio")[2]!);
    // The date is the day in the celebration's zone (13 March in La Paz), as /r writes it.
    await waitFor(() => expect(screen.getByTestId("partner-whatsapp-preview").textContent).toBe("Hola Eventos Andinos, vengo de DOne. ¿Me cuentan qué ofrecen para Ana y Luis?"));
    expect(query(screen.getByRole("link", { name: "Abrir WhatsApp para escribir a Eventos Andinos" }))).toMatchObject({ surface: "CELEBRATION_SITE", celebrationId: CELEBRATION, celebrationSlug: "ana-y-luis", eventType: "WEDDING", template: DONE });
  });

  it("the templates cannot be read: the error is said, with a retry, and the link to /r still works (never a dead end)", async () => {
    templatesAnswer = () => json(503, { title: "Unavailable", status: 503 });
    stubCatalog();
    render(<PartnerMicrosite partner={partner()} t={createTranslator("es-BO")} locale="es-BO" />);
    await openDisclosure("partner-whatsapp");
    expect((await screen.findByTestId("partner-whatsapp-error")).textContent).toBe("No pudimos cargar los mensajes. Revisa tu conexión e inténtalo de nuevo.");
    expect(query(within(screen.getByTestId("partner-whatsapp")).getByRole("link", { name: "Abrir WhatsApp" }))).toMatchObject({ destination: "WHATSAPP" });
    templatesAnswer = (url) => json(200, templates("PROVIDER_INBOUND_GENERAL", url.searchParams.get("locale") ?? "es-BO"));
    fireEvent.click(screen.getByTestId("partner-whatsapp-retry"));
    expect(await screen.findByTestId("partner-whatsapp-group")).toBeTruthy();
  });

  it("the open panel has no structural accessibility violation (contrast is checked in the real browser)", async () => {
    stubCatalog();
    render(<PartnerMicrosite partner={partner()} t={createTranslator("es-BO")} locale="es-BO" />);
    await openDisclosure("partner-whatsapp");
    await screen.findByTestId("partner-whatsapp-group");
    const result = await axe.run(screen.getByTestId("partner-whatsapp"), { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious").map((violation) => violation.id)).toEqual([]);
  });
});

describe("W5-3 · a gift in pt-BR", () => {
  const ID = "11111111-2222-4333-8444-555555555555";
  const gift: GiftItem = { id: ID, listId: "l", celebrationId: CELEBRATION, title: "Vajilla", price: { amountMinor: 45000, currency: "BOB" }, source: "CATALOGED", status: "AVAILABLE", availability: "AVAILABLE", version: 0, createdAt: "2026-11-01T00:00:00Z", productListingId: LISTING } as GiftItem;

  it("the guest reads the provider's messages and the final text in Portuguese, and /r gets locale=pt-BR and the chosen template", async () => {
    window.sessionStorage.setItem("rsvp.guest.credential.ana-luis", "guest-credential-0123456789");
    stubCatalog((url) => {
      if (url.pathname === `/listings/${LISTING}`) return json(200, { id: LISTING, providerId: PROVIDER, title: "Vajilla de cerámica", destinationTypes: ["WHATSAPP"] });
      if (url.pathname === `/providers/${PROVIDER}`) return json(200, { id: PROVIDER, slug: "ceramica-sol", name: "Cerâmica Sol" });
      if (url.pathname === "/celebrations/public/ana-luis") return json(200, { celebrationId: CELEBRATION, slug: "ana-luis", timeZone: "America/La_Paz", content: { title: "Ana e Luis" } });
      if (url.pathname.endsWith("/my-reservations")) return json(200, { items: [] });
      if (url.pathname.endsWith("/items")) return json(200, { items: [gift], partnerPriorityEnabled: true });
      return undefined;
    });
    render(<GiftExperience slug="ana-luis" celebrationId={CELEBRATION} celebrationTitle="Ana e Luis" locale="pt-BR" />);
    await screen.findByText("Vajilla");
    await openDisclosure(`gift-whatsapp-${ID}`);
    const group = await screen.findByTestId(`gift-whatsapp-${ID}-group`);
    expect(templateCalls[0]!.pathname).toBe("/providers/ceramica-sol/contact-templates");
    expect(Object.fromEntries(templateCalls[0]!.searchParams)).toEqual({ listingId: LISTING, locale: "pt-BR" });
    expect(within(group).getByText("Do fornecedor")).toBeTruthy();
    expect(within(group).getByText("Mensagem do fornecedor")).toBeTruthy();
    fireEvent.click(within(group).getAllByRole("radio").find((radio) => (radio as HTMLInputElement).value === OWN)!);
    expect(screen.getByTestId(`gift-whatsapp-${ID}-preview`).textContent).toBe("Olá Cerâmica Sol, vocês têm Vajilla de cerámica? É para Ana e Luis.");
    const link = screen.getByRole("link", { name: "Abrir o WhatsApp para escrever para Cerâmica Sol" });
    expect(query(link)).toMatchObject({ destination: "WHATSAPP", surface: "GIFT_LIST", locale: "pt-BR", template: OWN, celebrationId: CELEBRATION, celebrationSlug: "ana-luis", giftItemId: ID, quantity: "1" });
    expect(Object.keys(query(link)).some((key) => /guest|token|phone|text/i.test(key))).toBe(false);
  });
});
