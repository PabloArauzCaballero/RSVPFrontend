import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Linking } from "react-native";
import { ContentEditorScreen } from "../src/host/content-editor";
import { contentPatch, scheduleContent, scheduleDraft, slugify, toWallClock } from "../src/host/content-draft";
import { CelebrationsScreen } from "../src/host/celebrations";
import { GalleryEditorScreen } from "../src/host/gallery-editor";
import { ModesScreen } from "../src/host/modes-screen";
import { defaultCurrency, OnboardingScreen, suggestedTitle, zoneLabel } from "../src/host/onboarding";
import { PublishScreen, taskFor } from "../src/host/publish-checklist";
import { deadlinePassed, nowInZone, SettingsScreen } from "../src/host/settings-screen";
import { TemplatesScreen } from "../src/host/templates-screen";
import { TranslationEditorScreen } from "../src/host/translation-editor";
import { DevicePreviewScreen } from "../src/host/device-preview";
import { createTranslator } from "@rsvp/i18n";
import { toApiError } from "@rsvp/api-client";
import { baseHandlers, choose, BAUTIZO, CELEBRATION, fakeClient, GUEST, HOST, HttpFailure, QUINCE, renderApp, TEMPLATES, WEDDING, pickOnboardingDate, pickTime, timeField } from "./support";
import { previewSeenBy } from "./preview-frame";

const navigate = vi.fn();
const field = (label: string): HTMLInputElement => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string): void => { fireEvent.change(field(label), { target: { value } }); };
/** When and where of the second step: mandatory, so every test that moves on fills them. */
const fillWhenWhere = (): void => { pickOnboardingDate("2027-01-10"); pickTime("Hora", "20:00"); type("Ubicación", "Salón Las Palmas"); };

describe("editing helpers", () => {
  it("wall clocks, patches and slugs", () => {
    expect(toWallClock({ date: "2026-12-19", time: "19:00" })).toEqual({ ok: true, value: "2026-12-19T19:00" });
    expect(toWallClock({ date: "", time: "" })).toEqual({ ok: true, value: null });
    expect(toWallClock({ date: "19/12/2026", time: "7pm" })).toEqual({ ok: false });
    expect(contentPatch({ title: "A", story: "x" }, { title: "B", story: "" })).toEqual({ title: "B", story: null });
    // The API returns object keys sorted; the same rows typed in another order are not a change.
    expect(contentPatch({ faq: [{ answer: "Sí", question: "¿Niños?" }] }, { faq: [{ question: "¿Niños?", answer: "Sí" }] })).toEqual({});
    expect(slugify("Ana & Luis Quinceañera 2026")).toBe("ana-luis-quinceanera-2026");
  });

  const activity = { id: "s", title: "Fiesta", description: "", venueKey: "", date: "2026-12-19", time: "20:00" };
  const now = Date.parse("2026-12-20T00:00:00Z");

  it.each([
    { date: "2026-12-18", time: "20:00" },
    { date: "2026-12-19", time: "19:59" },
    { date: "2026-12-19", time: "20:00" }
  ])("rejects a new $date $time at or before now in the celebration time zone", (clock) => {
    expect(scheduleContent([{ ...activity, ...clock }], CELEBRATION, now)).toEqual({ ok: false, id: "s", reason: "past" });
  });

  it("sends a future start as wall time and rejects an incomplete start", () => {
    expect(scheduleContent([{ ...activity, time: "20:01" }], CELEBRATION, now)).toEqual({ ok: true, value: [{ id: "s", title: "Fiesta", startsAt: "2026-12-19T20:01" }] });
    expect(scheduleContent([{ ...activity, time: "" }], CELEBRATION, now)).toEqual({ ok: false, id: "s", reason: "format" });
  });

  it("gives an activity with no date the event day and checks it against the event days in the celebration zone", () => {
    const bare = { ...activity, date: "" };
    const days = { start: "2026-12-19" };
    expect(scheduleContent([{ ...bare, time: "20:01" }], CELEBRATION, now, days)).toEqual({ ok: true, value: [{ id: "s", title: "Fiesta", startsAt: "2026-12-19T20:01" }] });
    // Before midnight in La Paz is already the next day in UTC: the day is read in the celebration zone, never shifted.
    expect(scheduleContent([{ ...bare, time: "23:59" }], CELEBRATION, now, days)).toEqual({ ok: true, value: [{ id: "s", title: "Fiesta", startsAt: "2026-12-19T23:59" }] });
    expect(scheduleContent([{ ...activity, date: "2026-12-20", time: "01:00" }], CELEBRATION, now, days)).toEqual({ ok: false, id: "s", reason: "range" });
    expect(scheduleContent([{ ...activity, date: "2026-12-20", time: "01:00" }], CELEBRATION, now, { start: "2026-12-19", end: "2026-12-20" })).toEqual({ ok: true, value: [{ id: "s", title: "Fiesta", startsAt: "2026-12-20T01:00" }] });
  });

  it("keeps seconds and original legacy IDs when renaming, reordering and omitting blank rows", () => {
    const first = { id: "s1", title: "Ceremonia", startsAt: "2026-12-19T22:00:15.123Z" };
    const legacy = { title: "Recepción", startsAt: "2026-12-19T23:00:42.456Z", venueKey: "reception" };
    const saved = { ...CELEBRATION, content: { schedule: [first, null, legacy] }, localTimes: {
      "schedule.0.startsAt": { date: "2026-12-19", time: "18:00" },
      "schedule.2.startsAt": { date: "2026-12-19", time: "19:00" }
    } };
    const [ceremony, reception] = scheduleDraft(saved) as [typeof activity, typeof activity];
    expect(reception).toMatchObject({ id: "item-2", time: "19:00" });
    expect(scheduleContent([reception, { ...activity, title: "", time: "" }, { ...ceremony, title: "Ceremonia civil" }], saved, now)).toEqual({
      ok: true, value: [{ ...legacy, id: "item-2" }, { ...first, title: "Ceremonia civil" }]
    });
    expect(scheduleContent([{ ...reception, time: "19:01" }], saved, now)).toEqual({ ok: false, id: "item-2", reason: "past" });
  });
});

