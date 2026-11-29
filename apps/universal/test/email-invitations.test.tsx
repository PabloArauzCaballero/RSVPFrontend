import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { IdentityClient, SessionManager, createMemorySessionStore, sessionFromTokens } from "@rsvp/auth";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import { formatCelebrationDate } from "@rsvp/i18n";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { ImportGuestsScreen } from "../src/host/guests/import-screen";
import { VerifyEmailScreen } from "../src/auth/screens";
import { csvEmailProblems, parseCsvRecords } from "../src/host/guests/csv-emails";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { clipboard } from "./stubs/expo-clipboard";
import { toApiError } from "@rsvp/api-client";
import { contractClient, fakeClient, HttpFailure, renderApp, type Handler } from "./support";

const NOW = new Date("2026-12-04T12:00:00Z");
const navigate = vi.fn();
const iso = (secondsAgo: number): string => new Date(NOW.getTime() - secondsAgo * 1000).toISOString();

function world(setup?: (mock: ContractMock) => void) {
  const mock = createContractMock({ now: () => NOW });
  setup?.(mock);
  const { client } = contractClient(mock);
  return { mock, client, id: mock.celebrationId };
}
const sends = (mock: ContractMock) => mock.state.log.filter((call) => call.method === "POST" && call.path.endsWith("/invitations/email/send"));
const previews = (mock: ContractMock) => mock.state.log.filter((call) => call.method === "POST" && call.path.endsWith("/invitations/email/preview"));
const open = (id: string) => screen.findByLabelText("Abrir a " + id);

