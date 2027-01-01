import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequestTimeoutError, createApiClient, toApiError } from "@rsvp/api-client";
import { createContractMock, MOCK_VALID_TOKEN } from "@rsvp/testing/contract-mock";
import { InvitationLinkScreen, resolveFailure } from "../src/auth/invitation-link";
import { CODE_DIGIT_MAX_SCALE, CodeInput } from "../src/auth/code-input";
import { GuestFrame } from "../src/guest/frame";
import { GuestLanguage, guestLocaleFor, useGuestLocale } from "../src/guest/guest-language";
import { InvitationScreen } from "../src/guest/invitation-screen";
import { GuestGiftsScreen } from "../src/guest/gifts-screen";
import { clearGiftCredential, saveGiftCredential } from "../src/guest/gift-credential";
import { GuestRsvpScreen } from "../src/guest/rsvp-screen";
import { timeZoneName } from "@rsvp/i18n";
import { PartnerRedirectScreen } from "../src/partner/partner-redirect-screen";
import { AppProviders, useLocale } from "../src/platform/providers";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { resetWebViews, webViews } from "./stubs/react-native-webview";
import { GUEST, HttpFailure, fakeClient, renderApp } from "./support";
import { Text } from "react-native";

/**
 * Paquete P2 · Invitado y acceso (plan visual 04-12, FE #288): V23–V32 y las llamadas de V43 en el RSVP sin enlace.
 * Each block fails on the code before the fix (see the PR for the run against the parent commit).
 */

const anonymous = { getAccessToken: async () => null, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined };
const noRefresh = { refresh: async () => { throw new Error("none"); } };

describe("V23 · the personal link never stays on «Abriendo tu invitación»", () => {
  it("maps every failure of POST /rsvp/resolve to a way out", () => {
    const api = (status: number) => toApiError(status, "test", { title: "x", status });
    expect(resolveFailure(null)).toBeNull();
    for (const status of [401, 404]) expect(resolveFailure(api(status))).toBe("invalid");
    for (const status of [403, 409, 429, 500, 502, 503]) expect(resolveFailure(api(status))).toBe("unavailable");
    expect(resolveFailure(new RequestTimeoutError("/rsvp/resolve", 10))).toBe("unavailable");
    expect(resolveFailure(new TypeError("Failed to fetch"))).toBe("offline");
  });

  for (const status of [403, 429, 500, 503]) {
    it(`a ${status} answer shows «No pudimos abrir tu invitación» with a retry that asks again`, async () => {
      let calls = 0;
      const { client } = fakeClient({ "POST /rsvp/resolve": () => { calls += 1; return new HttpFailure(status); } });
      render(<AppProviders client={client} locale="es-BO"><InvitationLinkScreen token="tok-1" /></AppProviders>);
      expect(await screen.findByText("No pudimos abrir tu invitación")).toBeTruthy();
      expect(screen.queryByText("Abriendo tu invitación")).toBeNull();
      // The server failed, not the guest's connection: the server picture, never the crossed-out wifi.
      expect(document.querySelector('[data-illustration="serverError"]')).not.toBeNull();
      expect(document.querySelector('[data-illustration="offline"]')).toBeNull();
      fireEvent.click(screen.getByTestId("guest-retry"));
      await waitFor(() => expect(calls).toBe(2));
    });
  }

  it("a server that never answers ends at the client's deadline in the same error, and the retry works", async () => {
    let answer = false;
    const hang: typeof fetch = (_input, init) => new Promise((resolveFetch, reject) => {
      if (answer) { resolveFetch(new Response(JSON.stringify({ celebrationId: "c-1", slug: "ana-y-luis" }), { status: 200, headers: { "content-type": "application/json" } })); return; }
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    });
    const client = createApiClient({ baseUrl: "http://gw.test", fetchFn: hang, tokenStore: anonymous, refreshSession: noRefresh, timeouts: { read: 30, write: 30 } });
    const onResolved = vi.fn();
    render(<AppProviders client={client} locale="es-BO"><InvitationLinkScreen token="tok-1" onResolved={onResolved} /></AppProviders>);
    expect(screen.getByText("Abriendo tu invitación")).toBeTruthy();
    expect(await screen.findByText("No pudimos abrir tu invitación")).toBeTruthy();
    expect(document.querySelector('[data-illustration="serverError"]')).not.toBeNull();
    answer = true;
    fireEvent.click(screen.getByTestId("guest-retry"));
    await waitFor(() => expect(onResolved).toHaveBeenCalledWith("/c/ana-y-luis/rsvp/tok-1"));
  });

  it("no connection is still the offline card; an unknown credential is still the invalid link", async () => {
    const offline = createApiClient({ baseUrl: "http://gw.test", fetchFn: async () => { throw new TypeError("Failed to fetch"); }, tokenStore: anonymous, refreshSession: noRefresh });
    const view = render(<AppProviders client={offline} locale="es-BO"><InvitationLinkScreen token="tok-1" /></AppProviders>);
    expect(await screen.findByText("Sin conexión por ahora")).toBeTruthy();
    expect(document.querySelector('[data-illustration="offline"]')).not.toBeNull();
    expect(document.querySelector('[data-illustration="serverError"]')).toBeNull();
    view.unmount();
    const mock = createContractMock();
    const client = createApiClient({ baseUrl: "http://gw.test", fetchFn: mock.fetch, tokenStore: anonymous, refreshSession: noRefresh });
    render(<AppProviders client={client} locale="es-BO"><InvitationLinkScreen token={"x".repeat(43)} /></AppProviders>);
    expect(await screen.findByText("Este enlace ya no funciona")).toBeTruthy();
  });

  it("a working credential without a usable address says it is an old link, not «Abriendo…»", async () => {
    const { client } = fakeClient({ "POST /rsvp/resolve": () => ({ celebrationId: "c-1", slug: null }) });
    render(<AppProviders client={client} locale="es-BO"><InvitationLinkScreen token="tok-1" /></AppProviders>);
    expect(await screen.findByText("Este enlace usa un formato anterior")).toBeTruthy();
    expect(screen.queryByText("Abriendo tu invitación")).toBeNull();
  });
});

