import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { colors } from "@rsvp/design-tokens";
import { createI18n, type GuestLocale } from "@rsvp/i18n";
import { UiProvider } from "@rsvp/ui";
import { MessagePicker } from "../../src/messages/message-picker";
import { libraryChoices, type MessageChoice } from "../../src/messages/model";
import { WhatsappFallback } from "../../src/platform/whatsapp-fallback";

/** The folder of the Geist faces the app ships (`@expo-google-fonts/geist`), served by Vite (vite.config.ts). */
declare const __GEIST__: string;

// W1-6 · evidence harness: ?view=picker|edit|loading|error|empty|opened|failed&locale=es-BO|en-US|pt-BR&scheme=light|dark
const params = new URLSearchParams(window.location.search);
const view = params.get("view") ?? "picker";
const locale = (params.get("locale") ?? "es-BO") as GuestLocale;
const scheme = params.get("scheme") === "dark" ? "dark" : "light";

for (const [weight, file] of [[400, "400Regular/Geist_400Regular"], [500, "500Medium/Geist_500Medium"], [600, "600SemiBold/Geist_600SemiBold"]] as const) {
  const face = new FontFace("Geist", `url(${__GEIST__}${file}.ttf)`, { weight: String(weight) });
  document.fonts.add(face);
  void face.load();
}
document.documentElement.lang = locale;
document.documentElement.style.colorScheme = scheme;
document.body.style.background = colors[scheme].canvas;

/** Sample data only: no real person, phone or link. */
const SAMPLE = {
  "es-BO": { own: { name: "Mi invitación", text: "Hola {nombre}, te espero en {celebracion} el {fecha} a las {hora}. Confirma aquí: {enlace}" }, values: { nombre: "Ana", anfitrion: "Luis", celebracion: "la boda de Ana y Luis", fecha: "19 de diciembre de 2026", hora: "19:00", lugar: "Salón Las Palmas", enlace: "https://done.example/c/boda/rsvp/demo" } },
  "en-US": { own: { name: "My invitation", text: "Hi {nombre}, I hope to see you at {celebracion} on {fecha} at {hora}. RSVP here: {enlace}" }, values: { nombre: "Ann", anfitrion: "Luis", celebracion: "Ann and Luis's wedding", fecha: "December 19, 2026", hora: "7:00 PM", lugar: "Palm Hall", enlace: "https://done.example/c/boda/rsvp/demo" } },
  "pt-BR": { own: { name: "Meu convite", text: "Olá {nombre}, espero você no {celebracion}, em {fecha}, às {hora}. Confirme aqui: {enlace}" }, values: { nombre: "Ana", anfitrion: "Luis", celebracion: "casamento de Ana e Luis", fecha: "19 de dezembro de 2026", hora: "19:00", lugar: "Salão Las Palmas", enlace: "https://done.example/c/boda/rsvp/demo" } }
}[locale];
const own: MessageChoice = { ref: "own:demo", source: "own", ...SAMPLE.own };
const choices = [...libraryChoices("HOST_INVITATION", locale), own];
const PHONE = "+59170000000";
const noop = () => undefined;

function Harness() {
  if (view === "opened" || view === "failed") {
    return <WhatsappFallback visible outcome={view} text={SAMPLE.own.text.replace(/\{(\w+)\}/g, (_m, k: string) => (SAMPLE.values as Record<string, string>)[k] ?? "")} phoneE164={PHONE} onRetry={noop} onClose={noop} />;
  }
  const state = view === "loading" ? "loading" : view === "error" ? "error" : "ready";
  return <MessagePicker visible messageCase="HOST_INVITATION" choices={view === "empty" ? [] : choices} defaultRef={own.ref} values={SAMPLE.values} phoneE164={PHONE} recipientName={SAMPLE.values.nombre} editable state={state} onRetryLoad={noop} onClose={noop} />;
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <I18nextProvider i18n={createI18n(locale)}><UiProvider scheme={scheme}><Harness /></UiProvider></I18nextProvider>
);
