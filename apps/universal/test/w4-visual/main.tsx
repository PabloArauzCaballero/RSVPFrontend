import { createRoot } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { createApiClient, type ApiClient, type RequestOptions } from "@rsvp/api-client";
import { colors } from "@rsvp/design-tokens";
import { LIBRARY } from "@rsvp/forms/whatsapp";
import { createContractMock, MOCK_HOST_JWT, MOCK_PROVIDER_ID, type MockQuote } from "@rsvp/testing/contract-mock";
import { AppProviders } from "../../src/platform/providers";
import { writeLocal } from "../../src/platform/local-store";
import { MessagesScreen } from "../../src/provider/messages-screen";
import { QuotesScreen } from "../../src/provider/quotes-screen";
import { ServicesScreen } from "../../src/provider/services-screen";
import { ProductEditorScreen } from "../../src/provider/product-editor/product-editor-screen";
import { setSearchParams } from "../stubs/expo-router";

/** The folder of the Geist faces the app ships (`@expo-google-fonts/geist`), served by Vite (vite.config.ts). */
declare const __GEIST__: string;

/**
 * W4 · evidence harness: the real portal screens (Mis mensajes, Cotizaciones, Ofertas, the product summary) against the contract mock
 * (`@rsvp/testing/contract-mock`, provider-catalog 3.19.0 shapes). Sample data only: no real person, phone or link. Never the real backend.
 *   ?view=messages|messages-loading|messages-error|messages-empty|quotes|quotes-none|services|services-locales|product&locale=es-BO|en-US&quoteLocale=es-BO|en-US|pt-BR
 * W4-8 (provider-catalog 3.20.0) adds services-unreadable, product-unreadable and product-contact-unreadable: the offer's stored WhatsApp
 * cannot be read (`whatsappReadable: false`), so the portal shows «Revisa tu número de WhatsApp».
 * The scheme comes from the browser (Playwright `colorScheme`), as the app reads it.
 */
const params = new URLSearchParams(window.location.search);
const view = params.get("view") ?? "messages";
const locale = (params.get("locale") ?? "es-BO") as "es-BO" | "en-US";
const quoteLocale = params.get("quoteLocale") ?? locale;

for (const [weight, file] of [[400, "400Regular/Geist_400Regular"], [500, "500Medium/Geist_500Medium"], [600, "600SemiBold/Geist_600SemiBold"]] as const) {
  const face = new FontFace("Geist", `url(${__GEIST__}${file}.ttf)`, { weight: String(weight) });
  document.fonts.add(face);
  void face.load();
}
const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
document.documentElement.lang = locale;
document.body.style.background = colors[dark ? "dark" : "light"].canvas;