describe("V24 · /r/{id} in the app speaks of the provider, not of the invitation", () => {
  const LISTING = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
  it("opening, failing and a bad id use the partner texts in es-BO and en-US", async () => {
    const view = renderApp(<PartnerRedirectScreen listingId={LISTING} onOpen={vi.fn()} currentOrigin={() => null} />, fakeClient({}).client);
    expect(screen.getByText("Abriendo al proveedor")).toBeTruthy();
    view.unmount();
    const failing = renderApp(<PartnerRedirectScreen listingId={LISTING} onOpen={async () => { throw new Error("no"); }} currentOrigin={() => null} />, fakeClient({}).client);
    expect(await screen.findByText("No pudimos abrir el enlace")).toBeTruthy();
    expect(screen.queryByText("No pudimos abrir tu invitación")).toBeNull();
    failing.unmount();
    const bad = renderApp(<PartnerRedirectScreen listingId="https://wa.me/591" onOpen={vi.fn()} />, fakeClient({}).client);
    expect(screen.getByText("Este enlace no es válido")).toBeTruthy();
    expect(screen.queryByText("Esta celebración no está disponible")).toBeNull();
    bad.unmount();
    renderApp(<PartnerRedirectScreen listingId={LISTING} onOpen={async () => { throw new Error("no"); }} currentOrigin={() => null} />, fakeClient({}).client, GUEST, "en-US");
    expect(await screen.findByText("We could not open the link")).toBeTruthy();
  });

  it("each state fills the screen (flex: 1), so the native frame inside never collapses", () => {
    const source = readFileSync(resolve("src/partner/partner-redirect-screen.tsx"), "utf8");
    expect(source.match(/style=\{FILL\}/g)).toHaveLength(3);
    expect(source).toMatch(/const FILL = \{ flex: 1 \} as const;/);
    expect(source).not.toMatch(/illustration="offline"/);
  });
});

