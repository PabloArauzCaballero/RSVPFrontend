import type React from "react";
import { focusManager } from "@tanstack/react-query";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GiftsScreen } from "../src/host/gifts/gifts-screen";
import { PreferencesScreen } from "../src/host/guests/preferences-screen";
import { ModesScreen } from "../src/host/modes-screen";
import { PublishScreen } from "../src/host/publish-checklist";
import { baseHandlers, CELEBRATION, fakeClient, renderApp, type Handler } from "./support";

/**
 * Carril A, punto 6 · the answer is lost: the server applies the change and only then the request fails, with the same `TypeError` of a request
 * that never left. No screen may say that nothing changed, and once something answers again it shows what the server kept.
 */
const navigate = vi.fn();
const lost = (): never => { throw new TypeError("Network request failed"); };
const confirm = async (title: RegExp): Promise<void> => { const dialog = (await screen.findAllByRole("alert")).at(-1) as HTMLElement; fireEvent.click(within(dialog).getAllByText(title).at(-1) as HTMLElement); };
const checked = (testID: string): string | null => screen.getByTestId(testID).getAttribute("aria-checked");

/** A server with one celebration that keeps what it receives and never gets its answer through. */
function server(extra: Record<string, Handler> = {}) {
  let celebration: Record<string, unknown> = { ...CELEBRATION, status: "PUBLISHED", version: 3 };
  let preferences: Record<string, unknown> = { channels: { EMAIL: true, SMS: false, WHATSAPP: false, PUSH: true }, eventTypes: {}, quietHours: { start: 22, end: 8, source: "DEFAULT" } };
  let gifts = { showRequesterToHost: true, showRequesterToGuests: false, version: 1 };
  const apply = (patch: Record<string, unknown>): never => { celebration = { ...celebration, ...patch, version: Number(celebration["version"]) + 1 }; return lost(); };
  return fakeClient({
    ...baseHandlers(), "GET /celebrations/c-1": () => celebration,
    "GET /celebrations/c-1/publish-check": () => ({ ready: true, missingFields: [], status: celebration["status"], version: celebration["version"] }), "GET /media/celebrations/c-1/assets": () => ({ items: [] }),
    "PUT /celebrations/c-1/settings": (call) => apply({ settings: { ...(celebration["settings"] as object), ...(call.body as object) } }),
    "PATCH /celebrations/c-1": (call) => apply(call.body as Record<string, unknown>),
    "POST /celebrations/c-1/unpublish": () => apply({ status: "DRAFT" }), "POST /celebrations/c-1/archive": () => apply({ status: "ARCHIVED" }),
    "GET /notifications/celebrations/c-1/preferences": () => preferences,
    "PATCH /notifications/celebrations/c-1/preferences": (call) => { preferences = { ...preferences, channels: { ...(preferences["channels"] as object), ...((call.body as { channels: object }).channels) } }; return lost(); },
    "GET /gifts/celebrations/c-1/items": () => ({ items: [], partnerPriorityEnabled: true, nextCursor: null }), "GET /gifts/celebrations/c-1/reservations": () => ({ items: [] }),
    "GET /gifts/celebrations/c-1/gift-settings": () => gifts,
    "PUT /gifts/celebrations/c-1/gift-settings": (call) => { gifts = { ...gifts, ...(call.body as object), version: 2 }; return lost(); },
    ...extra
  });
}

