import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiClient, RequestOptions } from "@rsvp/api-client";
import { LIBRARY, MESSAGE_CASES, renderMessage } from "@rsvp/forms/whatsapp";
import { createContractMock, MOCK_PROVIDER_ID, PROVIDER_CASE_VARIABLES, type ContractMock, type MockQuote } from "@rsvp/testing/contract-mock";
import { MessagesScreen, caseLibrary, cleanTexts, draftProblems, effectiveDefault } from "../src/provider/messages-screen";
import { QuotesScreen, replyChoices, replyLocale, replyValues } from "../src/provider/quotes-screen";
import { ServicesScreen } from "../src/provider/services-screen";
import { inboundFallback, WhatsappTemplateField } from "../src/provider/product-editor/whatsapp-template-field";
import { previewMessage } from "../src/provider/product-editor/preview-card";
import { portalNav, PORTAL_ROUTES } from "../src/provider/routes";
import { writeLocal } from "../src/platform/local-store";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { contractClient, HOST, renderApp } from "./support";

/**
 * W4 · Portal del proveedor: mensajes de WhatsApp (plan WhatsApp 04-12, provider-catalog 3.19.0). The screens run against the contract mock
 * (`@rsvp/testing/contract-mock`, W4-7): a contract-shaped stand-in, NOT the real catalog (that run is in «Pasos para Claude en el Mac»).
 */
const PID = MOCK_PROVIDER_ID;
const LID = "5e0f2d3d-0000-4000-8000-0000000000aa";
const SID = "5e0f2d3d-0000-4000-8000-0000000000ab";
const profile = { id: PID, slug: "dulce-sol", name: "Dulce Sol", status: "VERIFIED", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz", version: 1, ownerId: "u-host" };
const LISTINGS = [
  { id: LID, providerId: PID, type: "SERVICE", category: "DECORATION", city: "la-paz", title: "Decoración de salón", published: true, priceFromMinor: 250_000, destinations: ["WHATSAPP"], version: 4, completeness: null },
  { id: SID, providerId: PID, type: "SERVICE", category: "DECORATION", city: "la-paz", title: "Arreglos florales", published: false, destinations: ["WHATSAPP", "OFFICIAL_SITE"], version: 2, completeness: null, fulfillment: { responsible: "PROVIDER", coverageZones: ["la-paz"], leadTimeDays: 2, conditions: "", disclaimer: "" } }
];
const BUSINESS = { providerId: PID, template: null, defaultTemplate: { "es-BO": LIBRARY.find((item) => item.id === "done.provider.inbound.product.regalo")?.text["es-BO"] ?? "" }, variables: [] };

interface Call { readonly method: string; readonly path: string; readonly headers: Headers; readonly body: unknown }
/** The portal's own reads (profile, offers, categories) answer here; every message-template, library and quote call goes to the contract mock. */
function portalClient(mock: ContractMock, extra: Readonly<Record<string, (call: Call) => unknown>> = {}): { readonly client: ApiClient; readonly calls: Call[] } {
  const { client: real } = contractClient(mock);
  const calls: Call[] = [];
  const client: ApiClient = {
    request: async <TResponse,>(path: string, options: RequestOptions<unknown> = {}): Promise<TResponse> => {
      const call = { method: options.method ?? "GET", path, headers: new Headers(options.headers), body: options.body };
      calls.push(call);
      const bare = path.split("?")[0] ?? path;
      const handler = extra[`${call.method} ${bare}`];
      if (handler) return handler(call) as TResponse;
      if (bare === "/providers/mine") return { items: [profile] } as TResponse;
      if (bare === `/providers/${PID}`) return profile as TResponse;
      if (bare === `/providers/${PID}/listings`) return { items: LISTINGS } as TResponse;
      if (bare === `/providers/${PID}/whatsapp-template`) return BUSINESS as TResponse;
      if (bare === "/providers/geo") return { country: "BO", items: [{ slug: "la-paz", name: "La Paz", department: "La Paz", departmentCode: "LP", capital: true }] } as TResponse;
      if (bare === "/providers/categories") return { items: [{ code: "DECORATION", name: "Decoración", listingType: "SERVICE" }] } as TResponse;
      return real.request<TResponse>(path, options as RequestOptions<never>);
    }
  };
  return { client, calls };
}

const newMock = (): ContractMock => createContractMock({ providerLibrary: LIBRARY, now: () => new Date("2026-12-05T12:00:00.000Z") });
const quote = (overrides: Partial<MockQuote> = {}): MockQuote => ({
  id: "q-1", providerId: PID, status: "REQUESTED", eventDate: "2027-03-20", guestCount: 120, budget: null, eventCity: "la-paz", listingIds: [LID], locale: "es-BO", contactName: "Ana", hasMessage: false,
  createdAt: "2026-12-01T15:00:00Z", contact: { name: "Ana", email: "ana@correo.bo", phone: "+591 70000000", whatsapp: "+59170000000" }, message: null, leadId: null, ...overrides
});

let openURL: ReturnType<typeof vi.spyOn>;
beforeEach(async () => { resetSecureStore(); await writeLocal("rsvp.provider.u-host", PID); openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true); });
afterEach(() => { openURL.mockRestore(); cleanup(); });

