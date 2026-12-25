import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIBRARY, caseVariables, libraryDefault, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import {
  advance, batchExpired, createQueue, guestToHostMessage, linksBody, markCurrent, queueCounts, refreshQueue, textKey, whatsappLinkPhone, whatsappLinkText, type WhatsappLinksBatch
} from "@rsvp/query-hooks";
import { createTranslator, resources } from "@rsvp/i18n";
import { GuestDetailScreen } from "../src/host/guests/guest-detail-screen";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { HostMessagesScreen, draftProblems } from "../src/host/guests/messages-screen";
import { hostChoices } from "../src/host/guests/whatsapp-queue";
import { reserveWhatsapp } from "../src/platform/whatsapp";
import { clipboard } from "./stubs/expo-clipboard";
import { contractClient, renderApp } from "./support";

/**
 * W6 (plan WhatsApp 04-12, guest-rsvp 1.16.0) on the web build (react-native-web) against the contract simulator, which renders and links
 * with the very core the parity test pins (`@rsvp/forms/whatsapp`, injected). A simulator proves the FRONTEND layer only; the real
 * guest-rsvp is in «Pasos para Claude en el Mac» (NOT VERIFIED here).
 */
const ENGINE = { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink };
const NOW = new Date("2026-12-04T12:00:00Z");
const navigate = vi.fn();
const es = createTranslator("es-BO");

function world(setup?: (mock: ContractMock) => void) {
  const mock = createContractMock({ now: () => new Date(), whatsapp: ENGINE, webOrigin: "https://done.example" });
  setup?.(mock);
  const { client } = contractClient(mock);
  return { mock, client, id: mock.celebrationId };
}
const requests = (mock: ContractMock, fragment: string) => mock.state.log.filter((request) => request.path.includes(fragment));
const leaveAndReturn = () => {
  act(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  act(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" }); document.dispatchEvent(new Event("visibilitychange")); });
};

/**
 * PF-2 on the web: W6 reserves the WhatsApp tab inside the tap (`window.open("", "_blank")`, before the request for the link) and sends it
 * to wa.me when the link arrives. A fake tab stands for the browser's: `null` is a tab the browser blocked.
 */
interface FakeTab { url: string | null; opener: unknown; closed: boolean; readonly location: { replace: (url: string) => void }; close: () => void }
let tabs: FakeTab[];
const fakeTab = (): FakeTab => {
  const tab: FakeTab = { url: null, opener: window, closed: false, location: { replace: (url) => { tab.url = url; } }, close: () => { tab.closed = true; } };
  tabs.push(tab);
  return tab;
};
/** The wa.me links the reserved tabs were sent to, in order. */
const navigated = (): string[] => tabs.flatMap((tab) => (tab.url ? [tab.url] : []));
let openURL: ReturnType<typeof vi.spyOn>;
let windowOpen: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  navigate.mockClear(); clipboard.value = ""; tabs = [];
  openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
  windowOpen = vi.spyOn(window, "open").mockImplementation(() => fakeTab() as unknown as Window);
});
afterEach(() => { openURL.mockRestore(); windowOpen.mockRestore(); });

