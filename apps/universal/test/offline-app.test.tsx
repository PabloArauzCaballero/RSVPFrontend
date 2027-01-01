import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient, RequestTimeoutError, toApiError, type ApiClient } from "@rsvp/api-client";
import { createMemorySessionStore, IdentityClient, SessionManager, sessionFromTokens } from "@rsvp/auth";
import { queryKeys } from "@rsvp/query-hooks";
import { QueryClient } from "@tanstack/react-query";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { CelebrationsScreen } from "../src/host/celebrations";
import { GiftDetailScreen } from "../src/host/gifts/gift-detail-screen";
import { GiftsScreen } from "../src/host/gifts/gifts-screen";
import { GuestDetailScreen } from "../src/host/guests/guest-detail-screen";
import { GuestFormScreen } from "../src/host/guests/guest-form-screen";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { SummaryScreen } from "../src/host/guests/summary-screen";
import { createOfflineRuntime } from "../src/offline/offline-context";
import { readingTime } from "../src/offline/connection-notice";
import { offlineVault } from "../src/offline/vault";
import { resetSecureStore, secureStoreSnapshot } from "./stubs/expo-secure-store";
import { writtenBytes } from "./stubs/expo-file-system";
import { contractClient, renderApp } from "./support";

const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const tokens = (sub: string, exp: number) => ({ accessToken: `${b64({ alg: "RS256" })}.${b64({ sub, roles: ["HOST"], organizationIds: [], exp })}.sig`, refreshToken: `${sub}-`.padEnd(40, "r"), tokenType: "Bearer", expiresIn: 900 });
const STALE = 1;

type Failure = () => Promise<never>;
const lost: Failure = () => Promise.reject(new TypeError("Network request failed"));
const down: Failure = () => Promise.reject(toApiError(503, "c", { title: "Unavailable", status: 503 }));
const late: Failure = () => Promise.reject(new RequestTimeoutError("/x", 15_000));

/** The contract mock behind a network the test cuts and restores. */
const mock = createContractMock();
const { client: real, celebration } = contractClient(mock);
for (const name of ["Rosa Mamani", "Beto Quispe", "Carla Rojas"]) mock.addGuest({ name, phone: "+59170012345" });
const network: { failure: Failure | null; /** The gateway answers while a service behind it does not. */ gateway: boolean; only: RegExp | null } = { failure: null, gateway: false, only: null };
/** One gift of the host's own, with what the phone may not keep. */
const GIFT_LIST = { items: [{ id: "g-olla", listId: "l", celebrationId: celebration.id, title: "Olla de barro", description: "La roja, no la negra", externalUrl: "https://tienda.example/olla", price: { amountMinor: 0, currency: "BOB" }, priceKnown: false, source: "EXTERNAL", status: "AVAILABLE", availability: "AVAILABLE", version: 1, createdAt: "2026-12-01T00:00:00Z", quantity: 1, unitsReserved: 0, unitsLeft: 1 }], partnerPriorityEnabled: true, orderVersion: 1, nextCursor: null, deliveryNotes: "Entregar en la calle Sucre", closed: false };
const client: ApiClient = {
  request: (path, options) => {
    if (network.failure && !(network.gateway && path === "/health") && (!network.only || network.only.test(path))) return network.failure();
    if (path === "/health") return Promise.resolve({} as never);
    if (/^\/gifts\/celebrations\/[^/]+\/items/.test(path) && (options?.method ?? "GET") === "GET") return Promise.resolve(GIFT_LIST as never);
    if (path === "/celebrations") return Promise.resolve({ items: [celebration] } as never);
    if (path.startsWith("/identity/auth/logout")) return Promise.resolve(undefined as never);
    return real.request(path, options);
  }
};