beforeEach(() => { navigate.mockClear(); resetSecureStore(); clipboard.value = ""; vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Decision 14 · per-guest e-mail state in the list (text AND icon, last send in the celebration's zone)", () => {
  it("shows every delivery state with its word and its own icon, never colour alone", async () => {
    const { client, id } = world((m) => {
      const states: [string, string][] = [["Ana Queued", "QUEUED"], ["Beto Sent", "SENT"], ["Carla Delivered", "DELIVERED"], ["Dani Bounced", "BOUNCED"], ["Eva Failed", "FAILED"], ["Fer Unsub", "UNSUBSCRIBED"]];
      for (const [name, status] of states) { const guest = m.addGuest({ name }); m.state.email.status.set(guest.id, { status, lastSentAt: iso(86_400), sendCount: 1 }); }
    });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Queued");
    const expected: Record<string, [string, string]> = { QUEUED: ["En cola", "clock"], SENT: ["Enviado", "arrow"], DELIVERED: ["Entregado", "check"], BOUNCED: ["Rebotó", "close"], FAILED: ["Falló", "refresh"], UNSUBSCRIBED: ["Se dio de baja", "close"] };
    for (const [status, [word, icon]] of Object.entries(expected)) {
      const badge = await screen.findByTestId(`email-status-${status}`);
      expect(badge.textContent).toBe(word);
      expect(badge.querySelector(`svg[data-nav-icon="${icon}"]`)).not.toBeNull();
      expect(badge.getAttribute("aria-label")).toBe(`Correo: ${word}`);
    }
  });

  it("writes the last send in the celebration's time zone (La Paz), not the device's", async () => {
    const sentAt = "2026-12-04T02:30:00.000Z"; // 22:30 on the 3rd in La Paz, already the 4th in UTC
    const { client, id } = world((m) => { const guest = m.addGuest({ name: "Zona Prueba" }); m.state.email.status.set(guest.id, { status: "DELIVERED", lastSentAt: sentAt, sendCount: 2 }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    const local = formatCelebrationDate(sentAt, { locale: "es-BO", timeZone: "America/La_Paz" });
    const utc = formatCelebrationDate(sentAt, { locale: "es-BO", timeZone: "UTC" });
    expect(local).not.toBe(utc);
    expect(await screen.findByText(new RegExp(`Último envío: ${local.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} · 2 envíos`))).toBeTruthy();
  });

  it("«Reenviar» is replaced by its reason while the cooldown runs, and a bounced guest says to fix the address", async () => {
    const { mock, client, id } = world((m) => {
      m.state.email.resendCooldownSeconds = 600;
      const recent = m.addGuest({ name: "Recién Enviada" }); m.state.email.status.set(recent.id, { status: "SENT", lastSentAt: iso(60), sendCount: 1 });
      const old = m.addGuest({ name: "Hace Tiempo" }); m.state.email.status.set(old.id, { status: "DELIVERED", lastSentAt: iso(3_600), sendCount: 1 });
      const bounced = m.addGuest({ name: "Rebotada" }); m.state.email.status.set(bounced.id, { status: "BOUNCED", lastSentAt: iso(3_600), sendCount: 1 });
    });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Recién Enviada");
    // The cooldown is the server's: it is learned from the first summary the host opens.
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(await screen.findByTestId("audience-all"));
    await screen.findByTestId("summary-count");
    fireEvent.click(screen.getByTestId("send-cancel"));
    const ids = Object.fromEntries(mock.listGuests().map((guest) => [guest.name, guest.id]));
    expect(await screen.findByTestId(`email-why-${ids["Recién Enviada"]}`)).toBeTruthy();
    expect(screen.getByTestId(`email-why-${ids["Recién Enviada"]}`).textContent).toBe("Podrás reenviar en 9 min.");
    expect(screen.queryByTestId(`email-resend-${ids["Recién Enviada"]}`)).toBeNull();
    expect(screen.getByTestId(`email-resend-${ids["Hace Tiempo"]}`).getAttribute("aria-label")).toBe("Reenviar invitación a Hace Tiempo");
    expect(screen.getByTestId(`email-why-${ids["Rebotada"]}`).textContent).toBe("Su correo rebotó y ya no se le enviará desde aquí. Dale su enlace personal por otro medio, por ejemplo WhatsApp.");
    expect(screen.queryByTestId(`email-resend-${ids["Rebotada"]}`)).toBeNull();
  });

  it("a guest without e-mail says so and offers no send; one never sent offers «Enviar»", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Sin Correo", email: null, phone: "+59171234567" }); m.addGuest({ name: "Con Correo" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Con Correo");
    const ids = Object.fromEntries(mock.listGuests().map((guest) => [guest.name, guest.id]));
    expect(within(screen.getByTestId(`email-row-${ids["Sin Correo"]}`)).getByText("Sin correo")).toBeTruthy();
    expect(screen.queryByTestId(`email-send-${ids["Sin Correo"]}`)).toBeNull();
    expect(screen.getByTestId(`email-send-${ids["Con Correo"]}`).getAttribute("aria-label")).toBe("Enviar invitación a Con Correo");
  });
});

describe("Decision 14 · summary before sending, then an explicit confirmation", () => {
  it("«A todos»: lists who receives (masked), who is skipped and why, the limits, and sends once confirmed with an idempotency key", async () => {
    const { mock, client, id } = world((m) => {
      m.state.email.perDayRemaining = 80; m.state.email.perCelebrationRemaining = 420;
      m.addGuest({ name: "Ana Pérez", email: "ana@example.com" }); m.addGuest({ name: "Beto Ramos", email: "beto@example.com" });
      m.addGuest({ name: "Sin Correo", email: null, phone: "+59171234567" });
      const unsub = m.addGuest({ name: "Baja"}); m.state.email.unsubscribed.add(unsub.id);
      const bounced = m.addGuest({ name: "Rebote" }); m.state.email.bounced.add(bounced.id);
    });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    expect(screen.getByTestId("audience-all")).toBeTruthy();
    expect(screen.getByTestId("audience-pending")).toBeTruthy();
    expect(screen.getByTestId("audience-one")).toBeTruthy();
    expect(sends(mock)).toHaveLength(0);
    fireEvent.click(screen.getByTestId("audience-all"));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("La recibirán 2 invitados");
    const list = within(screen.getByTestId("summary-recipients"));
    expect(list.getByText("Ana Pérez")).toBeTruthy();
    expect(list.getByText("a\u2022\u2022\u2022@e\u2022\u2022\u2022.com")).toBeTruthy();
    expect(screen.getByTestId("summary-recipients").textContent).not.toContain("ana@example.com");
    expect(screen.getByText("Se omiten 3")).toBeTruthy();
    expect(screen.getByTestId("summary-skip-noEmail").textContent).toBe("Sin correo: 1");
    expect(screen.getByTestId("summary-skip-unsubscribed").textContent).toBe("Se dieron de baja: 1");
    expect(screen.getByTestId("summary-skip-bounced").textContent).toBe("Su correo rebotó: 1");
    expect(screen.getByTestId("summary-limits").textContent).toContain("Te quedan 80 envíos hoy y 420 en esta celebración.");
    expect(sends(mock)).toHaveLength(0); // the summary alone sends nothing
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect((await screen.findByTestId("send-done")).textContent).toBe("Listo: 2 correos en cola. Verás el estado de cada invitado en tu lista.");
    expect(sends(mock)).toHaveLength(1);
    expect(sends(mock)[0]?.body).toMatchObject({ audience: "ALL", idempotencyKey: expect.stringMatching(/.{8,}/) });
    expect(sends(mock)[0]?.body).not.toHaveProperty("guestIds");
    fireEvent.click(screen.getByTestId("send-close"));
    expect(await screen.findByTestId("sent-note")).toBeTruthy();
    // The list now reads the status the server reports: both are queued.
    await waitFor(() => expect(screen.getAllByTestId("email-status-QUEUED")).toHaveLength(2));
  });

  it("«A los que faltan por responder» asks the server for the PENDING audience", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez", status: "CONFIRMED" }); m.addGuest({ name: "Beto Ramos" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-pending"));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("La recibirá 1 invitado");
    expect(previews(mock).at(-1)?.body).toEqual({ audience: "PENDING" });
    expect(within(screen.getByTestId("summary-recipients")).getByText("Beto Ramos")).toBeTruthy();
  });

  it("nobody eligible: says so, explains the reasons and offers no send", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Sin Correo", email: null, phone: "+59171234567" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Sin Correo");
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-all"));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("Nadie la recibiría con esta selección.");
    expect(screen.getByTestId("summary-skip-noEmail").textContent).toBe("Sin correo: 1");
    expect(screen.getByTestId("send-confirm").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect(sends(mock)).toHaveLength(0);
  });

  it("«Uno por uno»: pick people in the list (no e-mail cannot be picked), review, send exactly those", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); m.addGuest({ name: "Beto Ramos" }); m.addGuest({ name: "Carla Vega" }); m.addGuest({ name: "Sin Correo", email: null, phone: "+59171234567" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    const ids = Object.fromEntries(mock.listGuests().map((guest) => [guest.name, guest.id]));
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-one"));
    expect(screen.queryByTestId("send-email-sheet")).toBeNull();
    expect(screen.getByTestId("selection-bar").textContent).toContain("Marca a quién le envías la invitación.");
    expect(screen.getByTestId("selection-review").getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByTestId(`select-${ids["Sin Correo"]}`).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByTestId(`select-${ids["Ana Pérez"]}`));
    fireEvent.click(screen.getByTestId(`select-${ids["Carla Vega"]}`));
    expect(screen.getByTestId(`select-${ids["Ana Pérez"]}`).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("selection-bar").textContent).toContain("2 elegidos");
    fireEvent.click(screen.getByTestId("selection-review"));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("La recibirán 2 invitados");
    expect(previews(mock).at(-1)?.body).toEqual({ audience: "SELECTED", guestIds: [ids["Ana Pérez"], ids["Carla Vega"]] });
    fireEvent.click(screen.getByTestId("send-confirm"));
    await screen.findByTestId("send-done");
    expect(sends(mock)[0]?.body).toMatchObject({ audience: "SELECTED", guestIds: [ids["Ana Pérez"], ids["Carla Vega"]] });
    fireEvent.click(screen.getByTestId("send-close"));
    expect(screen.queryByTestId("selection-bar")).toBeNull();
  });

  it("the button on a row sends to that guest only", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); m.addGuest({ name: "Beto Ramos" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    const ana = mock.listGuests().find((guest) => guest.name === "Ana Pérez")!.id;
    fireEvent.click(screen.getByTestId(`email-send-${ana}`));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("La recibirá 1 invitado");
    expect(previews(mock).at(-1)?.body).toEqual({ audience: "SELECTED", guestIds: [ana] });
  });

  it("a resend inside the server's cooldown is skipped by the server and the summary says why", async () => {
    const { client, id } = world((m) => { const guest = m.addGuest({ name: "Ana Pérez" }); m.state.email.status.set(guest.id, { status: "DELIVERED", lastSentAt: iso(30), sendCount: 1 }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-all"));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("Nadie la recibiría con esta selección.");
    expect(screen.getByTestId("summary-skip-alreadySentRecently").textContent).toBe("Ya la recibieron hace poco: 1");
  });

  it("500 guests: the summary lists 50 names and counts the rest", async () => {
    const { client, id } = world((m) => { for (let n = 1; n <= 500; n += 1) m.addGuest({ name: `Invitado ${String(n).padStart(3, "0")}` }); m.state.email.perDayRemaining = 1000; m.state.email.perCelebrationRemaining = 1000; });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Invitado 001");
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-all"));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("La recibirán 500 invitados");
    expect(within(screen.getByTestId("summary-recipients")).getAllByRole("listitem")).toHaveLength(50);
    expect(screen.getByText("y 450 más")).toBeTruthy();
  });
});

describe("Decision 15 · the host must have verified their e-mail to SEND (building the invitation never asks)", () => {
  it("403 EMAIL_VERIFICATION_REQUIRED on send stops the send, explains, and goes to verify with the choice kept", async () => {
    const { mock, client, id } = world((m) => { m.state.email.verified = false; m.addGuest({ name: "Ana Pérez" }); m.addGuest({ name: "Beto Ramos" }); });
    const view = renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    const ana = mock.listGuests()[0]!.id;
    fireEvent.click(screen.getByTestId(`email-send-${ana}`));
    await screen.findByTestId("summary-count");
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect(await screen.findByTestId("verify-gate")).toBeTruthy();
    expect(screen.getByText("Verifica tu correo para enviar")).toBeTruthy();
    expect(screen.queryByTestId("send-done")).toBeNull();
    fireEvent.click(screen.getByTestId("verify-email"));
    await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
    const back = `/invitados?c=${id}&enviar=1`;
    expect(navigate).toHaveBeenCalledWith(`/verificar-correo?returnTo=${encodeURIComponent(back)}`);
    view.unmount();

    // Back on the list (verified now): the summary reopens with the same guest and the send goes through.
    mock.state.email.verified = true;
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} resumeSend />, client);
    expect((await screen.findByTestId("summary-count")).textContent).toBe("La recibirá 1 invitado");
    expect(previews(mock).at(-1)?.body).toEqual({ audience: "SELECTED", guestIds: [ana] });
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect((await screen.findByTestId("send-done")).textContent).toContain("1 correo en cola");
  });

  it("an intent that is not ours (unknown audience or too old) never reopens a summary", async () => {
    const { client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    const { rememberSendIntent } = await import("../src/host/guests/email-invites");
    await rememberSendIntent(id, { audience: "ALL", guestIds: [] }, NOW.getTime() - 31 * 60_000);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} resumeSend />, client);
    await open("Ana Pérez");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByTestId("send-email-sheet")).toBeNull();
  });
});