describe("W6 · pure pieces (query-hooks)", () => {
  const batch = (items: WhatsappLinksBatch["items"]): WhatsappLinksBatch => ({ batchId: "b", case: "HOST_INVITATION", templateRef: null, templateVersion: null, items, expiresAt: "2026-12-10T00:00:00Z" });
  const item = (n: number, url: string | null, reason?: "NO_PHONE" | "LIMIT") => ({ guestId: `g${n}`, sendId: url ? `s${n}` : null, displayName: `G${n}`, locale: "es-BO" as const, whatsappUrl: url, expiresAt: url ? "2026-12-10T00:00:00Z" : null, ...(reason ? { reason } : {}) });

  it("the queue goes one guest at a time; who has no link is left out with the reason; skip and next move on", () => {
    let queue = createQueue(batch([item(1, "https://wa.me/59170000001?text=a"), item(2, null, "NO_PHONE"), item(3, "https://wa.me/59170000003?text=c")]));
    expect(queue.entries.map((entry) => entry.item.guestId)).toEqual(["g1", "g3"]);
    expect(queue.leftOut.map((entry) => entry.reason)).toEqual(["NO_PHONE"]);
    queue = markCurrent(queue, "opened");
    queue = advance(queue, false);
    expect(queue.current).toBe(1);
    queue = advance(queue, true);
    expect(queue.current).toBe(-1);
    expect(queueCounts(queue)).toMatchObject({ total: 2, opened: 1, skipped: 1, waiting: 0 });
  });

  it("an empty batch is a finished queue; a refreshed batch keeps what happened and takes the new links", () => {
    expect(createQueue(batch([item(1, null, "LIMIT")])).current).toBe(-1);
    const queue = markCurrent(createQueue(batch([item(1, "https://wa.me/59170000001?text=old")])), "opened");
    const fresh = refreshQueue(queue, batch([item(1, "https://wa.me/59170000001?text=new")]));
    expect(fresh.entries[0]).toMatchObject({ state: "opened", item: { whatsappUrl: "https://wa.me/59170000001?text=new" } });
  });

  it("the text and the number come back out of a wa.me link exactly; expiry is the earliest link's", () => {
    const url = whatsappLink({ phone: "+59177377232", text: "¡Hola Ana! & #1 + 50% 🎉\nhttps://done.example/c/x/rsvp/abc" });
    expect(whatsappLinkText(url)).toBe("¡Hola Ana! & #1 + 50% 🎉\nhttps://done.example/c/x/rsvp/abc");
    expect(whatsappLinkPhone(url)).toBe("+59177377232");
    expect(whatsappLinkPhone("https://wa.me/?text=a")).toBeNull();
    expect(batchExpired({ expiresAt: "2026-12-04T11:59:59Z" }, NOW.getTime())).toBe(true);
    expect(batchExpired({ expiresAt: null }, NOW.getTime())).toBe(false);
  });

  it("a links body sends guestIds only with SELECTED, and a template or an edited text, never both", () => {
    expect(linksBody({ messageCase: "HOST_REMINDER", choice: { templateRef: "done:x" }, audience: "PENDING", guestIds: ["a"] })).toEqual({ case: "HOST_REMINDER", audience: "PENDING", templateRef: "done:x" });
    expect(linksBody({ messageCase: "HOST_INVITATION", choice: { text: "Hola {nombre}" }, audience: "SELECTED", guestIds: ["a"] })).toEqual({ case: "HOST_INVITATION", audience: "SELECTED", text: "Hola {nombre}", guestIds: ["a"] });
  });

  it("PF-1: an edited text never appears in a query key (length and hash only)", () => {
    expect(textKey("Hola Ana, mi número es +59170000000")).not.toContain("Ana");
    expect(textKey("a")).not.toBe(textKey("b"));
  });

  it("W6-5: the guest's greeting to the host is DOne's GUEST_TO_HOST in the guest's language; no number WhatsApp can open, no button", () => {
    expect(guestToHostMessage("+59171234567", "Ana y Luis", "pt-BR")).toEqual({ phoneE164: "+59171234567", text: "Olá, estou escrevendo sobre o convite (Ana y Luis).", url: whatsappLink({ phone: "+59171234567", text: "Olá, estou escrevendo sobre o convite (Ana y Luis)." }) });
    expect(guestToHostMessage("+59171234567", "Ana y Luis", "en-US")?.text).toBe(renderMessage(libraryDefault("GUEST_TO_HOST").text["en-US"], { celebracion: "Ana y Luis" }, "GUEST_TO_HOST"));
    expect(guestToHostMessage("71234567", "Ana y Luis", "es-BO")).toBeNull();
    expect(guestToHostMessage(undefined, "Ana y Luis", "es-BO")).toBeNull();
  });
});

describe("W6 · reserveWhatsapp on the web (PF-2)", () => {
  const link = "https://wa.me/59177377232?text=Hola";
  it("reserves an empty tab at once, cuts it from DOne and sends it to the wa.me link: «opened» only because the tab exists", async () => {
    const chat = reserveWhatsapp();
    expect(windowOpen).toHaveBeenCalledWith("", "_blank");
    expect(await chat.open(link, { phoneE164: "+59177377232", text: "Hola" })).toEqual({ outcome: "opened", text: "Hola", phoneE164: "+59177377232" });
    expect(tabs[0]).toMatchObject({ url: link, opener: null, closed: false });
    expect(openURL).not.toHaveBeenCalled();
  });
  it("negative: a blocked tab (null) is «failed» with the text; a link that is not wa.me never leaves and closes the tab; cancel closes it", async () => {
    windowOpen.mockImplementationOnce(() => null);
    expect((await reserveWhatsapp().open(link, { text: "Hola" })).outcome).toBe("failed");
    const wrong = reserveWhatsapp();
    expect((await wrong.open("https://example.com/?text=Hola", { text: "Hola" })).outcome).toBe("failed");
    expect(tabs[0]).toMatchObject({ url: null, closed: true });
    const cancelled = reserveWhatsapp();
    cancelled.cancel();
    expect(tabs[1]).toMatchObject({ url: null, closed: true });
    expect(navigated()).toEqual([]);
  });
});