/** One launch of the app: the same phone (keychain and files), a new process. */
function launch(ui: React.ReactNode, { user = "u-host", exp = STALE }: { readonly user?: string; readonly exp?: number } = {}): SessionManager {
  const manager = new SessionManager(createMemorySessionStore(sessionFromTokens(tokens(user, exp))), new IdentityClient(client));
  const runtime: AppRuntime = { manager, client, identityClient: client };
  render(<AppProviders runtime={runtime} locale="es-BO">{ui}</AppProviders>);
  return manager;
}
const nav = vi.fn();
// jsdom is a browser: it says it has no network exactly when the test cuts it (a phone deduces the same from the failed request).
Object.defineProperty(navigator, "onLine", { configurable: true, get: () => network.failure !== lost });
const guests = <GuestListScreen celebrationId={celebration.id} onNavigate={nav} />;
const LIVE = Math.floor(Date.now() / 1000) + 900;
const fileCount = (): number => writtenBytes.size;

/** Uses the app once with network, long enough for the copies to be written, and closes it. */
async function useOnce(ui: React.ReactNode, ready: () => Promise<unknown>): Promise<void> {
  launch(ui, { exp: LIVE });
  await ready();
  await waitFor(() => expect(fileCount()).toBe(1), { timeout: 6_000 });
  cleanup();
}
const firstGuest = (): Promise<HTMLElement[]> => screen.findAllByRole("listitem", {}, { timeout: 5_000 });

beforeEach(() => { resetSecureStore(); writtenBytes.clear(); network.failure = null; network.gateway = false; network.only = null; nav.mockClear(); });
afterEach(cleanup);