describe("W4-7 · contracts and the contract mock", () => {
  it("the mock's provider cases are the shared core's (no drifting copy)", () => {
    for (const [messageCase, variables] of Object.entries(PROVIDER_CASE_VARIABLES)) expect(variables).toEqual(MESSAGE_CASES[messageCase as keyof typeof MESSAGE_CASES].variables);
  });

  it("answers the new routes with the contract's rules: 401 without a bearer, 428 without If-Match, 412 with a stale version, 204 on delete", async () => {
    const mock = newMock();
    const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = { authorization: "Bearer host-jwt" }) => mock.handle({ method, path, headers, body });
    expect(call("GET", `/providers/${PID}/message-templates`, undefined, {}).status).toBe(401);
    const created = call("POST", `/providers/${PID}/message-templates`, { case: "PROVIDER_REPLY_QUOTE", name: "Respuesta", texts: { "es-BO": "Hola {cliente}" } });
    expect(created.status).toBe(201);
    const id = (created.body as { id: string }).id;
    expect(call("PUT", `/providers/${PID}/message-templates/${id}`, { name: "x", texts: { "es-BO": "Hola" } }).status).toBe(428);
    expect(call("PUT", `/providers/${PID}/message-templates/${id}`, { name: "x", texts: { "es-BO": "Hola" } }, { authorization: "Bearer host-jwt", "if-match": "\"7\"" }).status).toBe(412);
    expect(call("POST", `/providers/${PID}/message-templates`, { case: "PROVIDER_REPLY_QUOTE", name: "Malo", texts: { "es-BO": "Hola {producto}" } }).body).toMatchObject({ code: "UNKNOWN_TEMPLATE_VARIABLE", details: { variable: "{producto}" } });
    expect(call("POST", `/providers/${PID}/message-templates`, { case: "PROVIDER_REPLY_QUOTE", name: "Respuesta", texts: { "es-BO": "Hola" }, offerToClients: true }).status).toBe(422);
    expect(call("GET", "/providers/message-library?case=PROVIDER_REPLY_QUOTE&locale=pt-BR").status).toBe(200);
    expect(call("GET", "/providers/message-library?case=HOST_INVITATION").status).toBe(422);
    const offered = call("GET", "/providers/dulce-sol/contact-templates?messageCase=PROVIDER_INBOUND_SERVICE&locale=es-BO");
    expect(offered.body).toMatchObject({ messageCase: "PROVIDER_INBOUND_SERVICE", default: { templateRef: "done:done.provider.inbound.service.consulta" } });
    expect(JSON.stringify(offered.body)).not.toMatch(/wa\.me|\+591/);
    expect(call("DELETE", `/providers/${PID}/message-templates/${id}`).status).toBe(204);
  });
});