describe("W6 · i18n hostMessages", () => {
  const leaves = (tree: unknown, prefix = ""): string[] => Object.entries(tree as Record<string, unknown>).flatMap(([key, value]) => (typeof value === "string" ? [`${prefix}${key}=${value}`] : leaves(value, `${prefix}${key}.`)));
  const keys = (locale: "es-BO" | "en-US" | "pt-BR") => leaves((resources[locale] as unknown as Record<string, unknown>)["hostMessages"]).map((leaf) => leaf.split("=")[0]);
  it("the three languages have the same keys, and pt-BR is Portuguese, not a copy of es-BO", () => {
    expect(keys("en-US")).toEqual(keys("es-BO"));
    expect(keys("pt-BR")).toEqual(keys("es-BO"));
    expect(createTranslator("pt-BR")("hostMessages.guestToHost.action")).toBe("Escrever pelo WhatsApp");
  });
  it("PF-2: no text says «enviado»/«sent»/«enviado»: opening WhatsApp is «Abierto en WhatsApp»", () => {
    for (const locale of ["es-BO", "en-US", "pt-BR"] as const) {
      const all = leaves((resources[locale] as unknown as Record<string, unknown>)["hostMessages"]).join("\n").toLowerCase();
      expect(all).not.toMatch(/\benviad[oa]s?\b|\bsent\b/u);
    }
    // The line the list and the detail show (`WhatsappStatusLine`; `lastCase` is required by guest-rsvp 1.16.0, so it always has a case).
    expect(es("hostMessages.status.openedCase", { case: es("hostMessages.cases.HOST_INVITATION"), date: "x" })).toBe("Invitación: abierto en WhatsApp el x");
  });
});