describe("C2–C5 · picker and onboarding", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("lists celebrations and opens the Inicio of the one chosen", async () => {
    const { client } = fakeClient({ "GET /celebrations": () => ({ items: [CELEBRATION] }) });
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByLabelText("Abrir Ana y Luis"));
    expect(navigate).toHaveBeenCalledWith("/inicio?c=c-1");
  });

  it("REQ-F11-04 · three short steps: host fields come from the event type, the title and link are suggested from them, and nothing is sent until the last step", async () => {
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING, QUINCE] }), "POST /celebrations": () => ({ ...CELEBRATION, id: "c-new" }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    expect((await screen.findByTestId("onboarding-next")).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(screen.getByLabelText("Novia")).toBeTruthy();
    expect(screen.getByLabelText("Novio")).toBeTruthy();
    fireEvent.click(screen.getByText("Atrás"));
    fireEvent.click(screen.getByRole("radio", { name: "Quinceaños" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(screen.queryByLabelText("Novia")).toBeNull();
    type("Quinceañera", "María");
    expect(screen.getByTestId("onboarding-date").getAttribute("aria-haspopup")).toBe("dialog");
    expect(timeField("Hora").getAttribute("aria-haspopup")).toBe("dialog");
    pickOnboardingDate("2027-01-10");
    pickTime("Hora", "20:00");
    type("Ubicación", "Salón Las Palmas");
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(field("Nombre de la celebración").value).toBe("María");
    expect(field("Enlace de tu invitación").value).toBe("maria");
    type("Nombre de la celebración", "XV de María");
    expect(field("Enlace de tu invitación").value).toBe("xv-de-maria");
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    // zone, language and currency are under «Más opciones», as a selector, with the device's values already chosen
    fireEvent.click(screen.getByTestId("onboarding-more"));
    choose("onboarding-time-zone", "America/La_Paz");
    fireEvent.click(screen.getByTestId("onboarding-create"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/onboarding/listo?c=c-new"));
    const created = calls.find((call) => call.method === "POST");
    expect(created?.body).toMatchObject({ slug: "xv-de-maria", eventTypeCode: "QUINCEANERA", timeZone: "America/La_Paz", currency: "BOB", content: { title: "XV de María", eventDate: "2027-01-10T20:00", venueName: "Salón Las Palmas", hosts: { CELEBRANT: "María" } } });
  });

  it("asks for everything the event type needs to publish: its own fields and the venue travel with the creation", async () => {
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING, BAUTIZO] }), "POST /celebrations": () => ({ ...CELEBRATION, id: "c-new" }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(screen.queryByTestId("onboarding-childName")).toBeNull();
    type("Ubicación", "Iglesia San Roque");
    fireEvent.click(screen.getByText("Atrás"));
    fireEvent.click(screen.getByRole("radio", { name: "Bautizo" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    // the venue survives the change of type; the type's own field appears with its label
    expect(field("Ubicación").value).toBe("Iglesia San Roque");
    type("Madre o padre", "Lucía");
    type("El nombre de quien se bautiza", "Mateo");
    pickOnboardingDate("2027-01-10");
    pickTime("Hora", "09:30");
    fireEvent.click(screen.getByTestId("onboarding-next"));
    fireEvent.click(screen.getByTestId("onboarding-create"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/onboarding/listo?c=c-new"));
    const body = calls.find((call) => call.method === "POST")?.body as { content: Record<string, unknown> };
    expect(body.content).toEqual({ title: "Lucía", eventDate: "2027-01-10T09:30", venueName: "Iglesia San Roque", childName: "Mateo", hosts: { PARENT: "Lucía" } });
  });

  it("the way back sits beside the progress bar, never inside it (a control inside a progressbar is unreachable for assistive technology)", async () => {
    const { client } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    const bar = screen.getByRole("progressbar", { name: "Tus pasos" });
    expect(bar.getAttribute("aria-valuenow")).toBe("2");
    expect(bar.querySelector("[role='button'], button")).toBeNull();
    expect(screen.getByTestId("onboarding-back")).toBeTruthy();
  });

  it("a venue longer than the limit stops the step with the reason next to the field", async () => {
    const { client } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    type("Ubicación", "x".repeat(121));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(screen.getByText(/120/)).toBeTruthy();
    expect(screen.queryByLabelText("Nombre de la celebración")).toBeNull();
  });

  it("the invitation draws itself while the host types: the preview shows the title and names as they are written", async () => {
    const { client } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    type("Novia", "Ana");
    type("Novio", "Luis");
    expect(previewSeenBy("preview-frame-mobile")).toContain("Ana");
    fillWhenWhere();
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(field("Nombre de la celebración").value).toBe("Ana y Luis");
    type("Nombre de la celebración", "Boda de Ana y Luis");
    await waitFor(() => expect(previewSeenBy("preview-frame-mobile")).toContain("Boda de Ana y Luis"));
  });

  it("every field of the second step is mandatory: an empty one stops the step, says so next to the field and nothing is sent", async () => {
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(screen.getByText("Completa los datos marcados para continuar.")).toBeTruthy();
    // Novia, Novio and Ubicación say it next to themselves; the date and the time with their own words
    expect(screen.getAllByText("Completa este campo.")).toHaveLength(3);
    expect(screen.getByText("Elige la fecha.")).toBeTruthy();
    expect(screen.getByText("Elige la hora.")).toBeTruthy();
    expect(screen.queryByLabelText("Nombre de la celebración")).toBeNull();
    type("Novia", "Ana"); type("Novio", "Luis"); fillWhenWhere();
    expect(screen.queryByText("Completa este campo.")).toBeNull();
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(field("Nombre de la celebración").value).toBe("Ana y Luis");
    // the link is mandatory too
    type("Enlace de tu invitación", "");
    fireEvent.click(screen.getByTestId("onboarding-create"));
    expect(screen.getByText("Escribe el enlace de tu invitación.")).toBeTruthy();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("the venue is a real place: searching marks its point, which travels with the creation as locations.main plus an OpenStreetMap mirror; there is no link field", async () => {
    const place = { id: "way/9", name: "Salón Las Palmas", label: "Salón Las Palmas, Santa Cruz, Bolivia", lat: -17.7833, lng: -63.1821, osmType: "way", osmId: 9 };
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }), "GET /providers/geo/search": () => ({ items: [place], attribution: "© OpenStreetMap contributors" }), "POST /celebrations": () => ({ ...CELEBRATION, id: "c-new" }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    type("Novia", "Ana"); type("Novio", "Luis"); fillWhenWhere();
    expect(screen.getByTestId("onboarding-venue-map")).toBeTruthy();
    expect(screen.queryByLabelText("Enlace del mapa")).toBeNull();
    expect(screen.getByText(/Sin punto: tus invitados/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("onboarding-venue-search"));
    fireEvent.click(await screen.findByRole("button", { name: "Salón Las Palmas, Santa Cruz, Bolivia" }));
    expect(screen.getByText(/Punto marcado cerca de/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("onboarding-next"));
    fireEvent.click(screen.getByTestId("onboarding-create"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/onboarding/listo?c=c-new"));
    const content = (calls.find((call) => call.method === "POST")?.body as { content: Record<string, unknown> }).content;
    expect(content).toMatchObject({ venueName: "Salón Las Palmas", venueMapUrl: "https://www.openstreetmap.org/?mlat=-17.783300&mlon=-63.182100", locations: { main: { lat: -17.7833, lng: -63.1821, source: "search", forName: "Salón Las Palmas", osm: { type: "way", id: 9 } } } });
    expect(JSON.stringify(content)).not.toContain("google");
  });

  it("without a point the invitation is created with the venue as text only", async () => {
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }), "POST /celebrations": () => ({ ...CELEBRATION, id: "c-new" }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    type("Novia", "Ana"); type("Novio", "Luis"); fillWhenWhere();
    fireEvent.click(screen.getByTestId("onboarding-next"));
    fireEvent.click(screen.getByTestId("onboarding-create"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/onboarding/listo?c=c-new"));
    const content = (calls.find((call) => call.method === "POST")?.body as { content: Record<string, unknown> }).content;
    expect(content["venueName"]).toBe("Salón Las Palmas");
    expect(content).not.toHaveProperty("locations");
    expect(content).not.toHaveProperty("venueMapUrl");
  });

  it("half a date (a time without its day, or a day without its time) stops the step with a clear message and keeps what was typed", async () => {
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    type("Novia", "Ana");
    pickTime("Hora", "20:00");
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(screen.getByText("Elige la fecha.")).toBeTruthy();
    expect(field("Novia").value).toBe("Ana");
    expect(screen.queryByLabelText("Nombre de la celebración")).toBeNull();
    pickOnboardingDate("2026-12-19");
    pickTime("Hora", "");
    fireEvent.click(screen.getByTestId("onboarding-next"));
    expect(screen.getByText("Elige la hora.")).toBeTruthy();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("a name that is too long or a link that is too short blocks creating, with the reason next to the field", async () => {
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) });
    renderApp(<OnboardingScreen step={1} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    type("Novia", "Ana"); type("Novio", "Luis"); fillWhenWhere();
    fireEvent.click(screen.getByTestId("onboarding-next"));
    type("Nombre de la celebración", "x".repeat(121));
    expect(screen.getByText("Quita 1 carácter: el máximo es 120.")).toBeTruthy();
    type("Enlace de tu invitación", "ab");
    expect(screen.getByText(/entre 3 y 80 caracteres/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("onboarding-create"));
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("once created, the host lands on a celebration of the milestone with the next step and the invitation as it looks", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1": () => CELEBRATION });
    renderApp(<OnboardingScreen step={1} celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText("Tu invitación está lista")).toBeTruthy();
    expect(previewSeenBy("preview-frame-mobile")).toContain("Ana y Luis");
    // The milestone is a quiet status region with the drawn check: the decorative backdrop of the old identity is gone.
    expect(screen.getByText("Tu invitación está lista").closest('[role="status"]')).not.toBeNull();
    expect(document.querySelector('[data-illustration^="moment-"]')).toBeNull();
    fireEvent.click(screen.getByTestId("onboarding-finish"));
    expect(navigate).toHaveBeenCalledWith("/editor/general?c=c-1");
    // Varias celebraciones: desde aquí se puede crear otra, sin pasar por Ajustes.
    fireEvent.click(screen.getByTestId("onboarding-another"));
    expect(navigate).toHaveBeenCalledWith("/onboarding/1");
  });

  it("a gallery that fails with a server error shows the cracked-server drawing and a retry", async () => {
    const server = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/assets": () => new HttpFailure(502, {}) });
    renderApp(<GalleryEditorScreen celebrationId="c-1" onNavigate={navigate} />, server.client);
    expect(await screen.findByTestId("retry-gallery")).toBeTruthy();
    expect(document.querySelector('[data-illustration="serverError"]')).not.toBeNull();
    expect(document.querySelector('[data-illustration="offline"]')).toBeNull();
  });
});

describe("guided sign-up defaults", () => {
  it("proposes a title from the hosts, a currency from the time zone and the city of a zone", () => {
    const join = (first: string, second: string): string => `${first} y ${second}`;
    expect(suggestedTitle(WEDDING, { BRIDE: "Ana", GROOM: "Luis" }, join)).toBe("Ana y Luis");
    expect(suggestedTitle(WEDDING, { GROOM: " Luis " }, join)).toBe("Luis");
    expect(suggestedTitle(WEDDING, {}, join)).toBe("");
    expect(suggestedTitle(undefined, { BRIDE: "Ana" }, join)).toBe("");
    expect(defaultCurrency("America/Lima")).toBe("PEN");
    expect(defaultCurrency("Asia/Tokyo")).toBe("BOB");
    expect(zoneLabel("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
  });
});

describe("C7–C11 · content editor", () => {
  it.each([
    { remove: false, locale: "es-BO", activityLabel: "Actividad", move: "Subir", expected: "Esa hora ya pasó. Elige una futura." },
    { remove: true, locale: "en-US", activityLabel: "Activity", move: "Remove", expected: "That time has passed. Pick a later one." }
  ] as const)("places a 422 from the submitted schedule after an in-flight reorder or removal ($locale)", async ({ remove, locale, activityLabel, move, expected }) => {
    let rejectSave!: (error: Error) => void;
    const pending = new Promise<never>((_resolve, reject) => { rejectSave = reject; });
    const stored = { ...CELEBRATION, content: { ...CELEBRATION.content, schedule: [
      { id: "s1", title: "Ceremonia", startsAt: "2026-12-19T23:00:25.500Z" },
      { id: "blank", title: "" },
      { title: "Recepción", startsAt: "2026-12-19T23:30:14.250Z" }
    ] } };
    const { client, calls } = fakeClient({ ...baseHandlers(stored), "PATCH /celebrations/c-1": () => pending });
    renderApp(<ContentEditorScreen section="itinerario" celebrationId="c-1" onNavigate={navigate} />, client, HOST, locale);
    const title = within(await screen.findByLabelText(`${activityLabel} 3`)).getByLabelText(activityLabel);
    fireEvent.change(title, { target: { value: "Recepción principal" } });
    fireEvent.click(screen.getByTestId("save-content"));
    await waitFor(() => expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({ content: { schedule: [
      { id: "s1", title: "Ceremonia", startsAt: "2026-12-19T23:00:25.500Z" },
      { id: "item-2", title: "Recepción principal", startsAt: "2026-12-19T23:30:14.250Z" }
    ] } }));
    fireEvent.click(within(screen.getByLabelText(`${activityLabel} 3`)).getByRole("button", { name: new RegExp(`${activityLabel} 3`) }));
    fireEvent.click(await screen.findByText(move));
    await act(async () => rejectSave(toApiError(422, "schedule", { title: "The activity start date and time must be in the future", status: 422, code: "SCHEDULE_START_NOT_IN_FUTURE", field: "content.schedule.1.startsAt" })));
    expect(await screen.findByText(expected)).toBeTruthy();
    expect(screen.queryByText(/The activity start date and time must be in the future/)).toBeNull();
    if (remove) {
      expect(screen.getByRole("alert").textContent).toBe(expected);
      expect(screen.queryByDisplayValue("Recepción principal")).toBeNull();
    } else {
      const row = within(screen.getByLabelText("Actividad 2"));
      expect(row.getByText(expected)).toBeTruthy();
      expect(row.getByDisplayValue("Recepción principal")).toBeTruthy();
      expect(within(screen.getByLabelText("Actividad 1")).queryByText(expected)).toBeNull();
    }
  });

  it.each([
    { section: "general", key: "main", testID: "field-venue-reference" },
    { section: "lugares", key: "sala", testID: "field-venue-sala-reference" }
  ] as const)("preserves a typed reference in $section and trims only the saved value", async ({ section, key, testID }) => {
    const point = { lat: -16.5, lng: -68.1, source: "pin" };
    const stored = { ...CELEBRATION, content: { ...CELEBRATION.content, venues: [{ key: "sala", name: "Sala", address: "Calle B" }], locations: { [key]: point } } };
    const { client, calls } = fakeClient({ ...baseHandlers(stored), "PATCH /celebrations/c-1": () => ({ ...stored, version: 4 }) });
    renderApp(<ContentEditorScreen section={section} celebrationId="c-1" onNavigate={navigate} />, client);
    const reference = await screen.findByTestId(testID) as HTMLInputElement;
    expect(reference.maxLength).toBe(200);
    const phrase = "  Portón verde ";
    for (const char of phrase) fireEvent.change(reference, { target: { value: reference.value + char } });
    expect(reference.value).toBe(phrase);
    fireEvent.click(screen.getByTestId("save-content"));
    await waitFor(() => expect(calls.find((call) => call.method === "PATCH")?.body).toMatchObject({ content: { locations: { [key]: { ...point, reference: "Portón verde" } } } }));
    expect(calls.find((call) => call.method === "PATCH")?.body).not.toHaveProperty("content.schedule");
  });

  it("saves only what changed, with the edited version as If-Match, the time as the event's wall clock", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "PATCH /celebrations/c-1": () => ({ ...CELEBRATION, version: 4 }) });
    renderApp(<ContentEditorScreen section="general" celebrationId="c-1" onNavigate={navigate} />, client);
    type(await screen.findByLabelText("Nombre de la celebración").then((node) => node.getAttribute("aria-label") ?? ""), "Ana & Luis");
    pickTime("Hora", "20:30");
    fireEvent.click(screen.getByTestId("save-content"));
    await waitFor(() => expect(calls.some((call) => call.method === "PATCH")).toBe(true));
    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch?.headers.get("if-match")).toBe('"3"');
    expect(patch?.body).toEqual({ content: { title: "Ana & Luis", eventDate: "2026-12-19T20:30" } });
  });

  it("REQ-F11-06 · a concurrent edit answers 409: the screen explains it and the typed text stays", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "PATCH /celebrations/c-1": () => new HttpFailure(409, { code: "VERSION_CONFLICT" }) });
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, client);
    type((await screen.findByLabelText("Su historia")).getAttribute("aria-label") ?? "", "Nos conocimos en La Paz");
    fireEvent.click(screen.getByTestId("save-content"));
    expect(await screen.findByText(/Alguien guardó cambios mientras editabas/)).toBeTruthy();
    expect(field("Su historia").value).toBe("Nos conocimos en La Paz");
    expect(screen.getByText("Ver la versión nueva")).toBeTruthy();
  });

  it("hosts by role and extra required fields come from the type", async () => {
    const baptism = { ...CELEBRATION, eventTypeCode: "BAUTIZO", content: { title: "Bautizo" } };
    const { client } = fakeClient({ [`GET /celebrations/c-1`]: () => baptism, "GET /celebrations/event-types": () => ({ items: [BAUTIZO] }) });
    renderApp(<ContentEditorScreen section="general" celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByLabelText("El nombre de quien se bautiza")).toBeTruthy();
  });

  it("with exactly one celebration the list still shows it as a table row: nothing jumps away from it", async () => {
    const only = fakeClient({ ...baseHandlers(CELEBRATION), "GET /celebrations": () => ({ items: [CELEBRATION] }) });
    const go = vi.fn();
    renderApp(<CelebrationsScreen onNavigate={go} />, only.client);
    expect(await screen.findByTestId("celebration-c-1")).toBeTruthy();
    expect(screen.getAllByText("Mis celebraciones").length).toBeGreaterThan(0);
    expect(go).not.toHaveBeenCalled();
  });
  it("with exactly one celebration and none chosen, goes straight to it instead of asking to choose", async () => {
    const only = fakeClient({ ...baseHandlers(CELEBRATION), "GET /celebrations": () => ({ items: [CELEBRATION] }) });
    const go = vi.fn();
    renderApp(<ContentEditorScreen section="general" onNavigate={go} />, only.client);
    await waitFor(() => expect(go).toHaveBeenCalledWith(`/editor/general?c=${CELEBRATION.id}`));
    expect(screen.queryByText("Elige una celebración")).toBeNull();
  });
  it("states: loading, not found, read-only, no celebration chosen, and roles", async () => {
    const missing = fakeClient({ "GET /celebrations/event-types": () => ({ items: [] }) });
    renderApp(<ContentEditorScreen section="general" celebrationId="nope" onNavigate={navigate} />, missing.client);
    // The skeleton waits out MOTION.loadingDelayMs: this fast answer never flashes it (test/shell-persistence.test.tsx covers the slow one).
    expect(screen.queryAllByRole("status")).toHaveLength(0);
    expect(await screen.findByText(/No encontramos esta celebración/)).toBeTruthy();
    const readOnly = fakeClient(baseHandlers({ ...CELEBRATION, access: "READ" }));
    renderApp(<ContentEditorScreen section="general" celebrationId="c-1" onNavigate={navigate} />, readOnly.client);
    expect(await screen.findByText(/solo los anfitriones o el planner/)).toBeTruthy();
    const several = fakeClient({ ...baseHandlers(CELEBRATION), "GET /celebrations": () => ({ items: [CELEBRATION, { ...CELEBRATION, id: "c-2" }] }) });
    renderApp(<ContentEditorScreen section="general" onNavigate={navigate} />, several.client);
    expect(await screen.findByText("Elige una celebración")).toBeTruthy();
    renderApp(<ModesScreen celebrationId="c-1" onNavigate={navigate} />, readOnly.client, GUEST);
    expect(screen.getAllByText("Esta sección es solo para anfitriones y planners.").length).toBeGreaterThan(0);
  });
});

describe("C12 · gallery", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  it("an invalid file is refused with a clear message, before any upload", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/assets": () => ({ items: [] }) });
    const pick = vi.fn(async () => [{ file: new Blob(["%PDF"]), name: "contrato.pdf", type: "application/pdf", size: 4 }, { file: new Blob(["x"]), name: "enorme.png", type: "image/png", size: 11 * 1024 * 1024 }]);
    renderApp(<GalleryEditorScreen celebrationId="c-1" onNavigate={navigate} pick={pick} />, client);
    fireEvent.click(await screen.findByTestId("add-photo"));
    // Each file gets its own reason.
    expect(await screen.findByText("contrato.pdf: este tipo de archivo no se puede subir aquí.")).toBeTruthy();
    expect(screen.getByText("enorme.png es demasiado grande. Prueba con una versión más liviana.")).toBeTruthy();
    expect(calls.some((call) => call.path.includes("presign"))).toBe(false);
  });

  it("reorders and chooses the cover through the API", async () => {
    const assets = [{ id: "a1", isCover: true }, { id: "a2", isCover: false }].map((asset, index) => ({ ...asset, celebrationId: "c-1", filename: "f", contentType: "image/png", sizeBytes: 1, status: "PROCESSED" as const, width: 1, height: 1, sortOrder: index, variants: { thumb: "http://x/t.webp" } }));
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/assets": () => ({ items: assets }), "PUT /media/celebrations/c-1/assets/order": () => ({ items: assets }) });
    renderApp(<GalleryEditorScreen celebrationId="c-1" onNavigate={navigate} pick={vi.fn()} />, client);
    // the cover is chosen from the photo's own «⋯» menu (only the photo that is not already the cover offers it)
    const menu = await screen.findAllByRole("button", { name: /^Más opciones: / });
    fireEvent.click(menu[1] as HTMLElement);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Usar como portada" }));
    await waitFor(() => expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ assetIds: ["a1", "a2"], coverAssetId: "a2" }));
  });

  const processingPhoto = (id: string, createdAt: string) => ({ id, celebrationId: "c-1", filename: `${id}.jpg`, contentType: "image/jpeg", sizeBytes: 100, status: "PROCESSING" as const, createdAt, width: null, height: null, sortOrder: 0, isCover: false, variants: {} });
  const showGallery = (asset: ReturnType<typeof processingPhoto>) => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/assets": () => ({ items: [asset] }) });
    renderApp(<GalleryEditorScreen celebrationId="c-1" onNavigate={navigate} pick={vi.fn()} />, client);
  };

  it("does not offer to delete a photo first seen in PROCESSING after a slow upload or with a device clock ahead", async () => {
    showGallery(processingPhoto("sana", new Date(Date.now() - 10 * 60_000).toISOString()));
    expect(await screen.findByText(/sana\.jpg/)).toBeTruthy();
    expect(screen.queryByTestId("processing-stale-sana")).toBeNull();
    expect(screen.queryByTestId("delete-processing-sana")).toBeNull();
  });

  it("offers to delete on first sight a photo still in PROCESSING a day after its upload was signed", async () => {
    showGallery(processingPhoto("olvidada", new Date(Date.now() - 25 * 60 * 60_000).toISOString()));
    expect(await screen.findByTestId("delete-processing-olvidada")).toBeTruthy();
  });

  it("offers check-again and delete actions when a PROCESSING photo is stale and deletes it on confirm", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // The device clock is far behind the server: only the time spent watching may mark the photo as stuck.
    const createdAt = new Date(Date.now() + 60 * 60_000).toISOString();
    let list = [
      { id: "a1", celebrationId: "c-1", filename: "ok.jpg", contentType: "image/jpeg", sizeBytes: 100, status: "PROCESSED" as const, width: 10, height: 10, sortOrder: 0, isCover: true, variants: { thumb: "https://api.test/rsvp-media/a1-thumb.webp?X-Amz-Signature=s1" } },
      { id: "stuck", celebrationId: "c-1", filename: "58042.jpg", contentType: "image/jpeg", sizeBytes: 6_318_943, status: "PROCESSING" as const, createdAt, width: null, height: null, sortOrder: 1, isCover: false, variants: {} }
    ];
    const { client, calls } = fakeClient({
      ...baseHandlers(),
      "GET /media/celebrations/c-1/assets": () => ({ items: list }),
      "DELETE /media/assets/stuck": () => { list = list.filter((item) => item.id !== "stuck"); return {}; }
    });
    renderApp(<GalleryEditorScreen celebrationId="c-1" onNavigate={navigate} pick={vi.fn()} />, client);
    expect(await screen.findByText(/58042\.jpg/)).toBeTruthy();
    expect(screen.queryByTestId("processing-stale-stuck")).toBeNull();
    // Every answer is identical from here on: the screen must still notice the time passing.
    await act(async () => { await vi.advanceTimersByTimeAsync(3 * 60_000 + 10_000); });
    expect(await screen.findByTestId("processing-stale-stuck")).toBeTruthy();
    expect(screen.getByText(/58042\.jpg está tardando más de lo normal/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("retry-processing-stuck"));
    await waitFor(() => expect(calls.filter((call) => call.path === "/media/celebrations/c-1/assets").length).toBeGreaterThanOrEqual(2));
    fireEvent.click(screen.getByTestId("delete-processing-stuck"));
    fireEvent.click(await screen.findByTestId("confirm-delete-photo"));
    await waitFor(() => expect(calls.some((call) => call.method === "DELETE" && call.path === "/media/assets/stuck")).toBe(true));
  });
});

describe("C13–C16 · translations, templates, preview, publishing", () => {
  it("REQ-F11-03 · a hand correction is saved per language, showing the original", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "PATCH /celebrations/c-1": () => CELEBRATION });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("translation-correct-en-US"));
    expect(await screen.findByText("Original: Ana y Luis")).toBeTruthy();
    type("Nombre", "Ana & Luis");
    fireEvent.click(screen.getByTestId("save-translation"));
    await waitFor(() => expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({ translations: { "en-US": { title: "Ana & Luis" } } }));
  });

  it("REQ-F12-01/02 · only compatible templates are requested; applying sends just the template id", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /media/templates": () => ({ items: TEMPLATES }), "PUT /celebrations/c-1/template": () => CELEBRATION });
    renderApp(<TemplatesScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Minimalista" }));
    fireEvent.click(screen.getByTestId("apply-template"));
    await waitFor(() => expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ templateId: "t-minimal" }));
    expect(calls.find((call) => call.path === "/media/templates")).toBeTruthy();
    expect(screen.getByText("Cambiar de estilo no borra nada de lo que escribiste.")).toBeTruthy();
  });

  it("REQ-F12-03 · preview at the three widths", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "GET /media/templates/t-classic": () => TEMPLATES[0] });
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByTestId("preview-mobile")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /Escritorio/ }));
    expect(screen.getByTestId("preview-desktop")).toBeTruthy();
  });

  it("the preview says when guests still see an older design and lets the host check each language", async () => {
    const design = { id: "d-1", celebrationId: "c-1", version: 4, publishedVersion: 2, hasUnpublishedChanges: true, document: null };
    const celebration = { ...CELEBRATION, supportedLocales: ["es-BO", "en-US"] };
    const { client } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1": () => celebration, "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "GET /media/templates/t-classic": () => TEMPLATES[0], "GET /media/celebrations/c-1/design": () => design });
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText(/tus invitados todavía ven la anterior/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("preview-publish-design"));
    expect(navigate).toHaveBeenCalledWith("/diseno?c=c-1");
    expect(screen.getByRole("radio", { name: /English|Inglés/ })).toBeTruthy();
  });

  it("REQ-F12-04 · missing fields from the API become actionable tasks; publish asks for confirmation", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/publish-check": () => ({ ready: false, missingFields: ["venueName", "hosts.GROOM"], status: "DRAFT", version: 3 }), "GET /media/celebrations/c-1/assets": () => ({ items: [] }) });
    renderApp(<PublishScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText("La ubicación")).toBeTruthy();
    expect(screen.getByText("El nombre de: Novio")).toBeTruthy();
    fireEvent.click(screen.getAllByText("Completar")[1] as HTMLElement);
    expect(navigate).toHaveBeenCalledWith("/editor/anfitriones?c=c-1");
    expect((screen.getByTestId("publish") as HTMLElement).getAttribute("aria-disabled")).toBe("true");
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    const t = createTranslator("es-BO");
    expect(taskFor("childName", undefined, t)).toEqual({ field: "childName", label: "El nombre de quien se bautiza", section: "general" });
    expect(taskFor("whatever", undefined, t).label).toBe("El dato «whatever»");
  });

  it("publishing with everything ready, after confirming", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/publish-check": () => ({ ready: true, missingFields: [], status: "DRAFT", version: 3 }), "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "POST /celebrations/c-1/publish": () => ({ ...CELEBRATION, status: "PUBLISHED" }) });
    renderApp(<PublishScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByText("Tu celebración está lista para publicar.");
    fireEvent.click(screen.getByTestId("publish"));
    fireEvent.click(screen.getAllByText("Publicar celebración").at(-1) as HTMLElement);
    await waitFor(() => expect(calls.find((call) => call.method === "POST")?.headers.get("if-match")).toBe('"3"'));
    expect(screen.getByTestId("whatsapp-card").textContent).toContain("Ana y Luis");
  });
});