describe("W4-3 · «Mis mensajes»", () => {
  it("is a tab of «Mi ficha» at /portal/mensajes, named in its own namespace", () => {
    const business = portalNav((key: string) => key).find((item) => item.key === "business");
    expect(business?.tabs?.map((tab) => [tab.href, tab.label])).toContainEqual([PORTAL_ROUTES.messages, "providerMessages.nav"]);
    expect(PORTAL_ROUTES.messages).toBe("/portal/mensajes");
  });

  it("pure rules: the effective default per case, the local checks and only written languages sent", () => {
    expect(effectiveDefault({ items: [], defaults: {}, library: [] }, "PROVIDER_REPLY_QUOTE", true)).toEqual({ ref: "done:done.provider.reply.quote.basica", kind: "done" });
    expect(effectiveDefault({ items: [], defaults: {}, library: [] }, "PROVIDER_INBOUND_SERVICE", true)).toEqual({ ref: null, kind: "business" });
    expect(effectiveDefault({ items: [], defaults: { PROVIDER_INBOUND_SERVICE: "own:x" }, library: [] }, "PROVIDER_INBOUND_SERVICE", true)).toEqual({ ref: "own:x", kind: "own" });
    expect(draftProblems({ name: "", texts: {}, offer: false }, "PROVIDER_REPLY_QUOTE")).toEqual([{ kind: "name" }, { kind: "noText" }]);
    expect(draftProblems({ name: "A", texts: { "en-US": "Hi {producto}" }, offer: false }, "PROVIDER_REPLY_QUOTE")).toEqual([{ kind: "unknownVariable", locale: "en-US", variable: "{producto}" }]);
    expect(cleanTexts({ "es-BO": " Hola ", "en-US": "  ", "pt-BR": "" })).toEqual({ "es-BO": "Hola" });
    expect(caseLibrary(undefined, "PROVIDER_REPLY_THANKS").map((item) => item.templateRef)).toEqual(LIBRARY.filter((item) => item.case === "PROVIDER_REPLY_THANKS").map((item) => `done:${item.id}`));
  });

  it("shows DOne's library and the default per case; «Usar como base» creates an own template with POST (three languages, case, not offered)", async () => {
    const mock = newMock();
    const { client, calls } = portalClient(mock);
    renderApp(<MessagesScreen />, client, HOST);
    await screen.findByTestId("provider-messages");
    fireEvent.change(screen.getByTestId("message-case"), { target: { value: "PROVIDER_REPLY_QUOTE" } });
    expect(screen.getByTestId("message-default-line").textContent).toContain("(de DOne)");
    expect(screen.getByTestId("message-own-empty")).toBeTruthy();
    fireEvent.click(screen.getByTestId("message-base-done.provider.reply.quote.basica"));
    const editor = await screen.findByTestId("message-editor");
    expect((within(editor).getByTestId("message-name") as HTMLInputElement).value).not.toBe("");
    expect(within(editor).getByTestId("message-preview").textContent).toContain("Ana");
    fireEvent.change(within(editor).getByTestId("message-name"), { target: { value: "Mi respuesta" } });
    fireEvent.click(within(editor).getByTestId("message-save"));
    expect(await screen.findByText("Mensaje guardado.")).toBeTruthy();
    const post = calls.find((call) => call.method === "POST");
    expect(post?.body).toMatchObject({ case: "PROVIDER_REPLY_QUOTE", name: "Mi respuesta", offerToClients: false });
    expect(Object.keys((post?.body as { texts: object }).texts).sort()).toEqual(["en-US", "es-BO", "pt-BR"]);
    expect(await screen.findByText("Mi respuesta")).toBeTruthy();
  });

  it("an unknown variable is marked before saving; the catalog's 422 marks the variable in its language", async () => {
    const mock = newMock();
    const { client, calls } = portalClient(mock);
    renderApp(<MessagesScreen />, client, HOST);
    await screen.findByTestId("provider-messages");
    fireEvent.change(screen.getByTestId("message-case"), { target: { value: "PROVIDER_REPLY_THANKS" } });
    fireEvent.click(screen.getByTestId("message-add"));
    fireEvent.change(screen.getByTestId("message-name"), { target: { value: "Gracias" } });
    fireEvent.change(screen.getByTestId("message-text"), { target: { value: "Gracias {cliente} por {oferta}" } });
    fireEvent.click(screen.getByTestId("message-save"));
    expect(await screen.findByText(/\{oferta\} no existe en este caso/)).toBeTruthy();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    // The server stays the judge: a contact in the text comes back as 422 CONTACT_IN_TEXT with the fragment.
    fireEvent.change(screen.getByTestId("message-text"), { target: { value: "Gracias {cliente}, visita www.dulce.bo" } });
    fireEvent.click(screen.getByTestId("message-save"));
    expect(await screen.findByText(/«www\.dulce\.bo»/)).toBeTruthy();
    expect((screen.getByTestId("message-text") as HTMLTextAreaElement).value).toBe("Gracias {cliente}, visita www.dulce.bo");
  });

  it("edits with If-Match; 412 says somebody else changed it, loads the new version under what was typed, and the next save uses it", async () => {
    const mock = newMock();
    const { client, calls } = portalClient(mock);
    mock.handle({ method: "POST", path: `/providers/${PID}/message-templates`, headers: { authorization: "Bearer host-jwt" }, body: { case: "PROVIDER_INBOUND_SERVICE", name: "Consulta", texts: { "es-BO": "Hola {proveedor}" } } });
    const id = [...mock.state.provider.templates.keys()][0] ?? "";
    renderApp(<MessagesScreen />, client, HOST);
    await screen.findByTestId("provider-messages");
    fireEvent.change(screen.getByTestId("message-case"), { target: { value: "PROVIDER_INBOUND_SERVICE" } });
    fireEvent.click(await screen.findByTestId(`message-edit-${id}`));
    // Somebody else saves first (version 1 → 2).
    mock.handle({ method: "PUT", path: `/providers/${PID}/message-templates/${id}`, headers: { authorization: "Bearer host-jwt", "if-match": "\"1\"" }, body: { name: "Consulta", texts: { "es-BO": "Hola {proveedor}, ¿tienes {servicio}?" } } });
    fireEvent.change(screen.getByTestId("message-text"), { target: { value: "Hola {proveedor}, quiero {servicio}" } });
    fireEvent.click(screen.getByTestId("message-save"));
    expect(await screen.findByText("Otra persona cambió este mensaje mientras lo editabas.")).toBeTruthy();
    expect(calls.filter((call) => call.method === "PUT").at(-1)?.headers.get("if-match")).toBe("\"1\"");
    fireEvent.click(screen.getByTestId("message-reload"));
    expect(await screen.findByText(/Cargamos la versión nueva/)).toBeTruthy();
    expect((screen.getByTestId("message-text") as HTMLTextAreaElement).value).toBe("Hola {proveedor}, quiero {servicio}");
    fireEvent.click(screen.getByTestId("message-save"));
    expect(await screen.findByText("Mensaje guardado.")).toBeTruthy();
    expect(calls.filter((call) => call.method === "PUT").at(-1)?.headers.get("if-match")).toBe("\"2\"");
    expect(mock.state.provider.templates.get(id)?.texts["es-BO"]).toBe("Hola {proveedor}, quiero {servicio}");
  });

  it("«Usar por defecto», «Ofrecer a mis clientes» (at most 3) and «Borrar» with confirmation (the default goes back to DOne's)", async () => {
    const mock = newMock();
    const { client, calls } = portalClient(mock);
    for (const name of ["Uno", "Dos", "Tres", "Cuatro"]) mock.handle({ method: "POST", path: `/providers/${PID}/message-templates`, headers: { authorization: "Bearer host-jwt" }, body: { case: "PROVIDER_INBOUND_GENERAL", name, texts: { "es-BO": `Hola {proveedor} (${name})` }, offerToClients: name !== "Cuatro" } });
    const [first, , , fourth] = [...mock.state.provider.templates.values()];
    renderApp(<MessagesScreen />, client, HOST);
    await screen.findByTestId("provider-messages");
    fireEvent.change(screen.getByTestId("message-case"), { target: { value: "PROVIDER_INBOUND_GENERAL" } });
    const row = await screen.findByTestId(`message-own-${first?.id}`);
    expect(within(row).getByText("Lo ven tus clientes")).toBeTruthy();
    fireEvent.click(within(row).getByTestId(`message-menu-${first?.id}`));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Usar por defecto" }));
    expect(await screen.findByText("Listo: «Uno» es tu mensaje por defecto.")).toBeTruthy();
    expect(calls.find((call) => call.method === "PUT" && call.path.endsWith("/defaults/PROVIDER_INBOUND_GENERAL"))?.body).toEqual({ templateRef: first?.templateRef });
    fireEvent.click(within(screen.getByTestId(`message-own-${fourth?.id}`)).getByTestId(`message-menu-${fourth?.id}`));
    expect((await screen.findByRole("menuitem", { name: "Ofrecer a mis clientes" })).getAttribute("aria-disabled")).toBe("true");
    cleanup();
    renderApp(<MessagesScreen />, client, HOST);
    await screen.findByTestId("provider-messages");
    fireEvent.change(screen.getByTestId("message-case"), { target: { value: "PROVIDER_INBOUND_GENERAL" } });
    fireEvent.click(within(await screen.findByTestId(`message-own-${first?.id}`)).getByTestId(`message-menu-${first?.id}`));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Borrar" }));
    fireEvent.click(await screen.findByTestId("message-remove-confirm"));
    expect(await screen.findByText("Mensaje borrado.")).toBeTruthy();
    expect(mock.state.provider.templates.has(first?.id ?? "")).toBe(false);
    expect(mock.state.provider.defaults.PROVIDER_INBOUND_GENERAL).toBeUndefined();
  });

  it("at 10 own templates the case offers no new one and says why", async () => {
    const mock = newMock();
    for (let n = 0; n < 10; n += 1) mock.handle({ method: "POST", path: `/providers/${PID}/message-templates`, headers: { authorization: "Bearer host-jwt" }, body: { case: "PROVIDER_REPLY_AVAILABILITY", name: `M${n}`, texts: { "es-BO": "Hola {cliente}" } } });
    renderApp(<MessagesScreen />, portalClient(mock).client, HOST);
    await screen.findByTestId("provider-messages");
    fireEvent.change(screen.getByTestId("message-case"), { target: { value: "PROVIDER_REPLY_AVAILABILITY" } });
    expect(await screen.findByTestId("message-own-limit")).toBeTruthy();
    expect(screen.queryByTestId("message-add")).toBeNull();
  });

  it("a failed read is an error state with «Reintentar», and the business's general message keeps working inside the product case", async () => {
    const mock = newMock();
    mock.state.failNext.push({ status: 503, headers: { "content-type": "application/problem+json" }, body: { status: 503, title: "Unavailable", code: "UNAVAILABLE" } });
    renderApp(<MessagesScreen />, portalClient(mock).client, HOST);
    fireEvent.click(await screen.findByRole("button", { name: /Reintentar/ }));
    expect(await screen.findByTestId("business-template")).toBeTruthy();
  });
});