describe("V25 · the deadline names the zone as people read it", () => {
  it("never the IANA id, in the three guest languages (the shared timeZoneName of @rsvp/i18n)", () => {
    expect(timeZoneName("America/La_Paz", "es-BO")).toBe("hora de Bolivia");
    expect(timeZoneName("America/La_Paz", "en-US")).toBe("Bolivia Time");
    expect(timeZoneName("America/La_Paz", "pt-BR")).toBe("Horário da Bolívia");
    expect(timeZoneName("Not/AZone", "es-BO")).toBe("Not/AZone");
  });

  it("the screen has no copy of its own: it uses the shared function", () => {
    const source = readFileSync(resolve("src/guest/rsvp-screen.tsx"), "utf8");
    expect(source).not.toMatch(/function zoneName/);
    expect(source).toMatch(/timeZoneName\(state\.timeZone, locale\)/);
  });

  it("the RSVP screen reads «(hora de Bolivia)», not «(hora de America/La_Paz)»", async () => {
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z") });
    mock.addGuest({ name: "Marta", token: MOCK_VALID_TOKEN });
    const client = createApiClient({ baseUrl: "http://gw.test", fetchFn: mock.fetch, tokenStore: anonymous, refreshSession: noRefresh });
    renderApp(<GuestRsvpScreen slug={mock.slug} token={MOCK_VALID_TOKEN} />, client, GUEST);
    const line = await screen.findByText(/Puedes cambiar tu respuesta hasta el/);
    expect(line.textContent).toMatch(/\(hora de Bolivia\)\.$/);
    expect(line.textContent).not.toMatch(/America\/La_Paz/);
  });
});

describe("V26 · the footer switch of the guest screens", () => {
  function Probe(): React.ReactNode { const guest = useGuestLocale(); const app = useLocale(); return <Text testID="probe">{`${guest} ${app}`}</Text>; }
  const show = (device: readonly string[]) => render(<AppProviders client={fakeClient({}).client} locale="es-BO"><GuestLanguage device={device}><GuestFrame><Probe /></GuestFrame></GuestLanguage></AppProviders>);

  it("a Portuguese phone sees PT marked among ES · EN · PT, and choosing ES changes the screen (and the app)", async () => {
    show(["pt-BR"]);
    expect(screen.getByTestId("probe").textContent).toBe("pt-BR es-BO");
    expect(screen.getByTestId("auth-language-pt-BR").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("auth-language-es-BO").getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByTestId("auth-language-en-US"));
    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("en-US en-US"));
    expect(screen.getByTestId("auth-language-en-US").getAttribute("aria-checked")).toBe("true");
  });

  it("a Spanish phone can choose Portuguese for the guest screens only", async () => {
    show(["es-BO"]);
    fireEvent.click(screen.getByTestId("auth-language-pt-BR"));
    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("pt-BR es-BO"));
    expect(screen.getByRole("radiogroup", { name: "Idioma" })).toBeTruthy();
  });

  it("the choice wins over the device rule", () => {
    expect(guestLocaleFor("es-BO", ["pt-BR"])).toBe("pt-BR");
    expect(guestLocaleFor("es-BO", ["pt-BR"], "es-BO")).toBe("es-BO");
    expect(guestLocaleFor("en-US", ["es-BO"], "pt-BR")).toBe("pt-BR");
  });
});

describe("V27 · /c/{slug} asks the invitation in the guest's language", () => {
  beforeEach(() => { resetSecureStore(); resetWebViews(); vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://site.test"); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it("a Portuguese phone loads ?lang=pt-BR", () => {
    render(<AppProviders client={fakeClient({}).client} locale="es-BO"><GuestLanguage device={["pt-BR"]}><InvitationScreen slug="ana-y-luis" onNavigate={vi.fn()} openUrl={vi.fn()} /></GuestLanguage></AppProviders>);
    expect(webViews.current?.source?.uri).toBe("https://site.test/c/ana-y-luis?lang=pt-BR");
  });
});