describe("C16 · shared link card", () => {
  it("with an SVG cover it previews the first gallery photo that has raster variants", async () => {
    const asset = (id: string, over: Record<string, unknown>) => ({ id, celebrationId: "c-1", filename: id, contentType: "image/png", sizeBytes: 1, status: "PROCESSED", width: 1, height: 1, sortOrder: 0, isCover: false, ...over });
    const items = [asset("d", { isCover: true, variants: { svg: "https://x.test/d.svg" } }), asset("fondo", { purpose: "background", variants: { medium: "https://x.test/fondo.webp" } }), asset("foto", { purpose: "gallery", variants: { medium: "https://x.test/foto.webp" } })];
    const { client } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/publish-check": () => ({ ready: true, missingFields: [], status: "DRAFT", version: 3 }), "GET /media/celebrations/c-1/assets": () => ({ items }) });
    renderApp(<PublishScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await waitFor(() => expect(screen.getByTestId("whatsapp-card").innerHTML).toContain("https://x.test/foto.webp"));
    expect(screen.getByTestId("whatsapp-card").innerHTML).not.toContain("fondo.webp");
  });
});

describe("C17–C18 · settings and switches", () => {
  it("REQ-F13-06 · a past deadline warns that RSVPs freeze; computed in the celebration zone", async () => {
    expect(nowInZone("America/La_Paz", new Date("2026-12-20T03:30:00Z"))).toBe("2026-12-19T23:30");
    expect(deadlinePassed("2026-12-19T23:00", "America/La_Paz", new Date("2026-12-20T03:30:00Z"))).toBe(true);
    expect(deadlinePassed("2026-12-19T23:59", "America/La_Paz", new Date("2026-12-20T03:30:00Z"))).toBe(false);
    const { client, calls } = fakeClient({ ...baseHandlers(), "PUT /celebrations/c-1/settings": () => CELEBRATION });
    renderApp(<SettingsScreen celebrationId="c-1" onNavigate={navigate} />, client);
    type((await screen.findByLabelText("Fecha")).getAttribute("aria-label") ?? "", "2020-01-01");
    pickTime("Hora", "10:00");
    expect(screen.getByText(/Esa fecha ya pasó/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("save-settings"));
    await waitFor(() => expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ rsvpDeadline: "2020-01-01T10:00" }));
    // the single «Guardar» sends only what changed: the languages, zone and currency did not, so there is no PATCH
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("REQ-F13-02/03/04 · each switch explains the consequence, needs confirmation and says it is not retroactive", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "PUT /celebrations/c-1/settings": () => CELEBRATION });
    renderApp(<ModesScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText(/Cada reserva te llegará a Reservas/)).toBeTruthy();
    expect(screen.getAllByText(/sigue esperando/).length).toBe(1);
    fireEvent.click(screen.getByTestId("switch-giftReservationMode"));
    expect(screen.getByText(/quedará comprometido al instante/)).toBeTruthy();
    expect(screen.getAllByText(/sigue esperando/).length).toBe(2);
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    fireEvent.click(screen.getByText("Sí, cambiar"));
    await waitFor(() => expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ giftReservationMode: "AUTO_ACCEPT" }));
  });
});

