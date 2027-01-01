import axe from "axe-core";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Linking } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MOCK_VALID_TOKEN } from "@rsvp/testing/contract-mock";
import { renderMessage } from "@rsvp/forms/whatsapp";
import { contactChoices, inboundPreviewValues, PROVIDER_DEFAULT_REF, templateParam } from "@rsvp/query-hooks";
import { AppProviders } from "../src/platform/providers";
import { GuestLanguage } from "../src/guest/guest-language";
import { GuestGiftsScreen } from "../src/guest/gifts-screen";
import { clearGiftCredential, saveGiftCredential } from "../src/guest/gift-credential";
import { HostProviderSheetScreen } from "../src/host/providers/provider-sheet-screen";
import { isTemplateRef, partnerRedirectUrl } from "../src/platform/partner-link";
import { baseHandlers, CELEBRATION, fakeClient, GUEST, HttpFailure, renderApp, type Handler } from "./support";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { W5_DONE_REF, W5_OWN_REF, W5_PROVIDER_ID, contactTemplatesBody, w5ProviderRoutes } from "./w5-support";

/**
 * W5 · plan WhatsApp 04-12, flow (a) in the app: the host's provider sheet (W5-2) and the guest's gift list (W5-3) show the provider's messages and
 * DOne's, the final text in the reader's language, and open `/r` with the chosen `template` and the celebration's context; a refused opening is
 * shown with the message to copy (W5-5). Provider Catalog 3.19.0 is stood in by the fake gateway; the live walk is in «Pasos para Claude en el Mac».
 */
afterEach(() => { vi.restoreAllMocks(); });

const PROVIDER_ID = "11111111-1111-4111-8111-111111111111";
const LISTING = "22222222-2222-4222-8222-222222222222";
const CARD = { listingId: LISTING, providerId: PROVIDER_ID, providerSlug: "foto-andina", providerName: "Foto Andina", name: "Cobertura completa", category: "PHOTOGRAPHY", city: "Cochabamba", department: "Cochabamba", verified: true, summary: "Fotos y video", priceFrom: { amountMinor: 350_000, currency: "BOB" }, coverage: ["Cochabamba"], destinations: ["WHATSAPP", "EMAIL"] };
// The host's own default for the card is one of the offered ones here, so it starts checked under «Del proveedor».
const GENERAL = {
  messageCase: "PROVIDER_INBOUND_GENERAL", locale: "es-BO",
  default: { templateRef: W5_OWN_REF, text: "Hola {proveedor}, ¿tienen fecha libre el {fecha} para {celebracion}?" },
  items: [
    { templateRef: W5_OWN_REF, source: "own", name: "¿Tienen fecha?", text: "Hola {proveedor}, ¿tienen fecha libre el {fecha} para {celebracion}?" },
    { templateRef: "done:done.provider.inbound.general.consulta", source: "done", name: "Consulta", text: "Hola {proveedor}, vengo de DOne. ¿Me cuentan qué ofrecen en {ciudad}?" }
  ]
};

function hostSheet(extra: Readonly<Record<string, Handler>> = {}) {
  const { client, calls } = fakeClient({
    ...baseHandlers(CELEBRATION),
    "GET /providers": () => ({ items: [CARD], total: 1, page: 1, pageSize: 12 }),
    [`GET /providers/${PROVIDER_ID}`]: () => ({ id: PROVIDER_ID, name: "Foto Andina", currency: "BOB", timeZone: "America/La_Paz", status: "VERIFIED" }),
    "GET /providers/categories": () => ({ items: [{ code: "PHOTOGRAPHY", name: "Fotografía" }] }),
    // R6a: the member's read of the gift list carries the signed lead context; W5-2 puts it on the /r link so the host's click is not billed.
    "GET /gifts/celebrations/c-1/items": () => ({ items: [], partnerPriorityEnabled: false, leadContext: "ctx-firmado-del-miembro" }),
    // The public page /r reads with `celebrationSlug`: the event is on 14 March at 02:00 UTC, which is 13 March in La Paz.
    "GET /celebrations/public/ana-y-luis": () => ({ celebrationId: "c-1", slug: "ana-y-luis", timeZone: "America/La_Paz", content: { title: "Ana y Luis", eventDate: "2027-03-14T02:00:00Z" } }),
    "GET /providers/foto-andina/contact-templates": () => GENERAL,
    ...extra
  });
  renderApp(<HostProviderSheetScreen celebrationId="c-1" slug="foto-andina" onNavigate={vi.fn()} />, client);
  return { calls };
}

