import type React from "react";
import { focusManager } from "@tanstack/react-query";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, RequestTimeoutError } from "@rsvp/api-client";
import { ExternalScreen } from "../src/host/gifts/external-screen";
import { creationInDoubt } from "../src/host/creation-notice";
import { GroupsScreen } from "../src/host/guests/groups-screen";
import { GuestFormScreen } from "../src/host/guests/guest-form-screen";
import { ImportGuestsScreen } from "../src/host/guests/import-screen";
import { OnboardingScreen } from "../src/host/onboarding";
import { baseHandlers, fakeClient, HttpFailure, pickOnboardingDate, pickTime, renderApp } from "./support";

/**
 * Carril A, punto 6 · a form that CREATES something: the server saves it and only then the request fails. Pressing again would make another, so
 * neither before nor after the connection is back may the screen say that it is still to be saved.
 */
const navigate = vi.fn();
const lost = (): never => { throw new TypeError("Network request failed"); };
const FRESH = { updatedAt: null, lastEventAt: null, pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 };

/** Keeps what it receives and never gets its answer through. */
function server(answer: () => unknown = lost) {
  const saved: string[] = [];
  const keep = (what: string): unknown => { saved.push(what); return answer(); };
  const { client, calls } = fakeClient({
    ...baseHandlers(),
    "GET /guests/celebrations/c-1/groups": () => ({ items: saved.map((name, index) => ({ id: `g-${index}`, name, memberCount: 0 })) }),
    "GET /guests/celebrations/c-1/guest-list": () => ({ items: [], total: 0, freshness: FRESH }),
    "GET /gifts/celebrations/c-1/items": () => ({ items: [], partnerPriorityEnabled: false, nextCursor: null }),
    "POST /guests/celebrations/c-1/groups": (call) => keep((call.body as { name: string }).name),
    "POST /guests/celebrations/c-1/guests": () => keep("guest"),
    "POST /guests/celebrations/c-1/guests/import": () => keep("csv"),
    "POST /gifts/celebrations/c-1/items": () => keep("gift"),
    "POST /celebrations": () => keep("celebration")
  });
  return { client, calls, saved };
}

const type = async (testID: string, value: string): Promise<void> => { fireEvent.change(await screen.findByTestId(testID), { target: { value } }); };
const press = async (testID: string): Promise<void> => { fireEvent.click(await screen.findByTestId(testID)); };
interface Case { readonly name: string; readonly ui: React.ReactNode; readonly fill: () => Promise<void>; readonly check: string; /** What was saved, already in sight. */ readonly seen?: string }
const CASES: readonly Case[] = [
  { name: "grupo", ui: <GroupsScreen celebrationId="c-1" onNavigate={navigate} />, check: "Revisa tus grupos antes de repetir.", seen: "Familia Rojas", fill: async () => { await type("group-name", "Familia Rojas"); await press("create-group"); } },
  { name: "CSV", ui: <ImportGuestsScreen celebrationId="c-1" onNavigate={navigate} />, check: "Revisa tu lista de invitados antes de repetir.", fill: async () => { await press("use-csv"); await type("csv-input", "name,email,phone\nLuz,luz@example.invalid,"); await press("run-import"); } },
  { name: "invitado", ui: <GuestFormScreen celebrationId="c-1" onNavigate={navigate} />, check: "Revisa tu lista de invitados antes de repetir.", fill: async () => { await type("guest-name", "Luz"); await type("guest-email", "luz@example.invalid"); await press("save-guest"); } },
  {
    name: "regalo", ui: <ExternalScreen celebrationId="c-1" onNavigate={navigate} />, check: "Revisa tu lista de regalos antes de repetir.",
    fill: async () => { await type("external-title", "Olla"); await type("external-url", "https://tienda.example/o"); await type("external-price", "150"); await press("external-submit"); }
  },
  { name: "lista pegada", ui: <ImportGuestsScreen celebrationId="c-1" onNavigate={navigate} />, check: "Al guardar otra vez comprobamos quién ya entró, para no repetir a nadie.", fill: async () => { await type("paste-input", "Luz luz@example.invalid"); await press("review-list"); await press("save-list"); } },
  {
    name: "celebración", ui: <OnboardingScreen step={1} onNavigate={navigate} />, check: "Revisa tus celebraciones antes de repetir.",
    fill: async () => {
      fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
      await press("onboarding-next");
      fireEvent.change(screen.getByLabelText("Novia"), { target: { value: "Ana" } });
      fireEvent.change(screen.getByLabelText("Novio"), { target: { value: "Luis" } });
      await type("onboarding-venue-name", "Salón Las Palmas");
      const later = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
      pickOnboardingDate(later);
      pickTime("Hora", "20:00");
      await press("onboarding-next");
      await press("onboarding-create");
    }
  }
];
/** Nothing that tells the person to save it again. */
const INVITES = /ya puedes guardarlo|inténtalo de nuevo|Reintentar/;

afterEach(() => { cleanup(); focusManager.setFocused(undefined); });
describe("the server created it and its answer was lost", () => {
  it.each(CASES)("$name: it says it may be saved already and where to look, before and after the connection is back", async ({ ui, fill, check, seen }) => {
    const { client, calls, saved } = server();
    renderApp(ui, client);
    await fill();
    expect(await screen.findByText(`No hay conexión con el servidor y no sabemos si se guardó. Lo que escribiste sigue aquí. ${check}`, undefined, { timeout: 3_000 })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(INVITES);
    // Coming back to the app asks at once whether DOne answers.
    act(() => { focusManager.setFocused(false); focusManager.setFocused(true); });
    expect(await screen.findByText(`Ya hay conexión. Puede que ya se haya guardado. ${check}`, undefined, { timeout: 4_000 })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(INVITES);
    if (seen) expect(screen.getByRole("listitem").textContent).toContain(seen);
    expect(saved).toHaveLength(1);
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  }, 15_000);

  it("the gateway lost the answer of the service (504): the same doubt, without blaming the internet", async () => {
    const [group] = CASES as readonly [Case];
    const { client } = server(() => new HttpFailure(504, {}));
    renderApp(group.ui, client);
    await group.fill();
    expect(await screen.findByText(`El servidor no respondió y no sabemos si se guardó. Lo que escribiste sigue aquí. ${group.check}`)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(INVITES);
  });

  it("only where nobody knows: a «no» of the server keeps its own message", () => {
    const api = (status: number): ApiError => new ApiError(status, "c");
    expect(creationInDoubt(new RequestTimeoutError("/x", 1))).toBe("server");
    for (const status of [502, 504]) expect(creationInDoubt(api(status))).toBe("server");
    for (const status of [400, 401, 403, 404, 409, 422, 429, 500, 503]) expect(creationInDoubt(api(status))).toBeNull();
  });
});