const PID = MOCK_PROVIDER_ID;
const LID = "5e0f2d3d-0000-4000-8000-0000000000aa";
const PRODUCT = "5e0f2d3d-0000-4000-8000-0000000000ac";
const es = locale === "es-BO";
const unreadable = view.endsWith("-unreadable");
const profile = { id: PID, slug: "dulce-sol", name: "Dulce Sol", status: "VERIFIED", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz", version: 1, ownerId: "u-host" };
const listings = [
  { id: LID, providerId: PID, type: "SERVICE", category: "DECORATION", city: "la-paz", title: es ? "Decoración de salón" : "Venue decoration", published: true, priceFromMinor: 250_000, destinations: ["WHATSAPP"], version: 4, completeness: null, fulfillment: { responsible: "PROVIDER", coverageZones: ["la-paz"], leadTimeDays: 2, conditions: es ? "Con 48 h de anticipación" : "48 h ahead", disclaimer: "" }, ...(unreadable ? { whatsappReadable: false } : {}) }
];
const sheet = {
  id: PRODUCT, providerId: PID, type: "PRODUCT", category: "TABLEWARE", city: "la-paz", title: es ? "Juego de 6 copas" : "Set of 6 glasses", titles: { "es-BO": "Juego de 6 copas" }, descriptions: {}, published: false, version: 3,
  completeness: "COMPLETE", missing: [], destinations: ["WHATSAPP", "PRODUCT_PAGE"], priceMinor: 35_000, stock: "AVAILABLE", variants: [], photos: [], giftIdeas: ["DINNERWARE_SET"],
  delivery: { coverageCities: ["la-paz"], leadTimeDays: 3, shippingCostMinor: 0, pickupAvailable: false, conditions: {} }, whatsappTemplate: null, disclaimer: "", featured: false,
  ...(unreadable ? { whatsappReadable: false } : {})
};

const mock = createContractMock({ providerLibrary: LIBRARY, now: () => new Date("2026-12-05T12:00:00.000Z") });
const seed = (body: Record<string, unknown>) => mock.handle({ method: "POST", path: `/providers/${PID}/message-templates`, headers: { authorization: `Bearer ${MOCK_HOST_JWT}` }, body });
if (view !== "messages-empty") {
  seed({ case: "PROVIDER_INBOUND_PRODUCT", name: es ? "Regalo con fecha" : "Gift with a date", texts: { "es-BO": "Hola {proveedor}, quiero regalar {producto} para {celebracion} el {fecha}.", "en-US": "Hi {proveedor}, I want to give {producto} for {celebracion} on {fecha}." }, offerToClients: true });
  seed({ case: "PROVIDER_INBOUND_PRODUCT", name: es ? "Consulta corta" : "Short question", texts: { "es-BO": "Hola {proveedor}, ¿tienes {producto}?" }, offerToClients: false });
  seed({ case: "PROVIDER_REPLY_QUOTE", name: es ? "Respuesta con precio" : "Reply with a price", texts: { "es-BO": "Hola {cliente}, gracias por escribir a {proveedor}. Para {oferta} el {fecha} en {ciudad}, con {invitados} invitados, te paso el detalle aquí.", "en-US": "Hi {cliente}, thanks for writing to {proveedor}. For {oferta} on {fecha} in {ciudad}, with {invitados} guests, here are the details.", "pt-BR": "Olá {cliente}, obrigado por escrever para {proveedor}. Para {oferta} em {ciudad}, {fecha}, com {invitados} convidados, seguem os detalhes." } });
  const first = [...mock.state.provider.templates.values()][0];
  if (first) mock.state.provider.defaults.PROVIDER_INBOUND_PRODUCT = first.templateRef;
}
const quote = (overrides: Partial<MockQuote>): MockQuote => ({
  id: "q-1", providerId: PID, status: "REQUESTED", eventDate: "2027-03-20", guestCount: 120, budget: { amountMinor: 1_500_000, currency: "BOB" }, eventCity: "la-paz", listingIds: [LID], locale: quoteLocale, contactName: "Ana Rojas", hasMessage: true,
  createdAt: "2026-12-01T15:00:00Z", contact: { name: "Ana Rojas", email: "ana@example.com", phone: "+591 70000000", whatsapp: "+59170000000" }, message: es ? "Boda en marzo, ¿tienen la fecha libre?" : "Wedding in March, is the date free?", leadId: null, ...overrides
});
mock.state.provider.quotes.set("q-1", quote(view === "quotes-none" ? { contact: { name: "Ana Rojas", email: "ana@example.com", phone: "70000000", whatsapp: null } } : {}));
mock.state.provider.quotes.set("q-2", quote({ id: "q-2", contactName: null, hasMessage: false, budget: null, createdAt: "2026-11-28T10:00:00Z" }));
if (view === "messages-error") mock.state.failNext.push({ status: 503, headers: { "content-type": "application/problem+json" }, body: { status: 503, title: "Unavailable", code: "UNAVAILABLE" } });

const real = createApiClient({
  baseUrl: "http://gw.test", fetchFn: mock.fetch,
  tokenStore: { getAccessToken: async () => MOCK_HOST_JWT, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined },
  refreshSession: { refresh: async () => { throw new Error("no refresh"); } }
});
const client: ApiClient = {
  request: async <TResponse,>(path: string, options: RequestOptions<unknown> = {}): Promise<TResponse> => {
    const bare = path.split("?")[0] ?? path;
    const answer = (value: unknown): TResponse => value as TResponse;
    if (view === "messages-loading" && bare.endsWith("/message-templates")) return new Promise<TResponse>(() => undefined);
    if (bare === "/providers/mine") return answer({ items: [profile] });
    if (bare === `/providers/${PID}`) return answer(profile);
    if (bare === `/providers/${PID}/listings`) return answer({ items: listings });
    if (bare === `/providers/${PID}/listings/${PRODUCT}`) return answer(sheet);
    // services-locales: the service holds its own message in es-BO and en-US, so switching it off shows the «stays saved» note.
    if (bare === `/providers/${PID}/listings/${LID}`) return answer({ ...listings[0], titles: {}, descriptions: {}, whatsappTemplate: view === "services-locales" ? { "es-BO": "Hola {proveedor}, consulto por {servicio}", "en-US": "Hi {proveedor}, I'm asking about {servicio}" } : null, photos: [], disclaimer: "", featured: false, missing: [] });
    if (bare === `/providers/${PID}/whatsapp-template`) return answer({ providerId: PID, template: null, defaultTemplate: { "es-BO": LIBRARY.find((item) => item.id === "done.provider.inbound.product.regalo")?.text["es-BO"] ?? "" }, variables: [] });
    if (bare === "/providers/geo") return answer({ country: "BO", items: [{ slug: "la-paz", name: "La Paz", department: "La Paz", departmentCode: "LP", capital: true }] });
    if (bare === "/providers/categories") return answer({ items: [{ code: "DECORATION", name: es ? "Decoración" : "Decoration", listingType: "SERVICE" }, { code: "TABLEWARE", name: es ? "Vajilla" : "Tableware", listingType: "PRODUCT" }] });
    if (bare.endsWith("/lead-context")) return answer({ ctx: "preview-ctx", expiresAt: "2099-01-01T00:00:00Z" });
    return real.request<TResponse>(path, options as RequestOptions<never>);
  }
};

const screens: Record<string, () => JSX.Element> = {
  messages: () => <MessagesScreen />, "messages-loading": () => <MessagesScreen />, "messages-error": () => <MessagesScreen />, "messages-empty": () => <MessagesScreen />,
  quotes: () => <QuotesScreen />, "quotes-none": () => <QuotesScreen />, services: () => <ServicesScreen />, "services-locales": () => <ServicesScreen />, product: () => <ProductEditorScreen />,
  "services-unreadable": () => <ServicesScreen />, "product-unreadable": () => <ProductEditorScreen />, "product-contact-unreadable": () => <ProductEditorScreen />
};
if (view === "product" || view === "product-unreadable") setSearchParams({ lid: PRODUCT, paso: "resumen" });
if (view === "product-contact-unreadable") setSearchParams({ lid: PRODUCT, paso: "contacto" });
await writeLocal("rsvp.provider.u-host", PID);
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
const Screen = screens[view] ?? screens["messages"] as () => JSX.Element;
createRoot(document.getElementById("root") as HTMLElement).render(
  <AppProviders client={client} claims={{ userId: "u-host", roles: ["HOST", "PROVIDER"], organizationIds: [] }} locale={locale} queryClient={queryClient}><Screen /></AppProviders>
);