describe("W5-2 · the host writes to a provider from its sheet", () => {
  it("picks among the provider's messages and DOne's, reads the final text with the celebration (its date in its zone) and opens /r with the template and the context", async () => {
    const launch = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const { calls } = hostSheet();
    fireEvent.click(await screen.findByTestId("host-contact-WHATSAPP"));
    const group = await screen.findByTestId("provider-whatsapp-group");
    expect(calls.find((call) => call.path === "/providers/foto-andina/contact-templates")?.url).toBe("/providers/foto-andina/contact-templates?messageCase=PROVIDER_INBOUND_GENERAL&locale=es-BO");
    expect(within(group).getByText("Del proveedor")).toBeTruthy();
    expect(within(group).getByText("De DOne")).toBeTruthy();
    expect(within(group).getByRole("radio", { name: "¿Tienen fecha?, Por defecto" }).getAttribute("aria-checked")).toBe("true");
    await waitFor(() => expect(screen.getByTestId("provider-whatsapp-preview").textContent).toBe("Hola Foto Andina, ¿tienen fecha libre el 13 de marzo de 2027 para Ana y Luis?"));
    fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Foto Andina" }));
    expect(await screen.findByText("Abierto en WhatsApp")).toBeTruthy();
    const url = new URL(String(launch.mock.calls[0]?.[0]));
    expect(url.pathname).toBe(`/r/${LISTING}`);
    expect(Object.fromEntries(url.searchParams)).toEqual({ destination: "WHATSAPP", surface: "APP", celebrationId: "c-1", celebrationSlug: "ana-y-luis", eventType: "WEDDING", locale: "es-BO", template: W5_OWN_REF, messageCase: "PROVIDER_INBOUND_GENERAL", ctx: "ctx-firmado-del-miembro" });
    // PF-2: opened is not sent; there is no number to copy (it never reaches the app), only the message.
    expect(screen.getByTestId("provider-whatsapp-fallback-note").textContent).toBe("DOne no puede saber si el mensaje se envió. Si WhatsApp no se abrió, copia el mensaje y vuelve a intentarlo.");
    expect(screen.getByTestId("provider-whatsapp-fallback-message").textContent).toBe("Hola Foto Andina, ¿tienen fecha libre el 13 de marzo de 2027 para Ana y Luis?");
    expect(screen.queryByTestId("provider-whatsapp-fallback-number")).toBeNull();
  });

  it("another message: the link asks /r for that one; the provider's implicit default sends no template at all", async () => {
    const launch = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    hostSheet();
    fireEvent.click(await screen.findByTestId("host-contact-WHATSAPP"));
    fireEvent.click(await screen.findByTestId("provider-whatsapp-choice-done:done.provider.inbound.general.consulta"));
    // {ciudad} is not known for the card: the core drops it with «en», exactly as /r does.
    expect(screen.getByTestId("provider-whatsapp-preview").textContent).toBe("Hola Foto Andina, vengo de DOne. ¿Me cuentan qué ofrecen?");
    fireEvent.click(screen.getByTestId("provider-whatsapp-open"));
    await screen.findByText("Abierto en WhatsApp");
    expect(new URL(String(launch.mock.calls[0]?.[0])).searchParams.get("template")).toBe("done:done.provider.inbound.general.consulta");
  });

  it("W5-5 · WhatsApp refused by the system: «No pudimos abrir WhatsApp», the message to copy and a retry; another contact refused says so next to the buttons", async () => {
    vi.spyOn(Linking, "openURL").mockRejectedValue(new Error("No app can open this URL"));
    hostSheet();
    fireEvent.click(await screen.findByTestId("host-contact-WHATSAPP"));
    await screen.findByTestId("provider-whatsapp-group");
    fireEvent.click(screen.getByTestId("provider-whatsapp-open"));
    expect((await screen.findByTestId("provider-whatsapp-fallback-status")).textContent).toBe("No pudimos abrir WhatsApp");
    expect(screen.getByTestId("provider-whatsapp-fallback-note").textContent).toBe("Copia el mensaje y vuelve a intentarlo. Si sigue sin abrirse, usa otro medio de contacto del proveedor.");
    expect(screen.getByTestId("provider-whatsapp-fallback-copy-message")).toBeTruthy();
    expect(screen.getByTestId("provider-whatsapp-fallback-retry")).toBeTruthy();
    fireEvent.click(screen.getByTestId("provider-whatsapp-close"));
    fireEvent.click(screen.getByTestId("host-contact-EMAIL"));
    expect((await screen.findByTestId("host-contact-open-error")).textContent).toBe("No pudimos abrir el enlace. Revisa tu conexión e inténtalo de nuevo.");
  });

  it("the provider's messages cannot be read: the error is said with a retry, never an empty sheet", async () => {
    let fail = true;
    hostSheet({ "GET /providers/foto-andina/contact-templates": () => (fail ? new HttpFailure(503) : GENERAL) });
    fireEvent.click(await screen.findByTestId("host-contact-WHATSAPP"));
    expect((await screen.findByTestId("provider-whatsapp-error")).textContent).toContain("No pudimos cargar los mensajes");
    fail = false;
    fireEvent.click(screen.getByTestId("provider-whatsapp-retry-load"));
    expect(await screen.findByTestId("provider-whatsapp-group")).toBeTruthy();
  });

  it("the open picker has no structural accessibility violation (contrast and screen readers are checked on devices)", async () => {
    hostSheet();
    fireEvent.click(await screen.findByTestId("host-contact-WHATSAPP"));
    await screen.findByTestId("provider-whatsapp-group");
    const result = await axe.run(screen.getByTestId("provider-whatsapp"), { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious").map((violation) => violation.id)).toEqual([]);
  });
});

describe("W5-3 · a guest in pt-BR asks for a gift by WhatsApp", () => {
  const GIFT = "11111111-2222-4333-8444-555555555555";
  const PRODUCT = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
  const VARIANT = "33333333-4444-4555-8666-777777777777";
  it("reads the messages and the final text in Portuguese; /r gets locale=pt-BR, the template and the gift's context; the version is noted", async () => {
    clearGiftCredential("ana-luis"); saveGiftCredential("ana-luis", MOCK_VALID_TOKEN); resetSecureStore();
    const launch = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const { client, calls } = fakeClient({
      "GET /celebrations/public/ana-luis": () => ({ celebrationId: "c-1", slug: "ana-luis", timeZone: "America/La_Paz", content: { title: "Ana e Luis" } }),
      "GET /gifts/celebrations/c-1/items": () => ({ items: [{ id: GIFT, listId: "l", celebrationId: "c-1", title: "Vajilla", price: { amountMinor: 45000, currency: "BOB" }, source: "CATALOGED", status: "AVAILABLE", availability: "AVAILABLE", version: 0, createdAt: "2026-11-01T00:00:00Z", productListingId: PRODUCT, variantCode: VARIANT }], partnerPriorityEnabled: true, deliveryNotes: "Entregar no salão" }),
      "GET /gifts/celebrations/c-1/my-reservations": () => ({ items: [] }),
      [`GET /listings/${PRODUCT}`]: () => ({ id: PRODUCT, providerId: W5_PROVIDER_ID, title: "Vajilla de cerámica", destinationTypes: ["WHATSAPP"] }),
      ...w5ProviderRoutes("ceramica-sol", "Cerâmica Sol")
    });
    render(<AppProviders client={client} claims={GUEST} locale="es-BO"><GuestLanguage device={["pt-BR"]}><GuestGiftsScreen slug="ana-luis" token={MOCK_VALID_TOKEN} onNavigate={vi.fn()} /></GuestLanguage></AppProviders>);
    fireEvent.click(await screen.findByTestId(`whatsapp-${GIFT}`));
    const group = await screen.findByTestId("provider-whatsapp-group");
    expect(calls.find((call) => call.path === "/providers/ceramica-sol/contact-templates")?.url).toBe(`/providers/ceramica-sol/contact-templates?listingId=${PRODUCT}&locale=pt-BR`);
    expect(within(group).getByText("Do fornecedor")).toBeTruthy();
    expect(within(group).getByText("Mensagem do fornecedor")).toBeTruthy();
    expect(screen.getByTestId("provider-whatsapp-preview-note").textContent).toBe("No WhatsApp, a mensagem também cita a versão que você escolheu.");
    fireEvent.click(screen.getByTestId(`provider-whatsapp-choice-${W5_DONE_REF}`));
    // The provider's Portuguese text, with the product's price in the guest's language (pt-BR writes it like es-BO), the units and the celebration, as /r fills them.
    expect(screen.getByTestId("provider-whatsapp-preview").textContent).toBe("Olá Cerâmica Sol, vim pela DOne. Quero presentear Vajilla de cerámica × 1, preço Bs 450, para Ana e Luis.");
    fireEvent.click(screen.getByRole("button", { name: "Abrir o WhatsApp para escrever para Cerâmica Sol" }));
    expect(await screen.findByText("Aberto no WhatsApp")).toBeTruthy();
    const url = new URL(String(launch.mock.calls[0]?.[0]));
    expect(Object.fromEntries(url.searchParams)).toEqual({ destination: "WHATSAPP", surface: "GIFT_LIST", celebrationId: "c-1", celebrationSlug: "ana-luis", giftItemId: GIFT, variant: VARIANT, quantity: "1", locale: "pt-BR", template: W5_DONE_REF });
  });
});

describe("W5-4 · links and the preview's values", () => {
  it("partnerRedirectUrl sends a valid template and only the general case; a malformed one or another case is never sent", () => {
    const query = (url: string) => Object.fromEntries(new URL(url).searchParams);
    expect(query(partnerRedirectUrl(LISTING, { destination: "WHATSAPP", surface: "APP", template: W5_OWN_REF, messageCase: "PROVIDER_INBOUND_GENERAL" }))).toEqual({ destination: "WHATSAPP", surface: "APP", template: W5_OWN_REF, messageCase: "PROVIDER_INBOUND_GENERAL" });
    for (const template of ["Hola {proveedor}", "own:x", "done:", `done:${"a".repeat(116)}`, "own:0c000000-0000-4000-8000-00000000000Z"]) {
      expect(isTemplateRef(template)).toBe(false);
      expect(new URL(partnerRedirectUrl(LISTING, { destination: "WHATSAPP", surface: "APP", template })).searchParams.has("template")).toBe(false);
    }
    expect(new URL(partnerRedirectUrl(LISTING, { destination: "WHATSAPP", surface: "APP", messageCase: "HOST_INVITATION" as never })).searchParams.has("messageCase")).toBe(false);
  });

  it("the preview uses the values /r fills for each case, and the provider's implicit default goes without `template`", () => {
    const celebration = { title: "Ana y Luis", eventDate: "2027-03-14T02:00:00Z", timeZone: "America/La_Paz", deliveryNotes: "Entregar en el salón" };
    const offer = { title: "Cobertura", priceMinor: 125050, currency: "BOB" };
    expect(inboundPreviewValues("PROVIDER_INBOUND_GENERAL", { locale: "es-BO", providerName: "Foto Andina", offer, celebration })).toEqual({ proveedor: "Foto Andina", celebracion: "Ana y Luis", fecha: "13 de marzo de 2027", ciudad: "" });
    expect(inboundPreviewValues("PROVIDER_INBOUND_SERVICE", { locale: "en-US", providerName: "Foto Andina", offer, celebration })).toMatchObject({ servicio: "Cobertura", precio: "Bs 1,250.50", fecha: "March 13, 2027" });
    expect(inboundPreviewValues("PROVIDER_INBOUND_PRODUCT", { locale: "pt-BR", providerName: "Foto Andina", offer, celebration, quantity: 3 })).toMatchObject({ producto: "Cobertura", precio: "Bs 1.250,50", cantidad: "3", entrega: "Entregar en el salón" });
    const body = contactTemplatesBody();
    const { choices, defaultRef } = contactChoices(body as never, "Mensaje del proveedor");
    expect(defaultRef).toBe(PROVIDER_DEFAULT_REF);
    expect(choices.map((choice) => choice.ref)).toEqual([PROVIDER_DEFAULT_REF, W5_OWN_REF, W5_DONE_REF]);
    expect(templateParam(PROVIDER_DEFAULT_REF)).toBeUndefined();
    expect(templateParam(W5_OWN_REF)).toBe(W5_OWN_REF);
    // A variable without a value goes with the word that introduced it, as /r writes it (the shared core).
    expect(renderMessage(choices[0]!.text, inboundPreviewValues("PROVIDER_INBOUND_PRODUCT", { locale: "es-BO", providerName: "Sol", offer }), "PROVIDER_INBOUND_PRODUCT")).toBe("Hola Sol, vengo de DOne. Me interesa Cobertura.");
  });
});