describe("carril A · the app opens without internet with the last thing it saw", () => {
  it.each([
    ["no network", lost, "connection-offline", /^Sin conexión · datos de las \d\d:\d\d$/],
    ["503", down, "connection-server", /^DOne no responde · datos de las \d\d:\d\d$/],
    ["no answer in time", late, "connection-server", /^DOne no responde · datos de las \d\d:\d\d$/]
  ])("cold start with %s: the guests, one notice with its hour, and nobody is signed out", async (_name, failure, testID, words) => {
    let names = "";
    await useOnce(guests, async () => { names = (await firstGuest())[0]?.textContent ?? ""; });
    network.failure = failure;
    const manager = launch(guests);
    const [row] = await firstGuest();
    expect(row?.textContent).toBeTruthy();
    expect(row?.textContent).toMatch(/Rosa Mamani|Beto Quispe|Carla Rojas/);
    expect(names).toMatch(/Rosa Mamani|Beto Quispe|Carla Rojas/);
    const notice = await screen.findByTestId(testID, {}, { timeout: 5_000 });
    expect(notice.textContent).toMatch(words);
    expect(screen.getAllByTestId("connection-status")).toHaveLength(1);
    expect(manager.getState().status).toBe("authenticated");
    // The list's own error does not repeat what the frame says.
    expect(screen.queryByText(/lo que escribiste sigue aquí/)).toBeNull();
    expect(fileCount()).toBe(1);
  });

  it("the network returns: it updates by itself and the notice goes away", async () => {
    await useOnce(guests, firstGuest);
    network.failure = lost;
    launch(guests);
    await screen.findByTestId("connection-offline", {}, { timeout: 5_000 });
    network.failure = null;
    await waitFor(() => expect(screen.queryByTestId("connection-offline")).toBeNull(), { timeout: 8_000 });
    expect(await firstGuest()).toBeTruthy();
  });

  it.each([["no network", lost], ["503", down]])("%s: only the frame speaks; back again, no error is left and nobody pressed anything", async (_name, failure) => {
    await useOnce(guests, firstGuest);
    network.failure = failure;
    launch(guests);
    await screen.findByTestId("connection-status").then((region) => waitFor(() => expect(region.textContent).not.toBe(""), { timeout: 5_000 }));
    await waitFor(() => expect(screen.queryAllByRole("listitem").length).toBeGreaterThan(0));
    // Long enough for the second try of every read to fail too.
    await new Promise((resolve) => { setTimeout(resolve, 1_500); });
    const quiet = (): void => {
      expect(screen.queryByTestId("email-status-retry")).toBeNull();
      expect(screen.queryAllByTestId(/^email-unknown-/)).toHaveLength(0);
      expect(screen.queryAllByRole("alert")).toHaveLength(0);
    };
    quiet();
    network.failure = null;
    await waitFor(() => expect(screen.getByTestId("connection-status").textContent).toBe(""), { timeout: 8_000 });
    await waitFor(() => expect(screen.queryAllByTestId(/^email-row-/).length).toBeGreaterThan(0), { timeout: 3_000 });
    quiet();
  }, 20_000);

  it("only the state of the e-mails fails: the list says so", async () => {
    network.failure = down;
    network.only = /invitations\/email/;
    launch(guests, { exp: LIVE });
    expect(await screen.findByTestId("email-status-retry", {}, { timeout: 5_000 })).toBeTruthy();
    expect(screen.getByTestId("connection-status").textContent).toBe("");
  });

  it("a renewal refused with 401 ends the session and takes the copies with it", async () => {
    await useOnce(guests, firstGuest);
    network.failure = () => Promise.reject(toApiError(401, "c"));
    const manager = launch(guests);
    await waitFor(() => expect(manager.getState().status).toBe("anonymous"));
    await waitFor(() => expect(fileCount() + secureStoreSnapshot().size).toBe(0));
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("signing out without network removes the copies too", async () => {
    await useOnce(guests, firstGuest);
    network.failure = lost;
    const manager = launch(guests);
    await firstGuest();
    await act(async () => { await manager.logout().catch(() => undefined); });
    await waitFor(() => expect(fileCount() + secureStoreSnapshot().size).toBe(0));
  });

  it("another account on the same phone does not see them", async () => {
    await useOnce(guests, firstGuest);
    network.failure = lost;
    launch(guests, { user: "u-other" });
    await screen.findByTestId("connection-offline", {}, { timeout: 5_000 });
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    await waitFor(() => expect(fileCount()).toBe(0));
  });

  it("a damaged file: the app starts and says there is no connection, without an hour", async () => {
    await useOnce(guests, firstGuest);
    for (const name of writtenBytes.keys()) writtenBytes.set(name, new Uint8Array(200));
    network.failure = lost;
    launch(guests);
    expect((await screen.findByTestId("connection-offline", {}, { timeout: 5_000 })).textContent).toBe("Sin conexión");
  });

  it("«Mis celebraciones» opens with its table", async () => {
    await useOnce(<CelebrationsScreen onNavigate={nav} />, () => screen.findAllByText("Ana y Luis"));
    network.failure = lost;
    launch(<CelebrationsScreen onNavigate={nav} />);
    expect((await screen.findAllByText("Ana y Luis")).length).toBeGreaterThan(0);
    await screen.findByTestId("connection-offline", {}, { timeout: 5_000 });
    expect(screen.queryByTestId("retry-list")).toBeNull();
  });

  it("a form does not open on the phone's copy: it says it needs a connection", async () => {
    await useOnce(<SummaryScreen celebrationId={celebration.id} onNavigate={nav} />, () => screen.findByTestId("count-total", {}, { timeout: 5_000 }));
    network.failure = lost;
    launch(<GuestFormScreen celebrationId={celebration.id} onNavigate={nav} />);
    expect(await screen.findByText("Para esto necesitas conexión", {}, { timeout: 5_000 })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    network.failure = null;
    fireEvent.click(screen.getByTestId("connection-needed-retry"));
    expect((await screen.findAllByRole("textbox", {}, { timeout: 5_000 })).length).toBeGreaterThan(0);
  });

  it("DOne down with its gateway up: a form blames DOne, not the internet, and its button stays put with the focus", async () => {
    await useOnce(<SummaryScreen celebrationId={celebration.id} onNavigate={nav} />, () => screen.findByTestId("count-total", {}, { timeout: 5_000 }));
    network.failure = down;
    network.gateway = true;
    launch(<GuestFormScreen celebrationId={celebration.id} onNavigate={nav} />);
    expect(await screen.findByText("DOne no responde por ahora", {}, { timeout: 5_000 })).toBeTruthy();
    expect(screen.queryByText(/conexión|internet/i)).toBeNull();
    const button = screen.getByTestId("connection-needed-retry");
    button.focus();
    let gone = false;
    const observer = new MutationObserver(() => { gone ||= !button.isConnected; });
    observer.observe(document.body, { childList: true, subtree: true });
    // The first automatic re-read (4 s) and its second try.
    await new Promise((resolve) => { setTimeout(resolve, 6_500); });
    observer.disconnect();
    expect(gone).toBe(false);
    expect(document.activeElement).toBe(button);
  }, 20_000);

  it("a guest's detail without network says it is the detail that needs it, not a change", async () => {
    await useOnce(<SummaryScreen celebrationId={celebration.id} onNavigate={nav} />, () => screen.findByTestId("count-total", {}, { timeout: 5_000 }));
    network.failure = lost;
    launch(<GuestDetailScreen celebrationId={celebration.id} guestId="g-1" onNavigate={nav} />);
    expect(await screen.findByText(/^La ficha de cada invitado necesita conexión/, {}, { timeout: 5_000 })).toBeTruthy();
    expect(screen.queryByText(/cambios/)).toBeNull();
  });

  it("a guest opened from the list once the network is gone says the same, and opens by itself when it returns", async () => {
    network.failure = lost;
    network.only = /\/guests\/(?!celebrations\/[^/]+\/(?:summary|guests\?))/;
    const guest = mock.addGuest({ name: "Delia Flores", phone: "+59170012346" });
    launch(<GuestDetailScreen celebrationId={celebration.id} guestId={guest.id} onNavigate={nav} />, { exp: LIVE });
    expect(await screen.findByText(/^La ficha de cada invitado necesita conexión/, {}, { timeout: 5_000 })).toBeTruthy();
    expect(screen.queryByText(/escribiste/)).toBeNull();
    network.failure = null;
    expect((await screen.findAllByText("Delia Flores", {}, { timeout: 8_000 })).length).toBeGreaterThan(0);
  });

  it("the connection drops with a form half written: saving says it, what was typed stays and nothing is sent later", async () => {
    launch(<GuestFormScreen celebrationId={celebration.id} onNavigate={nav} />, { exp: LIVE });
    const name = (await screen.findAllByRole("textbox", {}, { timeout: 5_000 }))[0] as HTMLInputElement;
    fireEvent.change(name, { target: { value: "Tía Rosa" } });
    const email = screen.getAllByRole("textbox")[1] as HTMLInputElement;
    fireEvent.change(email, { target: { value: "rosa@example.invalid" } });
    network.failure = lost;
    const before = mock.state.log.filter((request) => request.method === "POST").length;
    fireEvent.click(screen.getByRole("button", { name: /Guardar|Agregar/ }));
    expect(await screen.findByText(/no sabemos si se guardó\. Lo que escribiste sigue aquí/, {}, { timeout: 5_000 })).toBeTruthy();
    expect(name.value).toBe("Tía Rosa");
    network.failure = null;
    await waitFor(() => expect(screen.queryByTestId("connection-offline")).toBeNull(), { timeout: 8_000 });
    expect(name.value).toBe("Tía Rosa");
    // «No hay conexión» is not left written once there is one.
    expect(await screen.findByText("Ya hay conexión. Puede que ya se haya guardado. Revisa tu lista de invitados antes de repetir.")).toBeTruthy();
    expect(screen.queryByText(/No hay conexión con el servidor/)).toBeNull();
    expect(mock.state.log.filter((request) => request.method === "POST").length).toBe(before);
  });
});

describe("carril A + B · the gifts over the phone's copy", () => {
  const list = <GiftsScreen celebrationId={celebration.id} onNavigate={nav} />;
  const title = (): Promise<HTMLElement[]> => screen.findAllByText("Olla de barro", {}, { timeout: 5_000 });

  it("the list shows the gift «Sin precio», never Bs 0, and does not offer the delivery notes it does not have", async () => {
    await useOnce(list, async () => { await title(); expect((await screen.findByTestId("delivery-notes") as HTMLTextAreaElement).value).toBe("Entregar en la calle Sucre"); });
    network.failure = down;
    network.only = /^\/gifts/;
    launch(list, { exp: LIVE });
    await title();
    await screen.findByTestId("connection-server", {}, { timeout: 5_000 });
    expect(document.body.textContent).toContain("Sin precio");
    expect(document.body.textContent).toContain("De una tienda");
    expect(document.body.textContent).not.toContain("Agregado por ti");
    expect(document.body.textContent).not.toMatch(/Bs\s?0/);
    expect(screen.queryByTestId("delivery-notes")).toBeNull();
    network.failure = null;
    expect((await screen.findByTestId("delivery-notes", {}, { timeout: 12_000 }) as HTMLTextAreaElement).value).toBe("Entregar en la calle Sucre");
  }, 25_000);

  it("the form of a gift waits for the server: over the copy it would show the note and the link as empty", async () => {
    await useOnce(list, title);
    network.failure = down;
    network.only = /^\/gifts/;
    launch(<GiftDetailScreen celebrationId={celebration.id} giftId="g-olla" onNavigate={nav} />, { exp: LIVE });
    expect(await screen.findByTestId("connection-needed-retry", {}, { timeout: 5_000 })).toBeTruthy();
    expect(screen.queryByTestId("gift-detail")).toBeNull();
    network.failure = null;
    expect(await screen.findByTestId("gift-detail", {}, { timeout: 12_000 })).toBeTruthy();
    expect([...document.querySelectorAll("textarea, input")].map((field) => (field as HTMLInputElement).value)).toContain("La roja, no la negra");
  }, 25_000);
});

describe("carril A · limits", () => {
  it("a fixed session (previews, tests) keeps nothing", async () => {
    renderApp(guests, client);
    await firstGuest();
    await new Promise((resolve) => { setTimeout(resolve, 2_500); });
    expect(fileCount()).toBe(0);
    expect(offlineVault).not.toBeNull();
  });

  it("the hour of the reading: today only the hour, another day with its date, in both languages", () => {
    const at = new Date(2026, 11, 23, 10, 28).getTime();
    expect(readingTime(at, "es-BO", at + 60_000)).toEqual({ today: true, text: "10:28" });
    expect(readingTime(at, "en-US", at + 60_000).text).toMatch(/^10:28\sAM$/);
    expect(readingTime(at, "es-BO", at + 86_400_000)).toMatchObject({ today: false, text: expect.stringMatching(/^23 dic.*10:28$/) });
  });

  // Kong's `/health` route has no OPTIONS: a browser that has to ask for permission first never gets the answer, and the notice stays for good.
  it("in a browser the gateway is asked without a preflight or a session, so the notice goes away when DOne is back", async () => {
    vi.useFakeTimers();
    try {
      let back = false;
      const fetchFn = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        const asksPermission = [...new Headers(init?.headers).keys()].some((name) => name !== "accept");
        if (!back || (String(url).endsWith("/health") && asksPermission)) throw new TypeError("Failed to fetch");
        return new Response('{"message":"ok"}', { status: 200 });
      });
      const api = createApiClient({ baseUrl: "http://gw.test", fetchFn: fetchFn as typeof fetch, tokenStore: { getAccessToken: async () => "secret", getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined }, refreshSession: { refresh: async () => { throw new Error("no"); } } });
      const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const { monitor } = createOfflineRuntime(queries, api, null);
      const stop = monitor.start();
      await queries.prefetchQuery({ queryKey: queryKeys.celebration.all, queryFn: () => api.request("/celebrations") });
      await vi.advanceTimersByTimeAsync(0);
      expect(monitor.snapshot().problem).toBe("server");
      back = true;
      await vi.advanceTimersByTimeAsync(5_000);
      expect(monitor.snapshot().problem).toBeNull();
      expect(fetchFn.mock.calls.filter(([url]) => String(url).endsWith("/health"))).toHaveLength(1);
      stop();
    } finally { vi.useRealTimers(); }
  });
});