describe("W6-1 / W6-6 · guest detail: invite and remind on WhatsApp", () => {
  const withPhone = (mock: ContractMock) => mock.addGuest({ name: "Ana Pérez", phone: "+59177377232", id: "00000000-0000-4000-8000-000000000101" });

  it("picks the default template, shows the text guest-rsvp confirms (link masked), opens wa.me with the guest's number and personal link, and marks «Abierto en WhatsApp» after the return", async () => {
    const { mock, client, id } = world(withPhone);
    renderApp(<GuestDetailScreen celebrationId={id} guestId="00000000-0000-4000-8000-000000000101" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-invite"));
    const preview = await screen.findByTestId("guest-whatsapp-picker-preview");
    await waitFor(() => expect(within(preview).getByText(/•••/u)).toBeTruthy());
    expect(preview.textContent).toContain("Ana Pérez");
    // The local preview already shows the link as …/rsvp/••• (the celebration's real values): wait for the server's confirmation itself.
    expect((await screen.findByTestId("guest-whatsapp-picker-confirmed")).textContent).toBe(es("hostMessages.confirm.confirmed"));
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-open"));
    // The tab is reserved in the tap itself, before the links request answers (PF-2: Safari only lets a page open a tab in that instant).
    expect(windowOpen).toHaveBeenCalledTimes(1);
    expect(windowOpen).toHaveBeenCalledWith("", "_blank");
    expect(navigated()).toHaveLength(0);
    await waitFor(() => expect(navigated()).toHaveLength(1));
    const url = String(navigated()[0]);
    expect(url.startsWith("https://wa.me/59177377232?text=")).toBe(true);
    expect(tabs[0]?.opener).toBeNull();
    expect(openURL).not.toHaveBeenCalled();
    expect(whatsappLinkText(url)).toMatch(/https:\/\/done\.example\/c\/ana-y-luis\/rsvp\/w6c\d+/u);
    expect(whatsappLinkText(url)).not.toContain("•••");
    // PF-4: one Idempotency-Key on the links request.
    const linkCalls = requests(mock, "/invitations/whatsapp/links");
    expect(linkCalls).toHaveLength(1);
    expect(linkCalls[0]?.headers["idempotency-key"]).toMatch(/^[!-~]{8,128}$/u);
    expect(linkCalls[0]?.body).toMatchObject({ case: "HOST_INVITATION", audience: "SELECTED", guestIds: ["00000000-0000-4000-8000-000000000101"], templateRef: `done:${libraryDefault("HOST_INVITATION").id}` });
    expect(await screen.findByTestId("guest-whatsapp-picker-fallback-status")).toBeTruthy();
    expect(requests(mock, "/opened")).toHaveLength(0);
    leaveAndReturn();
    await waitFor(() => expect(requests(mock, "/opened")).toHaveLength(1));
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-close"));
    expect(await screen.findByTestId("guest-whatsapp-status")).toBeTruthy();
    expect(screen.getByTestId("guest-whatsapp-status").textContent).toMatch(/^Invitación: abierto en WhatsApp el /u);
    expect(document.body.textContent ?? "").not.toMatch(/enviad[oa]/iu);
  });

  it("an edit for this send keeps {enlace} as a variable, is confirmed by the backend and is never stored; an unknown variable is refused", async () => {
    const { mock, client, id } = world(withPhone);
    renderApp(<GuestDetailScreen celebrationId={id} guestId="00000000-0000-4000-8000-000000000101" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-remind"));
    await screen.findByTestId("guest-whatsapp-picker-confirmed");
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-edit-open"));
    const field = screen.getByTestId("guest-whatsapp-picker-edit") as HTMLTextAreaElement;
    expect(field.value).toContain("{enlace}");
    fireEvent.change(field, { target: { value: "Hola {telefono}" } });
    expect((await screen.findByTestId("guest-whatsapp-picker-edit-error")).textContent).toContain("{telefono}");
    expect(screen.getByTestId("guest-whatsapp-picker-open").getAttribute("aria-disabled")).toBe("true");
    fireEvent.change(field, { target: { value: "Hola {nombre}, confirma: {enlace}" } });
    await waitFor(() => expect(screen.getByTestId("guest-whatsapp-picker-preview").textContent).toBe("Hola Ana Pérez, confirma: https://done.example/c/ana-y-luis/rsvp/•••"), { timeout: 3000 });
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-open"));
    await waitFor(() => expect(navigated()).toHaveLength(1));
    expect(requests(mock, "/invitations/whatsapp/links")[0]?.body).toMatchObject({ case: "HOST_REMINDER", text: "Hola {nombre}, confirma: {enlace}" });
    expect(mock.state.whatsapp.templates.size).toBe(0);
  });

  it("while an edit is being typed and checked, the old confirmed text is not offered: «Comprobando…», «Abrir WhatsApp» off, and no axe violation (the spinner is hidden from screen readers)", async () => {
    const { client, id } = world(withPhone);
    renderApp(<GuestDetailScreen celebrationId={id} guestId="00000000-0000-4000-8000-000000000101" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-invite"));
    await screen.findByTestId("guest-whatsapp-picker-confirmed");
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-edit-open"));
    await screen.findByTestId("guest-whatsapp-picker-confirmed");
    fireEvent.change(screen.getByTestId("guest-whatsapp-picker-edit"), { target: { value: "Hola {nombre}, ¿vienes? {enlace}" } });
    const checking = screen.getByTestId("guest-whatsapp-picker-confirming");
    expect(checking.textContent).toBe(es("hostMessages.confirm.checking"));
    expect(screen.getByTestId("guest-whatsapp-picker-open").getAttribute("aria-disabled")).toBe("true");
    const progress = checking.querySelector('[role="progressbar"]');
    expect(progress?.closest('[aria-hidden="true"]')).not.toBeNull();
    const result = await axe.run(screen.getByTestId("guest-whatsapp-picker"), { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
    await waitFor(() => expect(screen.getByTestId("guest-whatsapp-picker-preview").textContent).toBe("Hola Ana Pérez, ¿vienes? https://done.example/c/ana-y-luis/rsvp/•••"), { timeout: 3000 });
    expect(screen.getByTestId("guest-whatsapp-picker-open").getAttribute("aria-disabled")).not.toBe("true");
  });

  it("negative: no phone says why, offers «Agregar número» and no WhatsApp chat action; not published says so with «Ir a publicar»; a tab the browser blocks shows the fallback with the message and is never «Abierto»", async () => {
    const noPhone = world((mock) => mock.addGuest({ name: "Beto", email: "beto@example.com", id: "00000000-0000-4000-8000-000000000102" }));
    const view = renderApp(<GuestDetailScreen celebrationId={noPhone.id} guestId="00000000-0000-4000-8000-000000000102" onNavigate={navigate} />, noPhone.client);
    expect((await screen.findByTestId("guest-whatsapp-no-phone")).textContent).toBe(es("hostMessages.detail.noPhone", { name: "Beto" }));
    // W6-8 (guest-rsvp 1.17.0): the number can be added from here, so the words ask for it and the action exists; the flow itself is in w6-8-guest-phone.test.tsx.
    expect(screen.getByTestId("whatsapp-add-phone").textContent).toContain(es("hostMessages.phone.add"));
    expect(screen.queryByTestId("whatsapp-invite")).toBeNull();
    expect(screen.queryByTestId("whatsapp-remind")).toBeNull();
    view.unmount();

    const draft = world((mock) => { withPhone(mock); mock.state.whatsapp.published = false; });
    const second = renderApp(<GuestDetailScreen celebrationId={draft.id} guestId="00000000-0000-4000-8000-000000000101" onNavigate={navigate} />, draft.client);
    fireEvent.click(await screen.findByTestId("whatsapp-invite"));
    await screen.findByTestId("guest-whatsapp-picker-confirmed");
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-open"));
    expect(await screen.findByTestId("guest-whatsapp-picker-fallback")).toBeTruthy();
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-close"));
    expect((await screen.findByTestId("guest-whatsapp-problem")).textContent).toBe(es("hostMessages.errors.notPublished"));
    fireEvent.click(screen.getByTestId("guest-whatsapp-publish"));
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining("/publicar"));
    expect(navigated()).toHaveLength(0);
    // The tab reserved in the tap is closed when there is no link to send it to.
    expect(tabs.length).toBeGreaterThan(0);
    expect(tabs.every((tab) => tab.closed)).toBe(true);
    second.unmount();

    // The browser blocks the tab (window.open gives null): «No pudimos abrir WhatsApp» with the message, and no «…/opened» even after a return.
    windowOpen.mockImplementationOnce(() => null);
    const refused = world(withPhone);
    renderApp(<GuestDetailScreen celebrationId={refused.id} guestId="00000000-0000-4000-8000-000000000101" onNavigate={navigate} />, refused.client);
    fireEvent.click(await screen.findByTestId("whatsapp-invite"));
    await screen.findByTestId("guest-whatsapp-picker-confirmed");
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-open"));
    expect((await screen.findByTestId("guest-whatsapp-picker-fallback-status")).textContent).toBe(createTranslator("es-BO")("whatsapp.fallback.failedTitle"));
    expect(screen.getByTestId("guest-whatsapp-picker-fallback-message").textContent).toContain("Ana Pérez");
    expect(screen.getByTestId("guest-whatsapp-picker-fallback-number").textContent).toBe("+591 77377232");
    expect(navigated()).toHaveLength(0);
    leaveAndReturn();
    expect(requests(refused.mock, "/opened")).toHaveLength(0);
    // «Reintentar» is a new tap: a new tab, and the same intent reuses its Idempotency-Key (PF-4), so the server replays the same link.
    const reserved = windowOpen.mock.calls.length;
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-fallback-retry"));
    expect(windowOpen.mock.calls.length).toBe(reserved + 1);
    await waitFor(() => expect(navigated()).toHaveLength(1));
    expect(navigated()[0]).toMatch(/^https:\/\/wa\.me\/59177377232\?text=/u);
    const keys = requests(refused.mock, "/invitations/whatsapp/links").map((request) => request.headers["idempotency-key"]);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
    leaveAndReturn();
    await waitFor(() => expect(requests(refused.mock, "/opened")).toHaveLength(1));
  });
});

describe("W6-2 · the queue of pending guests", () => {
  const seed = (mock: ContractMock) => {
    mock.addGuest({ name: "Ana", phone: "+59170000001", id: "00000000-0000-4000-8000-000000000201" });
    mock.addGuest({ name: "Beto", email: "beto@example.com", id: "00000000-0000-4000-8000-000000000202" });
    mock.addGuest({ name: "Carla", phone: "+59170000003", id: "00000000-0000-4000-8000-000000000203" });
    mock.addGuest({ name: "Dani", phone: "+59170000004", status: "CONFIRMED", id: "00000000-0000-4000-8000-000000000204" });
  };
  const seedThree = (mock: ContractMock) => {
    seed(mock);
    mock.addGuest({ name: "Eli", phone: "+59170000005", id: "00000000-0000-4000-8000-000000000205" });
  };

  it("one links request for PENDING, one chat at a time; after the return the next person's button has the focus and opens their chat in one tap (AN-7) and the send is reported opened; who was left out is said", async () => {
    const { mock, client, id } = world(seed);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    await waitFor(() => expect(navigated()).toHaveLength(1));
    expect(String(navigated()[0])).toMatch(/^https:\/\/wa\.me\/59170000001\?text=/u);
    expect(requests(mock, "/invitations/whatsapp/links")).toHaveLength(1);
    expect(requests(mock, "/invitations/whatsapp/links")[0]?.body).toMatchObject({ audience: "PENDING" });
    expect((await screen.findByTestId("whatsapp-queue-left-out")).textContent).toContain(`Beto: ${es("hostMessages.reasons.NO_PHONE")}`);
    expect(screen.getByTestId("whatsapp-queue-left-out").textContent).not.toContain("Dani");
    leaveAndReturn();
    await waitFor(() => expect(requests(mock, "/opened")).toHaveLength(1));
    const next = await screen.findByTestId("whatsapp-queue-next");
    expect(next.textContent).toBe(es("hostMessages.queue.openFor", { name: "Carla" }));
    await waitFor(() => expect(document.activeElement).toBe(next));
    fireEvent.click(next);
    fireEvent.click(next); // a second tap in the same instant opens nothing else
    await waitFor(() => expect(navigated()).toHaveLength(2));
    expect(String(navigated()[1])).toMatch(/^https:\/\/wa\.me\/59170000003\?text=/u);
    await waitFor(() => expect(screen.getByTestId("whatsapp-queue-next").textContent).toBe(es("hostMessages.queue.summary")));
    const last = screen.getByTestId("whatsapp-queue-next");
    expect(screen.queryByTestId("whatsapp-queue-skip")).toBeNull();
    fireEvent.click(last);
    expect((await screen.findByTestId("whatsapp-queue-done")).textContent).toContain(es("hostMessages.queue.done", { opened: 2, total: 2 }));
    expect(requests(mock, "/opened")).toHaveLength(2);
    expect(requests(mock, "/invitations/whatsapp/links")).toHaveLength(1);
  });

  it("«Saltar» moves on without opening or reporting; the list shows «Abierto en WhatsApp el …» per guest and a row action only with a number", async () => {
    const { mock, client, id } = world(seedThree);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-remind"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    await waitFor(() => expect(navigated()).toHaveLength(1));
    leaveAndReturn();
    await waitFor(() => expect(requests(mock, "/opened")).toHaveLength(1));
    const skip = await screen.findByTestId("whatsapp-queue-skip");
    expect(skip.textContent).toBe(es("hostMessages.queue.skipTo", { name: "Carla" }));
    fireEvent.click(skip);
    expect((await screen.findByTestId("whatsapp-queue-current")).textContent).toBe(es("hostMessages.queue.current", { name: "Eli" }));
    expect(navigated()).toHaveLength(1);
    expect(requests(mock, "/opened")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("whatsapp-queue-close"));
    expect(await screen.findByTestId("whatsapp-status-00000000-0000-4000-8000-000000000201")).toBeTruthy();
    expect(screen.getByTestId("whatsapp-status-00000000-0000-4000-8000-000000000201").textContent).toMatch(/^Recordatorio: abierto en WhatsApp el /u);
    expect(screen.queryByTestId("whatsapp-status-00000000-0000-4000-8000-000000000203")).toBeNull();
    expect(screen.getByTestId("whatsapp-row-00000000-0000-4000-8000-000000000203")).toBeTruthy();
    expect(screen.queryByTestId("whatsapp-row-00000000-0000-4000-8000-000000000202")).toBeNull();
  });

  it("«Saltar» is offered on the last guest too, and leads to the summary", async () => {
    const { mock, client, id } = world(seed);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    await screen.findByTestId("whatsapp-queue-opened");
    fireEvent.click(screen.getByTestId("whatsapp-queue-skip"));
    expect((await screen.findByTestId("whatsapp-queue-done")).textContent).toContain(es("hostMessages.queue.done", { opened: 1, total: 2 }));
    expect(navigated()).toHaveLength(1);
    expect(requests(mock, "/opened")).toHaveLength(1);
  });

  it("AN-7 · each person takes one tap: with three pending, three taps open three chats and each is reported once", async () => {
    const { mock, client, id } = world(seedThree);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    for (const [taps, name] of [[1, "Carla"], [2, "Eli"]] as const) {
      await waitFor(() => expect(navigated()).toHaveLength(taps));
      leaveAndReturn();
      await waitFor(() => expect(screen.getByTestId("whatsapp-queue-next").textContent).toBe(es("hostMessages.queue.openFor", { name })));
      fireEvent.click(screen.getByTestId("whatsapp-queue-next"));
    }
    await waitFor(() => expect(navigated()).toHaveLength(3));
    leaveAndReturn();
    await waitFor(() => expect(requests(mock, "/opened")).toHaveLength(3));
    expect(new Set(requests(mock, "/opened").map((call) => call.path)).size).toBe(3);
  });

  it("PF-2 · the next chat blocked by the browser stays on that person with the text to copy, and is never reported", async () => {
    const { mock, client, id } = world(seed);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    await screen.findByTestId("whatsapp-queue-opened");
    windowOpen.mockImplementationOnce(() => null);
    fireEvent.click(screen.getByTestId("whatsapp-queue-next"));
    expect(await screen.findByTestId("whatsapp-queue-fallback")).toBeTruthy();
    expect(screen.getByTestId("whatsapp-queue-current").textContent).toBe(es("hostMessages.queue.current", { name: "Carla" }));
    await waitFor(() => expect(requests(mock, "/opened")).toHaveLength(1)); // Ana's, never Carla's
    fireEvent.click(screen.getByTestId("whatsapp-queue-open"));
    await waitFor(() => expect(navigated()).toHaveLength(2));
  });

  it("«Terminar» right after a chat opened (a desktop tab that never hid) reports it opened, once", async () => {
    const { mock, client, id } = world(seed);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    await screen.findByTestId("whatsapp-queue-opened");
    expect(requests(mock, "/opened")).toHaveLength(0);
    fireEvent.click(screen.getByTestId("whatsapp-queue-close"));
    await waitFor(() => expect(requests(mock, "/opened")).toHaveLength(1));
    leaveAndReturn();
    expect(requests(mock, "/opened")).toHaveLength(1);
  });

  it("PF-2 · a tab the browser blocks starts the queue as «No pudimos abrir WhatsApp» with the text, and is never reported opened", async () => {
    windowOpen.mockImplementationOnce(() => null);
    const { mock, client, id } = world(seed);
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    expect(await screen.findByTestId("whatsapp-queue-fallback")).toBeTruthy();
    expect(screen.queryByTestId("whatsapp-queue-opened")).toBeNull();
    leaveAndReturn();
    fireEvent.click(screen.getByTestId("whatsapp-queue-close"));
    await waitFor(() => expect(requests(mock, "/invitations/whatsapp/links")).toHaveLength(1));
    expect(requests(mock, "/opened")).toHaveLength(0);
    expect(navigated()).toHaveLength(0);
  });

  it("negative: 429 when every pending guest is over the limit says so; nobody pending hides the queue actions", async () => {
    const limited = world((mock) => { mock.addGuest({ name: "Ana", phone: "+59170000001" }); mock.addGuest({ name: "Carla", phone: "+59170000003" }); for (const guest of mock.listGuests()) mock.state.whatsapp.limited.add(guest.id); });
    const view = renderApp(<GuestListScreen celebrationId={limited.id} onNavigate={navigate} />, limited.client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    expect((await screen.findByTestId("whatsapp-queue-problem")).textContent).toBe(es("hostMessages.errors.limit"));
    expect(navigated()).toHaveLength(0);
    view.unmount();
    const answered = world((mock) => mock.addGuest({ name: "Eva", phone: "+59170000009", status: "CONFIRMED" }));
    renderApp(<GuestListScreen celebrationId={answered.id} onNavigate={navigate} />, answered.client);
    await screen.findByTestId("guest-totals");
    expect(screen.queryByTestId("whatsapp-queue-invite")).toBeNull();
    expect(screen.queryByTestId("whatsapp-queue-remind")).toBeNull();
  });
});

describe("W6-3 · «Mis mensajes»", () => {
  it("lists DOne's templates of the case with the default; creates an own one (three languages, variables, notice, preview) and makes it the default", async () => {
    const { mock, client, id } = world();
    renderApp(<HostMessagesScreen celebrationId={id} onNavigate={navigate} />, client);
    const defaultId = libraryDefault("HOST_INVITATION").id;
    expect((await screen.findByTestId(`done-${defaultId}`)).textContent).toContain(es("hostMessages.messages.defaultBadge"));
    fireEvent.click(screen.getByTestId("message-create"));
    expect(screen.getByTestId("message-name-notice").textContent).toBe("{nombre} es el nombre que cargaste del invitado.");
    fireEvent.click(screen.getByTestId("message-save"));
    expect(await screen.findByText(es("hostMessages.messages.nameRequired"))).toBeTruthy();
    expect(requests(mock, "/me/message-templates").filter((request) => request.method === "POST")).toHaveLength(0);
    fireEvent.change(screen.getByLabelText(es("hostMessages.messages.name")), { target: { value: "Mi invitación" } });
    fireEvent.change(screen.getByLabelText(es("hostMessages.messages.textFor", { language: "español" })), { target: { value: "Hola {nombre}, llámame al +59170000000" } });
    fireEvent.click(screen.getByTestId("message-insert-enlace"));
    expect(screen.getByTestId("message-preview").textContent).toContain("Hola Ana, llámame al +59170000000");
    fireEvent.click(screen.getByTestId("message-save"));
    expect(await screen.findByTestId("messages-note")).toBeTruthy();
    const [own] = [...mock.state.whatsapp.templates.values()];
    expect(own).toMatchObject({ case: "HOST_INVITATION", name: "Mi invitación", texts: { "es-BO": "Hola {nombre}, llámame al +59170000000 {enlace}" } });
    fireEvent.click(await screen.findByTestId(`own-${own?.id}-default`));
    await waitFor(() => expect(mock.state.whatsapp.defaults["HOST_INVITATION"]).toBe(`own:${own?.id}`));
    expect(hostChoices({ items: [{ ...own!, templateRef: `own:${own!.id}`, case: "HOST_INVITATION" } as never], defaults: { HOST_INVITATION: `own:${own!.id}` }, library: [] }, "HOST_INVITATION", "es-BO").defaultRef).toBe(`own:${own?.id}`);
  });

  it("negative: an unknown variable is refused before sending; a stale edit (412) says so, loads the version saved now, and the next save sends it and passes", async () => {
    expect(draftProblems("HOST_THANKS", { id: null, version: 0, name: "x", texts: { "es-BO": "Gracias {enlace}", "en-US": "", "pt-BR": "" } }).byLocale["es-BO"]).toMatchObject({ kind: "unknownVariable", variable: "{enlace}" });
    const { mock, client, id } = world((m) => { m.state.whatsapp.templates.set("00000000-0000-4000-8000-000000003001", { id: "00000000-0000-4000-8000-000000003001", case: "HOST_INVITATION", name: "Vieja", texts: { "es-BO": "Hola {nombre}" }, version: 1, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() }); });
    renderApp(<HostMessagesScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("own-00000000-0000-4000-8000-000000003001-edit"));
    mock.state.whatsapp.templates.get("00000000-0000-4000-8000-000000003001")!.version = 2;
    fireEvent.change(screen.getByLabelText(es("hostMessages.messages.name")), { target: { value: "Nueva" } });
    fireEvent.click(screen.getByTestId("message-save"));
    expect((await screen.findByTestId("message-save-error")).textContent).toBe(es("hostMessages.messages.stale"));
    expect(requests(mock, "/me/message-templates/00000000-0000-4000-8000-000000003001")[0]?.headers["if-match"]).toBe("\"1\"");
    // «Lo cargamos de nuevo»: the editor now holds what is saved (the other change's name), not the stale edit.
    await waitFor(() => expect((screen.getByLabelText(es("hostMessages.messages.name")) as HTMLInputElement).value).toBe("Vieja"));
    fireEvent.change(screen.getByLabelText(es("hostMessages.messages.name")), { target: { value: "Nueva" } });
    fireEvent.click(screen.getByTestId("message-save"));
    expect(await screen.findByTestId("messages-note")).toBeTruthy();
    const puts = requests(mock, "/me/message-templates/00000000-0000-4000-8000-000000003001").filter((request) => request.method === "PUT");
    expect(puts.map((request) => request.headers["if-match"])).toEqual(["\"1\"", "\"2\""]);
    expect(mock.state.whatsapp.templates.get("00000000-0000-4000-8000-000000003001")).toMatchObject({ name: "Nueva", version: 3 });
  });
});