describe("Ver proveedores como mis invitados", () => {
  const published = { ...CELEBRATION, status: "PUBLISHED" as const, publishedAt: "2026-10-18T00:00:00Z" };
  const handlers = (celebration = published, categories: () => unknown = () => ({ items: [{ code: "CATERING", slug: "catering", name: "Catering" }] })) => ({ ...baseHandlers(celebration), "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "GET /media/templates/t-classic": () => TEMPLATES[0], "GET /providers/categories": categories });
  const open = vi.fn();
  beforeEach(() => { open.mockReset(); open.mockResolvedValue(undefined); vi.spyOn(Linking, "openURL").mockImplementation(open); vi.stubEnv("EXPO_PUBLIC_GUEST_MARKETPLACE", "on"); vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://sitio.test"); });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("a published celebration with providers offers the guests' page, with only its public address", async () => {
    const { client, calls } = fakeClient(handlers());
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const button = await screen.findByTestId("open-guest-providers");
    expect(button.textContent).toContain("Ver proveedores como mis invitados");
    fireEvent.click(button);
    expect(open).toHaveBeenCalledWith("https://sitio.test/c/ana-y-luis/proveedores");
    const asked = calls.find((call) => call.path === "/providers/categories");
    expect(asked?.headers.get("authorization")).toBeNull();
  });

  it.each([
    ["the switch is off", { env: "off", celebration: published }],
    ["the celebration is still a draft", { env: "on", celebration: CELEBRATION }]
  ])("shows nothing when %s", async (_name, { env, celebration }) => {
    vi.stubEnv("EXPO_PUBLIC_GUEST_MARKETPLACE", env);
    const { client, calls } = fakeClient(handlers(celebration));
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("preview-mobile");
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByTestId("open-guest-providers")).toBeNull();
    expect(calls.some((call) => call.path === "/providers/categories")).toBe(false);
  });

  it.each([
    ["the catalogue has no providers", () => ({ items: [] })],
    ["the catalogue fails", () => { throw new HttpFailure(503); }]
  ])("shows nothing when %s", async (_name, categories) => {
    const { client, calls } = fakeClient(handlers(published, categories));
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("preview-mobile");
    await waitFor(() => expect(calls.some((call) => call.path === "/providers/categories")).toBe(true));
    expect(screen.queryByTestId("open-guest-providers")).toBeNull();
  });
});