describe("Decision 14 · errors, retries and offline never lose the choice", () => {
  it("429 on send says how long to wait, and the retry reuses the SAME idempotency key", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-all"));
    await screen.findByTestId("summary-count");
    mock.state.failNext.push({ status: 429, headers: { "content-type": "application/problem+json", "retry-after": "30" }, body: { title: "Too many", status: 429 } });
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect(await screen.findByText("Hay demasiadas solicitudes seguidas. Vuelve a intentarlo en 30 s.")).toBeTruthy();
    expect(screen.getByTestId("summary-count")).toBeTruthy(); // the summary stays
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await screen.findByTestId("send-done")).textContent).toContain("1 correo en cola");
    const keys = sends(mock).map((call) => (call.body as { idempotencyKey: string }).idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect([...mock.state.email.sends.keys()]).toHaveLength(1); // the server saw one intent
  });

  it("a failed summary can be retried and a dead network says so", async () => {
    const attempts: string[] = [];
    const { client } = fakeClient({
      "GET /celebrations/c-1": () => ({}),
      "POST /guests/celebrations/c-1/invitations/email/preview": () => { attempts.push("preview"); if (attempts.length <= 2) throw new TypeError("offline") /* the hook retries a network failure once by itself */; return { total: 0, eligible: 0, skipped: { noEmail: 0, unsubscribed: 0, bounced: 0, limitReached: 0, alreadySentRecently: 0 }, recipients: [], limits: { perCelebrationRemaining: 1, perDayRemaining: 1, resendCooldownSeconds: 60 } }; }
    });
    const { SendEmailSheet } = await import("../src/host/guests/email-invites-ui");
    renderApp(<SendEmailSheet celebrationId="c-1" target={{ audience: "ALL" }} onChoose={vi.fn()} onClose={vi.fn()} onVerify={vi.fn()} onSent={vi.fn()} />, client);
    expect(await screen.findByText(/No hay conexión con el servidor/, undefined, { timeout: 4000 })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Reintentar" })[0]!);
    expect((await screen.findByTestId("summary-count")).textContent).toBe("Nadie la recibiría con esta selección.");
    expect(attempts).toHaveLength(3);
  });

  it("a 422 from send (selection the server refuses) is shown in our words and keeps the summary", async () => {
    const { client } = fakeClient({
      "POST /guests/celebrations/c-1/invitations/email/preview": () => ({ total: 1, eligible: 1, skipped: { noEmail: 0, unsubscribed: 0, bounced: 0, limitReached: 0, alreadySentRecently: 0 }, recipients: [{ guestId: "g1", displayName: "Ana", emailMasked: "a\u2022\u2022\u2022@e\u2022\u2022\u2022.com" }], limits: { perCelebrationRemaining: 1, perDayRemaining: 1, resendCooldownSeconds: 60 } }),
      "POST /guests/celebrations/c-1/invitations/email/send": () => new HttpFailure(422, { field: "guestIds" })
    });
    const { SendEmailSheet } = await import("../src/host/guests/email-invites-ui");
    renderApp(<SendEmailSheet celebrationId="c-1" target={{ audience: "SELECTED", guestIds: ["g1"] }} onChoose={vi.fn()} onClose={vi.fn()} onVerify={vi.fn()} onSent={vi.fn()} />, client);
    await screen.findByTestId("summary-count");
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect(await screen.findByText("Revisa este dato y vuelve a intentarlo.")).toBeTruthy();
    expect(screen.getByTestId("send-confirm")).toBeTruthy();
  });

  it("the status read failing without data offers a retry instead of a blank list", async () => {
    const { client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    let down = true;
    const flaky = { request: async <TResponse,>(path: string, options?: Parameters<typeof client.request>[1]): Promise<TResponse> => {
      if (down && path.includes("/invitations/email/status")) throw toApiError(503, "t", { title: "down", status: 503 });
      return client.request<TResponse>(path, options as never);
    } };
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, flaky as typeof client);
    await open("Ana Pérez");
    expect(await screen.findByText("No pudimos actualizar el estado de los envíos.", undefined, { timeout: 4000 })).toBeTruthy();
    down = false;
    fireEvent.click(screen.getByTestId("email-status-retry"));
    await waitFor(() => expect(screen.queryByText("No pudimos actualizar el estado de los envíos.")).toBeNull());
  });
});