describe("W4-4 and W4-6 · «Responder por WhatsApp» in a quote", () => {
  it("pure: the reply's language, values (calendar day, offers, guests) and choices (own first, then DOne's)", () => {
    const q = quote({ locale: "pt-BR" });
    expect(replyLocale(q)).toBe("pt-BR");
    expect(replyLocale(quote({ locale: "fr-FR" }))).toBe("es-BO");
    const values = replyValues(q, profile, new Map([[LID, "Decoração do salão"]]), "pt-BR");
    expect(values).toEqual({ cliente: "Ana", proveedor: "Dulce Sol", oferta: "Decoração do salão", fecha: "20 de março de 2027", ciudad: "La Paz", invitados: "120" });
    expect(JSON.stringify(values)).not.toMatch(/70000000|correo/);
    const choices = replyChoices({ items: [{ id: "x", templateRef: "own:x", case: "PROVIDER_REPLY_QUOTE", name: "Mía", texts: { "es-BO": "Hola {cliente}" }, offerToClients: false, version: 1, createdAt: "", updatedAt: "" }], defaults: {}, library: [] }, "PROVIDER_REPLY_QUOTE", "pt-BR");
    expect(choices[0]).toMatchObject({ ref: "own:x", text: "Hola {cliente}" });
    expect(choices.slice(1).every((choice) => choice.source === "done")).toBe(true);
  });

  it("picks the reply, shows the exact text and opens wa.me with the client's number; the state is «Abierto en WhatsApp», never «enviado»", async () => {
    const mock = newMock();
    mock.state.provider.quotes.set("q-1", quote());
    const { client } = portalClient(mock);
    renderApp(<QuotesScreen />, client, HOST);
    fireEvent.click(await screen.findByTestId("quote-toggle-q-1"));
    fireEvent.click(await screen.findByTestId("quote-reply-kind-PROVIDER_REPLY_AVAILABILITY"));
    fireEvent.click(screen.getByTestId("quote-reply-whatsapp-q-1"));
    const preview = await screen.findByTestId("quote-picker-q-1-preview");
    const expected = renderMessage(LIBRARY.find((item) => item.case === "PROVIDER_REPLY_AVAILABILITY" && item.default)?.text["es-BO"] ?? "", { cliente: "Ana", proveedor: "Dulce Sol", oferta: "Decoración de salón", fecha: "20 de marzo de 2027" }, "PROVIDER_REPLY_AVAILABILITY");
    await waitFor(() => expect(preview.textContent).toBe(expected));
    fireEvent.click(screen.getByTestId("quote-picker-q-1-open"));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(`https://wa.me/59170000000?text=${encodeURIComponent(expected)}`));
    expect(await screen.findByText("Abierto en WhatsApp")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/[Ee]nviado/);
  });

  it("without a readable WhatsApp it says why and keeps e-mail and call; a degraded row offers no detail", async () => {
    const mock = newMock();
    mock.state.provider.quotes.set("q-1", quote({ contact: { name: "Ana", email: "ana@correo.bo", phone: "70000000", whatsapp: null } }));
    mock.state.provider.quotes.set("q-2", quote({ id: "q-2", contactName: null }));
    renderApp(<QuotesScreen />, portalClient(mock).client, HOST);
    expect(await screen.findByText("Contacto no disponible")).toBeTruthy();
    expect(screen.queryByTestId("quote-toggle-q-2")).toBeNull();
    fireEvent.click(screen.getByTestId("quote-toggle-q-1"));
    const none = await screen.findByTestId("quote-no-whatsapp-q-1");
    expect(none.textContent).toContain("no dejó un número de WhatsApp válido");
    expect(none.textContent).toContain("70000000");
    expect(screen.queryByTestId("quote-reply-whatsapp-q-1")).toBeNull();
    expect(screen.getByTestId("quote-email-q-1")).toBeTruthy();
    expect(screen.getByTestId("quote-call-q-1")).toBeTruthy();
  });

  it("W4-6: a mailto: or tel: the system refuses is said, with the address or number to copy", async () => {
    const mock = newMock();
    mock.state.provider.quotes.set("q-1", quote());
    renderApp(<QuotesScreen />, portalClient(mock).client, HOST);
    fireEvent.click(await screen.findByTestId("quote-toggle-q-1"));
    openURL.mockRejectedValueOnce(new Error("No mail app"));
    fireEvent.click(await screen.findByTestId("quote-email-q-1"));
    const failed = await screen.findByTestId("quote-open-failed-q-1");
    expect(failed.textContent).toContain("No pudimos abrir tu app de correo");
    expect(failed.textContent).toContain("ana@correo.bo");
    openURL.mockRejectedValueOnce(new Error("No phone"));
    fireEvent.click(screen.getByTestId("quote-call-q-1"));
    await waitFor(() => expect(screen.getByTestId("quote-open-failed-q-1").textContent).toContain("No pudimos abrir la llamada"));
  });
});

