import { createRoot } from "react-dom/client";
import { Linking } from "react-native";
import { toApiError, type ApiClient } from "@rsvp/api-client";
import { colors } from "@rsvp/design-tokens";
import { AppProviders, useT } from "../../src/platform/providers";
import { GuestLanguage } from "../../src/guest/guest-language";
import { ProviderWhatsappPicker, type ProviderWhatsappTarget } from "../../src/messages/provider-contact";
import { partnerRedirectUrl } from "../../src/platform/partner-link";
import { contactTemplatesBody, W5_PROVIDER_ID } from "../w5-support";

/** The folder of the Geist faces the app ships (`@expo-google-fonts/geist`), served by Vite. */
declare const __GEIST__: string;

// W5 · evidence harness: ?flow=host|gift&view=picker|choose|loading|error|opened|failed&locale=es-BO|en-US|pt-BR&scheme=light|dark
const params = new URLSearchParams(window.location.search);
const flow = params.get("flow") === "gift" ? "gift" : "host";
const view = params.get("view") ?? "picker";
const locale = (params.get("locale") ?? "es-BO") as "es-BO" | "en-US" | "pt-BR";
const scheme = params.get("scheme") === "dark" ? "dark" : "light";

for (const [weight, file] of [[400, "400Regular/Geist_400Regular"], [500, "500Medium/Geist_500Medium"], [600, "600SemiBold/Geist_600SemiBold"]] as const) {
  const face = new FontFace("Geist", `url(${__GEIST__}${file}.ttf)`, { weight: String(weight) });
  document.fonts.add(face);
  void face.load();
}
document.documentElement.lang = locale;
document.documentElement.style.colorScheme = scheme;
document.body.style.background = colors[scheme].canvas;

// What the system does with the link: «opened» takes it, «failed» refuses it (no app, blocked). Nothing leaves the harness.
Linking.openURL = (async () => { if (view === "failed") throw new Error("refused"); }) as typeof Linking.openURL;

const LISTING = "22222222-2222-4222-8222-222222222222";
const PRODUCT = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
/** Sample data only: no real person, phone or link. The provider's texts are what GET /providers/{slug}/contact-templates answers. */
const general = (language: string) => ({
  messageCase: "PROVIDER_INBOUND_GENERAL", locale: language,
  default: { templateRef: "own:0c000000-0000-4000-8000-000000000001", text: language === "en-US" ? "Hi {proveedor}, are you free on {fecha} for {celebracion}?" : "Hola {proveedor}, ¿tienen fecha libre el {fecha} para {celebracion}?" },
  items: [
    { templateRef: "own:0c000000-0000-4000-8000-000000000001", source: "own", name: language === "en-US" ? "Are you free?" : "¿Tienen fecha?", text: language === "en-US" ? "Hi {proveedor}, are you free on {fecha} for {celebracion}?" : "Hola {proveedor}, ¿tienen fecha libre el {fecha} para {celebracion}?" },
    { templateRef: "done:done.provider.inbound.general.consulta", source: "done", name: language === "en-US" ? "Ask what they offer" : "Consulta", text: language === "en-US" ? "Hi {proveedor}, I found you on DOne. What do you offer for {celebracion}?" : "Hola {proveedor}, vengo de DOne. ¿Me cuentan qué ofrecen para {celebracion}?" }
  ]
});
const client: ApiClient = {
  request: async <T,>(path: string): Promise<T> => {
    if (view === "loading") return new Promise<T>(() => undefined);
    if (view === "error") throw toApiError(503, "w5-visual", { title: "Unavailable", status: 503 });
    if (path.startsWith(`/providers/${W5_PROVIDER_ID}`)) return { id: W5_PROVIDER_ID, slug: "ceramica-sol", name: locale === "pt-BR" ? "Cerâmica Sol" : "Cerámica Sol" } as T;
    const language = new URL(path, "https://api.test").searchParams.get("locale") ?? "es-BO";
    return (flow === "host" ? general(language) : contactTemplatesBody("PROVIDER_INBOUND_PRODUCT", language)) as T;
  }
};

const target: ProviderWhatsappTarget = flow === "host"
  ? {
    provider: { slug: "foto-andina" }, providerName: "Foto Andina", messageCase: "PROVIDER_INBOUND_GENERAL",
    preview: { celebration: { title: "Ana y Luis", eventDate: "2027-03-14T02:00:00Z", timeZone: "America/La_Paz" } },
    link: (template) => partnerRedirectUrl(LISTING, { destination: "WHATSAPP", surface: "APP", locale, celebrationId: "c-1", celebrationSlug: "ana-y-luis", messageCase: "PROVIDER_INBOUND_GENERAL", template })
  }
  : {
    provider: { providerId: W5_PROVIDER_ID }, providerName: "", listingId: PRODUCT,
    preview: { offer: { title: "Vajilla de cerámica", priceMinor: 45000, currency: "BOB" }, quantity: 2, celebration: { title: locale === "pt-BR" ? "Ana e Luis" : "Ana y Luis", eventDate: "2027-03-14T02:00:00Z", timeZone: "America/La_Paz", deliveryNotes: "" } },
    link: (template) => partnerRedirectUrl(PRODUCT, { destination: "WHATSAPP", surface: "GIFT_LIST", locale, celebrationId: "c-1", celebrationSlug: "ana-luis", quantity: 2, template }),
  };

function Harness() {
  const t = useT();
  // A gift with a version: the preview cannot name it (only /r knows it), so the note says so.
  const shown = flow === "gift" ? { ...target, previewNote: t("partner.contactMessage.previewLimit") } : target;
  return <ProviderWhatsappPicker target={shown} locale={locale} onClose={() => undefined} />;
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <AppProviders client={client} claims={{ userId: "u-demo", roles: ["GUEST"], organizationIds: [] }} locale={locale === "en-US" ? "en-US" : "es-BO"}>
    {locale === "pt-BR" ? <GuestLanguage device={["pt-BR"]}><Harness /></GuestLanguage> : <Harness />}
  </AppProviders>
);