describe("V29 · the guest and access forms make room for the keyboard", () => {
  it("both scrollers adjust to the keyboard like the host's frame", () => {
    for (const file of ["src/guest/frame.tsx", "src/auth/auth-ui.tsx"]) {
      const scrollers = readFileSync(resolve(file), "utf8").match(/<ScrollView\s+[a-z][^>]*>/g) ?? [];
      expect(scrollers.length).toBeGreaterThan(0);
      for (const tag of scrollers) expect(tag).toMatch(/automaticallyAdjustKeyboardInsets/);
    }
  });
});

describe("V30 · the code boxes grow with the system text", () => {
  it("a box has a minimum height, not a fixed one, and the digit's scale is capped to fit six across", () => {
    render(<AppProviders client={fakeClient({}).client} locale="es-BO"><CodeInput label="Código" value="12" onChange={vi.fn()} testID="code" /></AppProviders>);
    const box = screen.getByTestId("code-box-0");
    expect(box.style.minHeight).toBe("56px");
    expect(box.style.height).toBe("");
    expect(CODE_DIGIT_MAX_SCALE).toBeGreaterThan(1);
    expect(CODE_DIGIT_MAX_SCALE).toBeLessThanOrEqual(1.6);
  });
});

describe("V31 · V43 · the RSVP without a link", () => {
  it("name and e-mail offer autofill; the personal link is read only", async () => {
    const open = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z"), unregisteredMode: "AUTO_ACCEPT" });
    const client = createApiClient({ baseUrl: "http://gw.test", fetchFn: open.fetch, tokenStore: anonymous, refreshSession: noRefresh });
    renderApp(<GuestRsvpScreen slug={open.slug} />, client, GUEST);
    await screen.findByText("Confirma que vienes");
    const name = screen.getByLabelText("Tu nombre") as HTMLInputElement;
    const email = screen.getByLabelText("Tu correo") as HTMLInputElement;
    expect(name.getAttribute("autocomplete")).toBe("name");
    expect(name.getAttribute("autocapitalize")).toBe("words");
    expect(email.getAttribute("autocomplete")).toBe("email");
    expect(email.getAttribute("autocapitalize")).toBe("none");
    fireEvent.change(name, { target: { value: "Pedro" } });
    fireEvent.change(email, { target: { value: "pedro@example.com" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByTestId("rsvp-register"));
    await screen.findByText("Listo, estás dentro.");
    const link = screen.getByLabelText("Tu enlace personal") as HTMLInputElement;
    expect(link.readOnly).toBe(true);
    expect(link.value).toMatch(new RegExp(`/c/${open.slug}/rsvp/`));
  });
});

describe("V32 · the gifts cover never shows the slug", () => {
  beforeEach(() => { resetSecureStore(); clearGiftCredential("boda-ana-luis-2026"); saveGiftCredential("boda-ana-luis-2026", MOCK_VALID_TOKEN); });
  const show = (content: Record<string, unknown>) => {
    const { client } = fakeClient({
      "GET /celebrations/public/boda-ana-luis-2026": () => ({ celebrationId: "c-1", slug: "boda-ana-luis-2026", content }),
      "GET /gifts/celebrations/c-1/items": () => ({ items: [], partnerPriorityEnabled: true }),
      "GET /gifts/celebrations/c-1/my-reservations": () => ({ items: [] })
    });
    return renderApp(<GuestGiftsScreen slug="boda-ana-luis-2026" token={MOCK_VALID_TOKEN} onNavigate={vi.fn()} />, client, GUEST);
  };
  it("without a title the cover is only «Regalos»; with one, the title", async () => {
    const untitled = show({});
    await screen.findByText("Regalos");
    expect(untitled.container.textContent).not.toContain("boda-ana-luis-2026");
    untitled.unmount();
    show({ title: "Ana y Luis" });
    expect(await screen.findByText("Ana y Luis")).toBeTruthy();
  });
});