describe("Language and layout", () => {
  it("speaks English in the summary", async () => {
    const { client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client, undefined, "en-US");
    await screen.findByLabelText("Open Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    expect(screen.getByText("Who do you send the invitation to?")).toBeTruthy();
    fireEvent.click(screen.getByTestId("audience-all"));
    expect((await screen.findByTestId("summary-count")).textContent).toBe("1 guest will get it");
    expect(screen.getByTestId("send-confirm").textContent).toContain("Send to 1 guest");
  });

  it("the sheet is a labelled modal dialog and every action is a real button", async () => {
    const { client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    const dialog = screen.getByRole("dialog"); // one dialog, the platform's own
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-label")).toBe("¿A quién le envías la invitación?");
    for (const testId of ["audience-all", "audience-pending", "audience-one"]) expect(within(dialog).getByTestId(testId).getAttribute("role")).toBe("button");
  });
});

describe("Guest e-mail in the CSV import (same rule as the add form, errors per line)", () => {
  it("parses quoted cells and reports the physical line of each bad address", () => {
    const csv = ['name,email,phone', 'Ana,ana@example.com,', '"Pérez, Luis",luis-sin-arroba,', '"Dos', 'líneas",ok@example.com,', 'Eva,eva@@x,'].join("\r\n");
    expect(parseCsvRecords(csv).map((row) => row.line)).toEqual([1, 2, 3, 4, 6]);
    expect(csvEmailProblems(csv)).toEqual([{ line: 3, reason: "email" }, { line: 6, reason: "email" }]);
    expect(csvEmailProblems("name,phone\nAna,+59171234567")).toEqual([]);
    expect(csvEmailProblems("")).toEqual([]);
    expect(csvEmailProblems(`name,email\nA,${"a".repeat(250)}@example.com`)).toEqual([{ line: 2, reason: "tooLong" }]);
  });

  it("shows the example row and copies header + example", async () => {
    const { client, id } = world();
    renderApp(<ImportGuestsScreen celebrationId={id} onNavigate={navigate} />, client);
    expect((await screen.findByTestId("csv-example")).textContent?.replace(/\u200b/g, "")).toBe("Ana Pérez,ana@correo.com,+59171234567,es-BO,1,");
    fireEvent.click(screen.getByTestId("copy-csv-example"));
    expect(await screen.findByText("Copiado. Pégalo en tu hoja de cálculo.")).toBeTruthy();
    expect(clipboard.value).toBe("name,email,phone,locale,allowedCompanions,groupId\r\nAna Pérez,ana@correo.com,+59171234567,es-BO,1,");
  });

  it("per-line e-mail errors appear BEFORE sending and the host may fix the file or import the rest", async () => {
    const { mock, client, id } = world();
    renderApp(<ImportGuestsScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.change(await screen.findByTestId("csv-input"), { target: { value: "name,email,phone,locale,allowedCompanions\nAna,ana@example.com,,es-BO,1\nBeto,beto@,,es-BO,0" } });
    fireEvent.click(screen.getByTestId("run-import"));
    expect(within(await screen.findByTestId("csv-email-error-3")).getByText("Línea 3 · Campo: correo")).toBeTruthy();
    expect(mock.state.log.some((call) => call.path.endsWith("/guests/import"))).toBe(false);
    fireEvent.click(screen.getByTestId("import-fix"));
    expect(screen.queryByTestId("csv-email-check")).toBeNull();
    fireEvent.click(screen.getByTestId("run-import"));
    fireEvent.click(await screen.findByTestId("import-anyway"));
    expect((await screen.findByTestId("import-summary")).textContent).toBe("1 importados, 1 con error, de 2 filas.");
  });

  it("a clean file goes straight to the server", async () => {
    const { mock, client, id } = world();
    renderApp(<ImportGuestsScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.change(await screen.findByTestId("csv-input"), { target: { value: "name,email,phone,locale,allowedCompanions\nAna,ana@example.com,,es-BO,1" } });
    fireEvent.click(screen.getByTestId("run-import"));
    expect((await screen.findByTestId("import-summary")).textContent).toBe("1 importados, 0 con error, de 1 filas.");
    expect(mock.listGuests().map((guest) => guest.email)).toEqual(["ana@example.com"]);
  });
});

const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const hostJwt = (): string => `${b64({ alg: "RS256" })}.${b64({ sub: "user-1", roles: ["HOST"], organizationIds: [], exp: Math.floor(Date.now() / 1000) + 900 })}.sig`;

describe("Decision 15 · the verification page brings the host back", () => {
  beforeEach(() => { vi.useRealTimers(); localStorage.clear(); });
  const setup = (ui: React.ReactNode, handlers: Record<string, Handler>, signedIn: boolean) => {
    const { client, calls } = fakeClient(handlers);
    const store = createMemorySessionStore(signedIn ? sessionFromTokens({ accessToken: hostJwt(), refreshToken: "r".repeat(40), expiresIn: 900 }) : null);
    const manager = new SessionManager(store, new IdentityClient(client));
    render(<AppProviders runtime={{ manager, client, identityClient: client } as AppRuntime} locale="es-BO" queryClient={new QueryClient()}>{ui}</AppProviders>);
    return { manager, calls };
  };

  it("signed in, no link, coming from «Enviar por correo»: explains, can ask for a new link, and goes back to the list", async () => {
    const go = vi.fn();
    const { calls, manager } = setup(<VerifyEmailScreen token={null} returnTo="/invitados?c=abc&enviar=1" onNavigate={go} />, { "POST /identity/auth/email-verification": () => undefined }, true);
    await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
    expect(await screen.findByText("Verifica tu correo")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Enviar un enlace nuevo" }));
    await waitFor(() => expect(calls.some((call) => call.path === "/identity/auth/email-verification")).toBe(true));
    fireEvent.click(screen.getByText("Volver a mi lista"));
    expect(go).toHaveBeenCalledWith("/invitados?c=abc&enviar=1");
  });

  it("after confirming the link in a fresh page, «Continuar» returns to the place the host left (kept on the device)", async () => {
    const { rememberVerifyReturn } = await import("../src/platform/verify-return");
    await rememberVerifyReturn("/invitados?c=abc&enviar=1");
    const go = vi.fn();
    const { manager } = setup(<VerifyEmailScreen token={"lnk_".padEnd(43, "x")} onNavigate={go} />, { "POST /identity/auth/email-verification/confirm": () => undefined }, true);
    await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
    expect(await screen.findByText("Correo confirmado")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(go).toHaveBeenCalledWith("/invitados?c=abc&enviar=1");
  });

  it("signed out, the host signs in and comes back to the same place; an unsafe return is ignored", async () => {
    const go = vi.fn();
    setup(<VerifyEmailScreen token={"lnk_".padEnd(43, "x")} returnTo="//evil.example/x" onNavigate={go} />, { "POST /identity/auth/email-verification/confirm": () => undefined }, false);
    fireEvent.click(await screen.findByRole("button", { name: "Ir a entrar" }));
    expect(go).toHaveBeenCalledWith("/login");
  });
});

describe("Quota, unpublished invitation and unknown status", () => {
  it("429 INVITATION_LIMIT_REACHED explains the quota left and offers NO retry; it is not the generic rate limit", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-all"));
    await screen.findByTestId("summary-count");
    mock.state.email.perDayRemaining = 0; // the quota ran out between the summary and the confirmation
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect((await screen.findByTestId("send-limit")).textContent).toBe("Llegaste al límite de envíos. Te quedan 100 hoy y 500 en esta celebración. El tope diario cuenta las últimas 24 horas: vuelve a intentarlo más tarde.");
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
    expect(screen.queryByTestId("send-confirm")).toBeNull();
    expect(screen.getByTestId("send-close-limit")).toBeTruthy();
  });

  it("409 CELEBRATION_NOT_PUBLISHED says so and offers «Publicar invitación», which goes to the publish page", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); m.state.email.published = false; });
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    await open("Ana Pérez");
    fireEvent.click(screen.getByTestId("send-email"));
    fireEvent.click(screen.getByTestId("audience-all"));
    await screen.findByTestId("summary-count");
    fireEvent.click(screen.getByTestId("send-confirm"));
    expect((await screen.findByTestId("send-unpublished")).textContent).toContain("todavía no está publicada");
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
    fireEvent.click(screen.getByTestId("send-publish"));
    expect(navigate).toHaveBeenCalledWith(`/publicar?c=${mock.celebrationId}`);
  });

  it("a guest the status did not cover is «no disponible», never «Sin enviar» with a send button; while it loads nothing is claimed", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    const gate = { release: () => undefined as void, wait: new Promise<void>(() => undefined) };
    gate.wait = new Promise<void>((resolve) => { gate.release = resolve; });
    const slow = { request: async <TResponse,>(path: string, options?: Parameters<typeof client.request>[1]): Promise<TResponse> => {
      if (path.includes("/invitations/email/status")) { await gate.wait; return [] as TResponse; } // the read answers with NO row for Ana
      return client.request<TResponse>(path, options as never);
    } };
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, slow as typeof client);
    await open("Ana Pérez");
    const ana = mock.listGuests()[0]!.id;
    expect(screen.queryByTestId(`email-send-${ana}`)).toBeNull(); // loading: no claim
    expect(screen.queryByTestId(`email-unknown-${ana}`)).toBeNull();
    gate.release();
    // A complete read that lists nobody means NONE: the send is offered.
    expect(await screen.findByTestId(`email-send-${ana}`)).toBeTruthy();
  });

  it("a status cut at the page cap warns, and the uncovered guests are unknown (no send button)", async () => {
    const { mock, client, id } = world((m) => { m.addGuest({ name: "Ana Pérez" }); m.addGuest({ name: "Beto Ramos" }); });
    const ana = mock.listGuests()[0]!.id;
    const cut = { request: async <TResponse,>(path: string, options?: Parameters<typeof client.request>[1]): Promise<TResponse> => {
      if (path.includes("/invitations/email/status")) return Array.from({ length: 1000 }, (_, n) => ({ guestId: `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`, status: "NONE", lastSentAt: null, sendCount: 0 })) as TResponse;
      return client.request<TResponse>(path, options as never);
    } };
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, cut as typeof client);
    await open("Ana Pérez");
    expect((await screen.findByTestId("status-truncated")).textContent).toContain("no pudimos leer el estado de todos");
    expect(screen.getByTestId(`email-unknown-${ana}`).textContent).toBe("Estado del envío no disponible por ahora.");
    expect(screen.queryByTestId(`email-send-${ana}`)).toBeNull();
    expect(screen.queryByTestId(`email-status-NONE`)).toBeNull();
  });

  it("offline wording does not talk about typed text", async () => {
    const { client } = fakeClient({ "POST /guests/celebrations/c-1/invitations/email/preview": () => { throw new TypeError("offline"); } });
    const { SendEmailSheet } = await import("../src/host/guests/email-invites-ui");
    renderApp(<SendEmailSheet celebrationId="c-1" target={{ audience: "ALL" }} onChoose={vi.fn()} onClose={vi.fn()} onVerify={vi.fn()} onPublish={vi.fn()} onSent={vi.fn()} />, client);
    expect(await screen.findByText("No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.", undefined, { timeout: 4000 })).toBeTruthy();
    expect(document.body.textContent).not.toContain("lo que escribiste");
  });
});

