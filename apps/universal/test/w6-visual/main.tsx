import { createRoot } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { createApiClient } from "@rsvp/api-client";
import { LIBRARY, caseVariables, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { MOCK_HOST_JWT, MOCK_VALID_TOKEN, createContractMock } from "@rsvp/testing/contract-mock";
import { GuestRsvpScreen } from "../../src/guest/rsvp-screen";
import { GuestDetailScreen } from "../../src/host/guests/guest-detail-screen";
import { GuestListScreen } from "../../src/host/guests/guest-list-screen";
import { HostMessagesScreen } from "../../src/host/guests/messages-screen";
import { PublishScreen } from "../../src/host/publish-checklist";
import { AppProviders } from "../../src/platform/providers";

/** The folder of the Geist faces the app ships (`@expo-google-fonts/geist`), served by Vite (vite.config.ts). */
declare const __GEIST__: string;

// W6 · evidence harness: ?view=detail|detail-nophone|detail-notpublished|list|messages|rsvp|publish&locale=es-BO|en-US|pt-BR
//   &block=1   the browser blocks every new tab (window.open throws), as a popup blocker does
//   &slow=1    guest-rsvp takes 5 s to confirm a preview, so «Comprobando…» can be checked with axe
//   &preview=503|disabled|network   guest-rsvp cannot confirm the text (vite.native.config.ts adds the phone's css interop)
// The screens run against the contract simulator with the shared WhatsApp core injected. Sample data only: no real person, phone or link.
const params = new URLSearchParams(window.location.search);
const view = params.get("view") ?? "detail";
const locale = (params.get("locale") ?? "es-BO") as "es-BO" | "en-US" | "pt-BR";
for (const [weight, file] of [[400, "400Regular/Geist_400Regular"], [500, "500Medium/Geist_500Medium"], [600, "600SemiBold/Geist_600SemiBold"]] as const) {
  const face = new FontFace("Geist", `url(${__GEIST__}${file}.ttf)`, { weight: String(weight) });
  document.fonts.add(face);
  void face.load();
}
document.documentElement.lang = locale;
// The harness never leaves the page: a new tab is a stub that stays here (W6 reserves one in the tap and sends it to wa.me; W1's
// `Linking.openURL` of react-native-web calls window.open too). With &block=1 the browser refuses it, as a popup blocker does.
const blocked = params.get("block") === "1";
window.open = (() => {
  if (blocked) throw new Error("blocked by the harness");
  return { opener: null, closed: false, location: { replace: () => undefined }, close: () => undefined };
}) as unknown as typeof window.open;

const mock = createContractMock({ now: () => new Date(), deadline: view === "rsvp" ? "2026-12-01T03:59:00.000Z" : undefined, webOrigin: "https://done.example", whatsapp: { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink } });
const ANA = "00000000-0000-4000-8000-000000000101";
mock.addGuest({ name: locale === "en-US" ? "Ann Parker" : "Ana Pérez", phone: view === "detail-nophone" ? null : "+59170000000", email: view === "detail-nophone" ? "ana@example.com" : null, id: ANA, locale });
mock.addGuest({ name: "Beto Ramos", email: "beto@example.com", id: "00000000-0000-4000-8000-000000000102" });
mock.addGuest({ name: "Carla Vega", phone: "+59170000001", id: "00000000-0000-4000-8000-000000000103" });
mock.addGuest({ name: "Dani Flores", phone: "+59170000002", status: "CONFIRMED", id: "00000000-0000-4000-8000-000000000104" });
mock.addGuest({ name: "Marta Quispe", token: MOCK_VALID_TOKEN, status: "CONFIRMED", version: 1, id: "00000000-0000-4000-8000-000000000105" });
const carla = mock.state.guests.get("00000000-0000-4000-8000-000000000103");
if (carla) carla.whatsappStatus = { status: "OPENED_IN_WHATSAPP", lastCase: "HOST_INVITATION", openedAt: "2026-12-04T22:15:00.000Z" };
if (view === "detail-notpublished") mock.state.whatsapp.published = false;
if (view === "messages") {
  mock.state.whatsapp.templates.set("00000000-0000-4000-8000-000000003001", { id: "00000000-0000-4000-8000-000000003001", case: "HOST_INVITATION", name: locale === "en-US" ? "My invitation" : "Mi invitación", texts: { "es-BO": "¡Hola {nombre}! Te esperamos en {celebracion} el {fecha} a las {hora}. Confirma aquí: {enlace}", "en-US": "Hi {nombre}! We hope to see you at {celebracion} on {fecha} at {hora}. RSVP here: {enlace}" }, version: 1, createdAt: "2026-12-04T12:00:00.000Z", updatedAt: "2026-12-04T12:00:00.000Z" });
  mock.state.whatsapp.defaults["HOST_INVITATION"] = "own:00000000-0000-4000-8000-000000003001";
}
const host = { getAccessToken: async () => (view === "rsvp" ? null : MOCK_HOST_JWT), getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined };
const slow = params.get("slow") === "1";
const previewFailure = params.get("preview");
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
// What the simulator does not answer for the publish screen (sample, harness only), and the slow preview of &slow=1.
const fetchFn: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith(`/celebrations/${mock.celebrationId}/publish-check`)) return json({ ready: true, missingFields: [], status: "PUBLISHED", version: 3 });
  if (url.includes(`/media/celebrations/${mock.celebrationId}/assets`)) return json({ items: [] });
  if (slow && url.endsWith("/invitations/whatsapp/preview")) await new Promise((resolve) => setTimeout(resolve, 5000));
  // &preview=503|disabled|network: guest-rsvp cannot confirm the text (a 503 of a dependency, WhatsApp off on the server, no answer).
  if (previewFailure && url.endsWith("/invitations/whatsapp/preview")) {
    if (previewFailure === "network") throw new TypeError("Network request failed");
    const code = previewFailure === "disabled" ? "WHATSAPP_INVITATIONS_DISABLED" : "DependencyUnavailable";
    return new Response(JSON.stringify({ type: "https://rsvp.example/problems/DependencyUnavailable", title: "Service temporarily unavailable", status: 503, code }), { status: 503, headers: { "content-type": "application/problem+json" } });
  }
  return mock.fetch(input, init);
};
const client = createApiClient({ baseUrl: "http://gw.test", fetchFn, tokenStore: host, refreshSession: { refresh: async () => { throw new Error("none"); } } });
const claims = view === "rsvp" ? { userId: "u-guest", roles: ["GUEST"], organizationIds: [] } : { userId: "u-host", roles: ["HOST"], organizationIds: [] };
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
const noop = () => undefined;

function Harness() {
  if (view === "list") return <GuestListScreen celebrationId={mock.celebrationId} onNavigate={noop} />;
  if (view === "messages") return <HostMessagesScreen celebrationId={mock.celebrationId} onNavigate={noop} />;
  if (view === "rsvp") return <GuestRsvpScreen slug={mock.slug} token={MOCK_VALID_TOKEN} />;
  if (view === "publish") return <PublishScreen celebrationId={mock.celebrationId} onNavigate={noop} />;
  return <GuestDetailScreen celebrationId={mock.celebrationId} guestId={ANA} onNavigate={noop} />;
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <AppProviders client={client} claims={claims as never} locale={locale} queryClient={queryClient}><Harness /></AppProviders>
);