interface Case { readonly name: string; readonly ui: React.ReactNode; readonly act: () => Promise<void>; /** What the screen shows once it has read again. */ readonly truth: () => void }
const publish = <PublishScreen celebrationId="c-1" onNavigate={navigate} />;
const menu = async (item: string): Promise<void> => { fireEvent.click(await screen.findByTestId("more-publish")); fireEvent.click(await screen.findByTestId(item)); };
const CASES: readonly Case[] = [
  { name: "modos", ui: <ModesScreen celebrationId="c-1" onNavigate={navigate} />, act: async () => { fireEvent.click(await screen.findByTestId("switch-giftReservationMode")); await confirm(/^Confirmar|^Cambiar|^Sí/); }, truth: () => expect(screen.getByTestId("switch-giftReservationMode").textContent).not.toContain("Automático") },
  { name: "despublicar", ui: publish, act: async () => { await menu("unpublish"); await confirm(/^Despublicar$/); }, truth: () => expect(screen.getByTestId("publish")).toBeTruthy() },
  { name: "archivar", ui: publish, act: async () => { await menu("archive"); await confirm(/^Archivar/); }, truth: () => expect(screen.queryByTestId("more-publish")).toBeNull() },
  { name: "buscadores", ui: publish, act: async () => { fireEvent.click(await screen.findByTestId("search-indexing-switch")); }, truth: () => expect(checked("search-indexing-switch")).toBe("true") },
  { name: "avisos", ui: <PreferencesScreen celebrationId="c-1" onNavigate={navigate} />, act: async () => { fireEvent.click(await screen.findByTestId("pref-EMAIL")); }, truth: () => expect(checked("pref-EMAIL")).toBe("false") },
  { name: "quién reservó", ui: <GiftsScreen celebrationId="c-1" onNavigate={navigate} />, act: async () => { fireEvent.click(await screen.findByTestId("visibility-showRequesterToHost")); }, truth: () => expect(checked("visibility-showRequesterToHost")).toBe("false") }
];

afterEach(() => { cleanup(); focusManager.setFocused(undefined); });
describe("the server saved and its answer was lost", () => {
  it.each(CASES)("$name: it is not said that nothing changed, and the screen ends up showing what was saved", async ({ ui, act, truth }) => {
    const { client, calls } = server();
    renderApp(ui, client);
    await act();
    await waitFor(() => expect(calls.some((call) => call.method !== "GET")).toBe(true));
    await screen.findByText(/^No pudimos confirmar el cambio|^Ya hay conexión\. Revisa cómo quedó/);
    expect(document.body.textContent).not.toMatch(/No se cambió nada|volvimos al valor anterior|siguen? aquí/);
    await waitFor(truth, { timeout: 8_000 });
    await waitFor(() => expect(screen.queryByText(/No pudimos confirmar el cambio/)).toBeNull(), { timeout: 8_000 });
    expect(document.body.textContent).not.toMatch(/No se cambió nada|volvimos al valor anterior|siguen? aquí/);
    expect(calls.filter((call) => call.method !== "GET")).toHaveLength(1);
  }, 20_000);

  /** `/health` answers and the services behind do not: the case seen on a simulator, with the old value still on screen. */
  it.each(CASES)("$name: while its read keeps failing it is not said to be ready to check, whatever else answers", async ({ ui, act: change, truth }) => {
    let cut = false;
    const { client, calls } = server();
    const request = client.request.bind(client);
    vi.spyOn(client, "request").mockImplementation(((path: string, options?: { readonly method?: string }) => {
      const reading = (options?.method ?? "GET") === "GET";
      if (cut && reading && path !== "/health") return Promise.reject(new TypeError("Network request failed"));
      if (!reading) cut = true;
      return request(path, options as never);
    }) as typeof client.request);
    renderApp(ui, client);
    await change();
    await screen.findByText(/^No pudimos confirmar el cambio/);
    // Coming back to the app asks at once, without waiting for the next turn.
    const comeBack = (): void => { act(() => { focusManager.setFocused(false); focusManager.setFocused(true); }); };
    comeBack();
    await waitFor(() => expect(calls.some((call) => call.path === "/health")).toBe(true));
    // Long enough for the reads to fail their second try too.
    await new Promise((resolve) => { setTimeout(resolve, 1_500); });
    expect(screen.getByText(/^No pudimos confirmar el cambio/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Ya hay conexión/);
    cut = false;
    comeBack();
    await screen.findByText(/^Ya hay conexión\. Revisa cómo quedó/, undefined, { timeout: 4_000 });
    truth();
  }, 30_000);
});