describe("W4-1, W4-2 and W4-5 · a service's contact and message", () => {
  it("a new service sends its WhatsApp in E.164 and its own message (PROVIDER_INBOUND_SERVICE); a number without country code is refused", async () => {
    const mock = newMock();
    const { client, calls } = portalClient(mock, { [`POST /providers/${PID}/listings`]: (call) => ({ ...LISTINGS[0], id: "new", ...(call.body as object) }) });
    renderApp(<ServicesScreen />, client, HOST);
    fireEvent.click(await screen.findByTestId("offer-new"));
    fireEvent.change(await screen.findByTestId("listing-name"), { target: { value: "Decoración de salón" } });
    fireEvent.change(screen.getByLabelText("WhatsApp"), { target: { value: "70012345" } });
    fireEvent.change(screen.getByTestId("listing-lead"), { target: { value: "2" } });
    fireEvent.change(screen.getByTestId("listing-conditions"), { target: { value: "Con 48 h de anticipación" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /La Paz/ }));
    fireEvent.click(screen.getByTestId("template-own"));
    fireEvent.change(screen.getByTestId("template-text"), { target: { value: "Hola {proveedor}, quiero {servicio} para el {fecha}" } });
    expect(screen.getByTestId("template-preview").textContent).toContain("Hola Dulce Sol, quiero Decoración de salón");
    fireEvent.click(screen.getByTestId("listing-submit"));
    await waitFor(() => expect(calls.find((call) => call.method === "POST")?.body).toMatchObject({ type: "SERVICE", destinations: { WHATSAPP: "+59170012345" }, whatsappTemplate: { "es-BO": "Hola {proveedor}, quiero {servicio} para el {fecha}" } }));
    expect(JSON.stringify(calls.find((call) => call.method === "POST")?.body)).not.toContain("wa.me");
  });

  it("a service's contact and message are edited later with PATCH and If-Match; an empty number keeps the saved destinations", async () => {
    const mock = newMock();
    const sheet = { ...LISTINGS[1], titles: { "es-BO": "Arreglos florales" }, descriptions: {}, whatsappTemplate: { "en-US": "Hi {proveedor}" }, photos: [], disclaimer: "", featured: false, missing: [] };
    const { client, calls } = portalClient(mock, {
      [`GET /providers/${PID}/listings/${SID}`]: () => sheet,
      [`PATCH /providers/${PID}/listings/${SID}`]: (call) => ({ ...sheet, version: 3, whatsappTemplate: (call.body as { whatsappTemplate: unknown }).whatsappTemplate })
    });
    renderApp(<ServicesScreen />, client, HOST);
    fireEvent.click(await screen.findByTestId(`listing-contact-${SID}`));
    const editor = await screen.findByTestId(`service-contact-${SID}`);
    expect(within(editor).getByTestId(`service-contact-saved-${SID}`).textContent).toMatch(/WhatsApp/);
    fireEvent.click(within(editor).getByTestId("template-own"));
    fireEvent.change(within(editor).getByTestId("template-text"), { target: { value: "Hola {proveedor}, consulto por {servicio}" } });
    fireEvent.click(within(editor).getByTestId(`service-contact-save-${SID}`));
    expect(await within(editor).findByText("Contacto y mensaje guardados.")).toBeTruthy();
    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch?.headers.get("if-match")).toBe("\"2\"");
    // No destinations: the catalog never returns them, so nothing typed means «keep». The en-US text goes back as it came.
    expect(patch?.body).toEqual({ whatsappTemplate: { "en-US": "Hi {proveedor}", "es-BO": "Hola {proveedor}, consulto por {servicio}" } });
  });

  it("switching a service's own message off says the other languages stay saved, and sends them back as they came", async () => {
    const mock = newMock();
    const sheet = { ...LISTINGS[1], titles: { "es-BO": "Arreglos florales" }, descriptions: {}, whatsappTemplate: { "es-BO": "Hola {proveedor}", "en-US": "Hi {proveedor}" }, photos: [], disclaimer: "", featured: false, missing: [] };
    const { client, calls } = portalClient(mock, {
      [`GET /providers/${PID}/listings/${SID}`]: () => sheet,
      [`PATCH /providers/${PID}/listings/${SID}`]: (call) => ({ ...sheet, version: 3, whatsappTemplate: (call.body as { whatsappTemplate: unknown }).whatsappTemplate })
    });
    renderApp(<ServicesScreen />, client, HOST);
    fireEvent.click(await screen.findByTestId(`listing-contact-${SID}`));
    const editor = await screen.findByTestId(`service-contact-${SID}`);
    // On: no note (the es-BO text is the one being edited).
    expect(within(editor).queryByTestId("template-kept")).toBeNull();
    fireEvent.click(within(editor).getByTestId("template-own"));
    // Off: the other language is named and goes back as it came.
    expect(within(editor).getByTestId("template-kept").textContent).toBe("Tu mensaje propio en inglés sigue guardado: lo verán los clientes que usan ese idioma.");
    fireEvent.click(within(editor).getByTestId(`service-contact-save-${SID}`));
    expect(await within(editor).findByText("Contacto y mensaje guardados.")).toBeTruthy();
    expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({ whatsappTemplate: { "en-US": "Hi {proveedor}" } });
  });

  it("the «stays saved» note names two languages in the plural and is not shown while the own message is on", () => {
    const { client } = portalClient(newMock());
    const field = (own: boolean) => <WhatsappTemplateField own={own} value="Hola" fallback="Hola {proveedor}" fallbackIsProvider={false} sample={{ producto: "Copas", version: "", precio: "", proveedor: "Dulce Sol" }} keptLocales={["en-US", "pt-BR"]} onOwn={() => undefined} onChange={() => undefined} />;
    renderApp(field(false), client, HOST);
    expect(screen.getByTestId("template-kept").textContent).toBe("Tus mensajes propios en inglés y portugués siguen guardados: los verán los clientes que usan esos idiomas.");
    cleanup();
    renderApp(field(true), client, HOST);
    expect(screen.queryByTestId("template-kept")).toBeNull();
  });

  it("W4-5: the fallback is the one /r sends (provider default → business message → DOne's) and the card's preview uses the chosen template", () => {
    const list = { items: [{ id: "o1", templateRef: "own:o1", case: "PROVIDER_INBOUND_PRODUCT" as const, name: "Regalo", texts: { "es-BO": "Hola {proveedor}, regalo {producto}" }, offerToClients: false, version: 1, createdAt: "", updatedAt: "" }], defaults: { PROVIDER_INBOUND_PRODUCT: "own:o1" }, library: [] };
    expect(inboundFallback("PROVIDER_INBOUND_PRODUCT", list, { ...BUSINESS, template: { "es-BO": "General {proveedor}" } })).toEqual({ text: "Hola {proveedor}, regalo {producto}", source: "default", name: "Regalo" });
    expect(inboundFallback("PROVIDER_INBOUND_SERVICE", { ...list, defaults: {} }, { ...BUSINESS, template: { "es-BO": "General {proveedor}" } })).toEqual({ text: "General {proveedor}", source: "business" });
    expect(inboundFallback("PROVIDER_INBOUND_SERVICE", undefined, undefined).source).toBe("done");
    const t = (key: string): string => key;
    const product = { id: LID, type: "PRODUCT", title: "Juego de copas", destinations: ["WHATSAPP"], priceMinor: 35_000, variants: [], whatsappTemplate: null } as never;
    expect(previewMessage(product, inboundFallback("PROVIDER_INBOUND_PRODUCT", list, undefined), "Dulce Sol", "es-BO", t as never)).toEqual({ text: "Hola Dulce Sol, regalo Juego de copas", source: "default" });
    expect(previewMessage({ ...(product as object), whatsappTemplate: { "es-BO": "Propio {producto}" } } as never, inboundFallback("PROVIDER_INBOUND_PRODUCT", list, undefined), "Dulce Sol", "es-BO", t as never)?.source).toBe("listing");
    expect(previewMessage({ ...(product as object), destinations: ["PRODUCT_PAGE"] } as never, inboundFallback("PROVIDER_INBOUND_PRODUCT", list, undefined), "Dulce Sol", "es-BO", t as never)).toBeNull();
  });
});