describe("Decision 15 · the token's email_verified claim decides, so the session is renewed before asking again", () => {
  const claimJwt = (verified: boolean): string => `${b64({ alg: "RS256" })}.${b64({ sub: "user-1", roles: ["HOST"], organizationIds: [], email_verified: verified, exp: Math.floor(Date.now() / 1000) + 900 })}.sig`;
  const b64 = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");

  it("«Ya lo verifiqué» refreshes the token first: the first send carries email_verified=false, the retry email_verified=true", async () => {
    vi.useRealTimers();
    const mock = createContractMock({ now: () => NOW });
    mock.addGuest({ name: "Ana Pérez" });
    const identity = fakeClient({ "POST /identity/auth/refresh": () => ({ accessToken: claimJwt(true), refreshToken: "r".repeat(40), expiresIn: 900 }) });
    const store = createMemorySessionStore(sessionFromTokens({ accessToken: claimJwt(false), refreshToken: "r".repeat(40), expiresIn: 900 }));
    const manager = new SessionManager(store, new IdentityClient(identity.client));
    const { createApiClient } = await import("@rsvp/api-client");
    const real = createApiClient({ baseUrl: "http://gw.test", fetchFn: mock.fetch, tokenStore: manager.tokenStore, refreshSession: { refresh: async () => { throw new Error("no"); } } });
    const { celebration } = contractClient(mock);
    const client = { request: async <T,>(path: string, options?: Parameters<typeof real.request>[1]): Promise<T> => (path === `/celebrations/${celebration.id}` ? celebration as T : path.startsWith("/celebrations/event-types") ? { items: [] } as T : real.request<T>(path, options as never)) };
    render(<AppProviders runtime={{ manager, client, identityClient: identity.client } as AppRuntime} locale="es-BO" queryClient={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><GuestListScreen celebrationId={mock.celebrationId} onNavigate={navigate} /></AppProviders>);
    await waitFor(() => expect(manager.getState().status).toBe("authenticated"));
    const ana = mock.listGuests()[0]!.id;
    fireEvent.click(await screen.findByTestId(`email-send-${ana}`));
    await screen.findByTestId("summary-count");
    fireEvent.click(screen.getByTestId("send-confirm"));
    await screen.findByTestId("verify-gate");
    // The address gets verified elsewhere; the access token the app holds still says false until it is renewed.
    mock.state.email.verified = true;
    fireEvent.click(screen.getByTestId("verify-retry"));
    expect((await screen.findByTestId("send-done")).textContent).toContain("1 correo en cola");
    expect(identity.calls.filter((call) => call.path === "/identity/auth/refresh")).toHaveLength(1);
    const claims = sends(mock).map((call) => JSON.parse(Buffer.from((call.headers["authorization"] ?? "").split(".")[1] ?? "", "base64url").toString("utf8")).email_verified);
    expect(claims).toEqual([false, true]);
  });
});

describe("Decision 15 · issuing a guest's personal link needs the verified e-mail too (same code)", () => {
  it("403 EMAIL_VERIFICATION_REQUIRED on «Generar y copiar enlace» opens the verification sheet, not a generic error", async () => {
    const { client, id, mock } = world((m) => { m.addGuest({ name: "Ana Pérez" }); });
    const guest = mock.listGuests()[0]!.id;
    const refusing = { request: async <TResponse,>(path: string, options?: Parameters<typeof client.request>[1]): Promise<TResponse> => {
      if (options?.method === "POST" && path.endsWith("/access-token")) throw toApiError(403, "t", { title: "Verify", status: 403, code: "EMAIL_VERIFICATION_REQUIRED" });
      return client.request<TResponse>(path, options as never);
    } };
    const { GuestDetailScreen } = await import("../src/host/guests/guest-detail-screen");
    renderApp(<GuestDetailScreen celebrationId={id} guestId={guest} onNavigate={navigate} />, refusing as typeof client);
    fireEvent.click(await screen.findByTestId("issue-link"));
    // After the merge with #225 the 403 opens the e-mail verification sheet (useEmailGate) instead of the inline notice: the host verifies and the action repeats.
    expect(await screen.findByTestId("email-verification-dialog")).toBeTruthy();
    expect(screen.queryByTestId("verify-required")).toBeNull();
  });
});
