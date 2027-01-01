import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CelebrationsScreen } from "../src/host/celebrations";
import { CELEBRATION, QUINCE, WEDDING, fakeClient, HttpFailure, pickOnboardingDate, renderApp, type Call, type Handler } from "./support";

/** E1 · Tabla de eventos registrados: columnas, tarjetas en teléfono, crear otra, duplicar, archivar con deshacer, estados. */

const navigate = vi.fn();
const SECOND = { ...CELEBRATION, id: "c-2", slug: "quince-sofia", eventTypeCode: "QUINCEANERA", status: "PUBLISHED" as const, version: 7, content: { title: "XV de Sofía", eventDate: "2027-02-06T23:00:00.000Z" }, localTimes: undefined };
const ARCHIVED = { ...CELEBRATION, id: "c-9", slug: "boda-vieja", status: "ARCHIVED" as const, version: 12, content: { title: "Boda de 2025", eventDate: "2025-05-10T23:00:00.000Z" }, localTimes: undefined };
/** guest-rsvp 1.14 and gift-list 1.22: «confirmados» = confirmedPeople (guests + approved companions), «regalos» = itemCount. A celebration left out of the answer has none yet. */
const GUESTS = { items: [{ celebrationId: "c-1", total: 20, confirmed: 9, companions: 3, confirmedPeople: 12, declined: 2, pending: 9, updatedAt: "2026-11-29T12:00:00.000Z" }] };
const GIFTS = { items: [{ celebrationId: "c-1", itemCount: 3, reservedCount: 1 }, { celebrationId: "c-2", itemCount: 1, reservedCount: 0 }] };

/** react-native-web reads `documentElement.clientWidth` (0 in jsdom: the narrow layout unless a test widens it). */
const setWidth = (width: number): void => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  act(() => { window.dispatchEvent(new Event("resize")); });
};
const isArchivedList = (call: Call): boolean => call.url.includes("archived=true");

function gateway(overrides: Readonly<Record<string, Handler>> = {}, items: readonly unknown[] = [CELEBRATION, SECOND]) {
  return fakeClient({
    "GET /celebrations": (call) => ({ items: isArchivedList(call) ? [ARCHIVED] : items }),
    "GET /celebrations/event-types": () => ({ items: [WEDDING, QUINCE] }),
    "GET /guests/celebrations/summary": () => GUESTS,
    "GET /gifts/celebrations/summary": () => GIFTS,
    ...overrides
  });
}

describe("E1 · tabla de eventos", () => {
  beforeEach(() => {
    navigate.mockClear();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T12:00:00Z"));
    setWidth(1280);
  });
  afterEach(() => { vi.useRealTimers(); cleanup(); setWidth(0); });

  it("ancho: es una tabla real con las columnas Nombre, Tipo de evento, Fecha, Estado, Confirmados, Regalos y Acciones", async () => {
    const { client } = gateway();
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    const table = await screen.findByRole("table", { name: "Tus celebraciones" });
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Nombre", "Tipo de evento", "Fecha", "Estado", "Confirmados", "Regalos", "Acciones"]);
    const first = within(screen.getByTestId("celebration-c-1"));
    expect(first.getByRole("rowheader").textContent).toBe("Ana y Luis");
    expect(first.getByText("Boda")).toBeTruthy();
    expect(first.getByText("Borrador")).toBeTruthy();
    expect(first.getByText(/2026/)).toBeTruthy();
    await waitFor(() => expect(first.getByText("12")).toBeTruthy());
    expect(first.getByText("3")).toBeTruthy();
    const second = within(screen.getByTestId("celebration-c-2"));
    // No guests answered for c-2: zero confirmed (not a dash); one gift.
    await waitFor(() => expect(second.getByText("1")).toBeTruthy());
    expect(second.getByText("0")).toBeTruthy();
    expect(second.getByText("Quinceaños")).toBeTruthy();
    expect(second.getByText("Publicada")).toBeTruthy();
    // Una etiqueta propia por fila: quien usa lector de pantalla sabe sobre qué evento actúa.
    expect(screen.getByLabelText("Duplicar XV de Sofía")).toBeTruthy();
    expect(screen.getByLabelText("Personalizar Ana y Luis")).toBeTruthy();
    expect(screen.queryByTestId("events-cards")).toBeNull();
  });

  it("teléfono (360): tarjetas con los mismos datos y acciones, sin tabla", async () => {
    setWidth(360);
    const { client } = gateway();
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    const list = await screen.findByRole("list", { name: "Tus celebraciones" });
    expect(screen.queryByRole("table")).toBeNull();
    const card = within(screen.getByTestId("celebration-c-1"));
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(card.getByText("Ana y Luis")).toBeTruthy();
    expect(card.getByText("Boda")).toBeTruthy();
    expect(card.getByText("Borrador")).toBeTruthy();
    for (const label of ["Fecha", "Confirmados", "Regalos"]) expect(card.getByText(label)).toBeTruthy();
    await waitFor(() => expect(card.getByText("12")).toBeTruthy());
    // M2 · the card shows the primary «Abrir» and «Personalizar»; duplicate and archive are one tap away in its «⋯» menu.
    for (const action of ["Abrir Ana y Luis", "Personalizar Ana y Luis"]) expect(card.getByLabelText(action)).toBeTruthy();
    expect(card.queryByLabelText("Duplicar Ana y Luis")).toBeNull();
    fireEvent.click(card.getByTestId("more-c-1"));
    expect(screen.getByTestId("duplicate-c-1")).toBeTruthy();
    expect(screen.getByTestId("archive-c-1")).toBeTruthy();
    fireEvent.click(screen.getByTestId("archive-c-1"));
    expect(await screen.findByTestId("archive-confirm")).toBeTruthy();
  });

  it("shows Published until the backend end and Finished afterwards in the table and cards", async () => {
    const startsAt = "2026-11-19T16:00:00Z";
    const endsAt = "2026-11-21T21:40:00Z";
    const published = { ...SECOND, eventTiming: { startsAt, endsAt, phase: "UPCOMING" } };
    const { client } = gateway({}, [CELEBRATION, published]);
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    expect(within(await screen.findByTestId("celebration-c-2")).getByText("Publicada")).toBeTruthy();
    vi.setSystemTime(new Date(endsAt));
    fireEvent(window, new Event("pageshow"));
    expect(within(screen.getByTestId("celebration-c-2")).getByText("Finalizada")).toBeTruthy();
    expect(screen.getByLabelText("Archivar XV de Sofía")).toBeTruthy();
    setWidth(360);
    expect(within(screen.getByTestId("events-cards")).getByText("Finalizada")).toBeTruthy();
    expect(screen.getByText("Borrador")).toBeTruthy();
    fireEvent.click(screen.getByTestId("view-archived"));
    expect(await screen.findByText("Archivada")).toBeTruthy();
    expect(screen.queryByText("Finalizada")).toBeNull();
  });

  it("«Crear otra celebración» está arriba con 0, 1 o varias, y lleva al asistente", async () => {
    for (const [items, label] of [[[], "Crear celebración"], [[CELEBRATION], "Crear otra celebración"], [[CELEBRATION, SECOND], "Crear otra celebración"]] as const) {
      const { client } = gateway({}, items);
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      const button = await screen.findByTestId("create-celebration");
      await waitFor(() => expect(button.getAttribute("aria-label")).toBe(label));
      expect(screen.getAllByTestId("create-celebration")).toHaveLength(1);
      if (items.length === 0) expect(await screen.findByText("Aquí vivirán tus celebraciones")).toBeTruthy();
      fireEvent.click(button);
      expect(navigate).toHaveBeenLastCalledWith("/onboarding/1");
      cleanup();
    }
  });

  it("Abrir lleva al Inicio de ESA celebración y Personalizar a su editor de plantilla", async () => {
    const { client } = gateway();
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByLabelText("Abrir XV de Sofía"));
    expect(navigate).toHaveBeenLastCalledWith("/inicio?c=c-2");
    fireEvent.click(screen.getByLabelText("Personalizar XV de Sofía"));
    expect(navigate).toHaveBeenLastCalledWith("/diseno?c=c-2");
  });

  it("con una sola celebración no salta: la tabla la muestra", async () => {
    const { client } = gateway({}, [CELEBRATION]);
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    expect(await screen.findByTestId("celebration-c-1")).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("si los totales fallan, la tabla sigue y cada número se lee como «sin dato», no como cero; uno que falla no tapa al otro", async () => {
    const { client } = gateway({ "GET /guests/celebrations/summary": () => new HttpFailure(503), "GET /gifts/celebrations/summary": () => new HttpFailure(500) });
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    const row = within(await screen.findByTestId("celebration-c-1"));
    await waitFor(() => expect(row.getAllByLabelText("Sin dato")).toHaveLength(2));
    expect(row.queryByText("0")).toBeNull();
    cleanup();
    const half = gateway({ "GET /guests/celebrations/summary": () => new HttpFailure(503) });
    renderApp(<CelebrationsScreen onNavigate={navigate} />, half.client);
    const partial = within(await screen.findByTestId("celebration-c-1"));
    await waitFor(() => expect(partial.getByText("3")).toBeTruthy());
    expect(partial.getAllByLabelText("Sin dato")).toHaveLength(1);
  });

  it("pide los totales por lotes de 50 celebraciones", async () => {
    const many = Array.from({ length: 120 }, (_, index) => ({ ...CELEBRATION, id: `c-${index + 100}`, content: { title: `Evento ${index}` } }));
    const { client, calls } = gateway({}, many);
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    await screen.findByTestId("celebration-c-100");
    await waitFor(() => expect(calls.filter((call) => call.path === "/guests/celebrations/summary")).toHaveLength(3));
    expect(calls.filter((call) => call.path === "/gifts/celebrations/summary").map((call) => call.url.split("=")[1]?.split(",").length)).toEqual([50, 50, 20]);
  });

  describe("duplicar", () => {
    it("pide solo nombre y fecha, valida y no envía nada hasta que están bien", async () => {
      const { client, calls } = gateway();
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Duplicar Ana y Luis"));
      const dialog = within(await screen.findByRole("alert"));
      expect(dialog.getByText("Duplicar celebración")).toBeTruthy();
      expect(dialog.getAllByRole("textbox")).toHaveLength(1);
      const name = screen.getByTestId("duplicate-name") as HTMLInputElement;
      expect(name.value).toBe("Copia de Ana y Luis");
      fireEvent.change(name, { target: { value: "   " } });
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      expect(await screen.findByText("Escribe el nombre.")).toBeTruthy();
      expect(screen.getByText("Elige la fecha.")).toBeTruthy();
      expect(calls.some((call) => call.method === "POST")).toBe(false);
      fireEvent.change(name, { target: { value: "x".repeat(121) } });
      expect(await screen.findByText(/Quita 1 carácter/)).toBeTruthy();
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      expect(calls.some((call) => call.method === "POST")).toBe(false);
    });

    it("crea el borrador con nombre y fecha nuevos (misma hora, zona de la celebración) y lleva a abrirlo; la lista se vuelve a pedir", async () => {
      const { client, calls } = gateway({ "POST /celebrations/c-1/duplicate": () => ({ ...CELEBRATION, id: "c-new", status: "DRAFT", version: 1, content: { title: "Ana y Luis 2027" } }) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Duplicar Ana y Luis"));
      fireEvent.change(await screen.findByTestId("duplicate-name"), { target: { value: "  Ana y Luis 2027 " } });
      pickOnboardingDate("2027-01-10", "duplicate-date");
      const listsBefore = calls.filter((call) => call.method === "GET" && call.path === "/celebrations").length;
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      await waitFor(() => expect(navigate).toHaveBeenCalledWith("/inicio?c=c-new"));
      const post = calls.find((call) => call.method === "POST");
      // Hora local de la celebración (la misma 19:00 del original): el servidor la resuelve en su zona.
      expect(post).toMatchObject({ path: "/celebrations/c-1/duplicate", body: { title: "Ana y Luis 2027", eventDate: "2027-01-10T19:00" } });
      expect(Object.keys(post?.body as object).sort()).toEqual(["eventDate", "title"]);
      expect(post?.headers.get("idempotency-key")).toMatch(/^duplicate:/);
      await waitFor(() => expect(calls.filter((call) => call.method === "GET" && call.path === "/celebrations").length).toBeGreaterThan(listsBefore));
    });

    it("una fecha que ya pasó se rechaza antes de enviar, y un rechazo del servidor se dice junto a la fecha", async () => {
      const { client, calls } = gateway({ "POST /celebrations/c-1/duplicate": () => new HttpFailure(422, { code: "EVENT_DATE_NOT_IN_FUTURE" }) });
      vi.setSystemTime(new Date("2026-11-21T03:00:00Z"));
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Duplicar Ana y Luis"));
      await screen.findByTestId("duplicate-name");
      // El calendario no deja elegir días pasados: una fecha de hoy con la hora ya pasada tampoco se acepta.
      pickOnboardingDate("2026-11-20", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      expect(await screen.findByText("Elige una fecha que no haya pasado.")).toBeTruthy();
      expect(calls.some((call) => call.method === "POST")).toBe(false);
      pickOnboardingDate("2027-03-01", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      expect(await screen.findByText("Elige una fecha válida.")).toBeTruthy();
      expect(navigate).not.toHaveBeenCalled();
    });

    it("un error del servidor deja el diálogo abierto con el motivo, la fila lo repite y cancelar lo descarta", async () => {
      const { client } = gateway({ "POST /celebrations/c-1/duplicate": () => new HttpFailure(500) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Duplicar Ana y Luis"));
      await screen.findByTestId("duplicate-name");
      pickOnboardingDate("2027-01-10", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      expect((await screen.findAllByText(/No pudimos duplicarla\./)).length).toBeGreaterThan(0);
      expect(screen.getByTestId("duplicate-name")).toBeTruthy();
      expect(navigate).not.toHaveBeenCalled();
      // The row behind the dialog repeats the failure in words but does not announce it a second time; cancelling drops it.
      const rowBehind = within(screen.getByTestId("celebration-c-1"));
      expect(rowBehind.getByText(/No pudimos duplicarla\./)).toBeTruthy();
      expect(rowBehind.queryByRole("alert")).toBeNull();
      expect(screen.getAllByRole("alert").filter((node) => node.querySelector("[role=alert]") === null && /No pudimos duplicarla/.test(node.textContent ?? ""))).toHaveLength(1);
      fireEvent.click(screen.getByTestId("duplicate-cancel"));
      await waitFor(() => expect(screen.queryByTestId("duplicate-name")).toBeNull());
      expect(within(screen.getByTestId("celebration-c-1")).queryByText(/No pudimos duplicarla\./)).toBeNull();
    });

    it("la clave de idempotencia: el reintento reenvía la misma, cambia al editar nombre o fecha y sobrevive a cerrar y reabrir con los mismos datos", async () => {
      const { client, calls } = gateway({ "POST /celebrations/c-1/duplicate": () => new HttpFailure(500) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      const keys = (): (string | null)[] => calls.filter((call) => call.method === "POST").map((call) => call.headers.get("idempotency-key"));
      fireEvent.click(await screen.findByLabelText("Duplicar Ana y Luis"));
      await screen.findByTestId("duplicate-name");
      pickOnboardingDate("2027-01-10", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      await waitFor(() => expect(keys()).toHaveLength(1));
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      await waitFor(() => expect(keys()).toHaveLength(2));
      expect(keys()[1]).toBe(keys()[0]);
      fireEvent.change(screen.getByTestId("duplicate-name"), { target: { value: "Otro nombre" } });
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      await waitFor(() => expect(keys()).toHaveLength(3));
      expect(keys()[2]).not.toBe(keys()[0]);
      pickOnboardingDate("2027-01-11", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      await waitFor(() => expect(keys()).toHaveLength(4));
      expect(new Set(keys()).size).toBe(3);
      // Close and reopen with the same data: the same attempt.
      fireEvent.click(screen.getByTestId("duplicate-cancel"));
      await waitFor(() => expect(screen.queryByTestId("duplicate-name")).toBeNull());
      fireEvent.click(screen.getByLabelText("Duplicar Ana y Luis"));
      await screen.findByTestId("duplicate-name");
      fireEvent.change(screen.getByTestId("duplicate-name"), { target: { value: "Otro nombre" } });
      pickOnboardingDate("2027-01-11", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      await waitFor(() => expect(keys()).toHaveLength(5));
      expect(keys()[4]).toBe(keys()[3]);
    });

    it("un original sin título empieza con el nombre vacío y lo pide", async () => {
      const { client } = gateway({}, [{ ...CELEBRATION, content: { eventDate: "2026-12-19T23:00:00.000Z" } }]);
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Duplicar Sin título"));
      expect((await screen.findByTestId("duplicate-name") as HTMLInputElement).value).toBe("");
    });

    it("los rechazos del servidor se dicen donde se arreglan: nombre, fecha o programa", async () => {
      const answers = [new HttpFailure(422, { code: "INVALID_TITLE", field: "title" }), new HttpFailure(422, { code: "SCHEDULE_START_NOT_IN_FUTURE", field: "content.schedule.0.startsAt" })];
      const { client } = gateway({ "POST /celebrations/c-1/duplicate": () => answers.shift() ?? new HttpFailure(500) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Duplicar Ana y Luis"));
      await screen.findByTestId("duplicate-name");
      pickOnboardingDate("2027-01-10", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      expect(await screen.findByText("Revisa el nombre.")).toBeTruthy();
      fireEvent.change(screen.getByTestId("duplicate-name"), { target: { value: "Otro nombre" } });
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      expect(await screen.findByText(/Una actividad del programa caería en una fecha que ya pasó/)).toBeTruthy();
      expect(navigate).not.toHaveBeenCalled();
    });

    it("mientras se crea, el botón queda ocupado y no se envía dos veces", async () => {
      let release: (value: unknown) => void = () => undefined;
      const pending = new Promise((resolve) => { release = resolve; });
      const { client, calls } = gateway({ "POST /celebrations/c-1/duplicate": () => pending });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Duplicar Ana y Luis"));
      await screen.findByTestId("duplicate-name");
      pickOnboardingDate("2027-01-10", "duplicate-date");
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      fireEvent.click(screen.getByTestId("duplicate-confirm"));
      await waitFor(() => expect(calls.filter((call) => call.method === "POST")).toHaveLength(1));
      expect(screen.getByTestId("duplicate-cancel").getAttribute("aria-disabled") ?? screen.getByTestId("duplicate-cancel").getAttribute("disabled")).not.toBeNull();
      await act(async () => { release({ ...CELEBRATION, id: "c-new", version: 1 }); });
      await waitFor(() => expect(navigate).toHaveBeenCalledWith("/inicio?c=c-new"));
    });
  });

  describe("archivar", () => {
    it("pide confirmar, archiva con la versión de la fila, avisa «Archivada» y permite DESHACER", async () => {
      let archived = false;
      const { client, calls } = gateway({
        "GET /celebrations": () => ({ items: archived ? [SECOND] : [CELEBRATION, SECOND] }),
        "POST /celebrations/c-1/archive": () => { archived = true; return { ...CELEBRATION, status: "ARCHIVED", version: 4 }; },
        "POST /celebrations/c-1/unarchive": () => { archived = false; return { ...CELEBRATION, status: "DRAFT", version: 5 }; }
      });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Archivar Ana y Luis"));
      expect(await screen.findByText("¿Archivar Ana y Luis?")).toBeTruthy();
      expect(calls.some((call) => call.method === "POST")).toBe(false);
      fireEvent.click(screen.getByTestId("archive-confirm"));
      expect(await screen.findByText("Archivada: Ana y Luis")).toBeTruthy();
      expect(calls.find((call) => call.path === "/celebrations/c-1/archive")?.headers.get("if-match")).toBe("\"3\"");
      await waitFor(() => expect(screen.queryByTestId("celebration-c-1")).toBeNull());
      expect(screen.getByTestId("celebration-c-2")).toBeTruthy();
      fireEvent.click(screen.getByTestId("undo-archive"));
      expect(await screen.findByTestId("celebration-c-1")).toBeTruthy();
      expect(calls.find((call) => call.path === "/celebrations/c-1/unarchive")?.headers.get("if-match")).toBe("\"4\"");
      await waitFor(() => expect(screen.queryByTestId("undo-banner")).toBeNull());
    });

    it("la confirmación dice qué pasa según el estado, y tras confirmar el foco pasa al aviso (no se pierde en el body)", async () => {
      const { client } = gateway({ "POST /celebrations/c-2/archive": () => ({ ...SECOND, status: "ARCHIVED", version: 8 }) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Archivar Ana y Luis"));
      expect(await screen.findByText(/La verás en «Archivadas»/)).toBeTruthy();
      fireEvent.click(screen.getByTestId("archive-cancel"));
      await waitFor(() => expect(screen.queryByTestId("archive-confirm")).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("archive-c-1")));
      fireEvent.click(screen.getByLabelText("Archivar XV de Sofía"));
      expect(await screen.findByText(/Su invitación dejará de verse\. Al desarchivarla vuelve con el mismo enlace\./)).toBeTruthy();
      fireEvent.click(screen.getByTestId("archive-confirm"));
      const banner = await screen.findByTestId("undo-banner");
      await waitFor(() => expect(document.activeElement).toBe(banner));
    });

    it("al cancelar un diálogo o cerrar el aviso, el foco vuelve al botón de la fila que lo abrió (o a «Crear» si la fila ya no está)", async () => {
      const { client } = gateway({ "POST /celebrations/c-1/archive": () => ({ ...CELEBRATION, status: "ARCHIVED", version: 4 }) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Archivar Ana y Luis"));
      fireEvent.click(await screen.findByTestId("archive-cancel"));
      await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("archive-c-1")));
      fireEvent.click(screen.getByLabelText("Duplicar XV de Sofía"));
      fireEvent.click(await screen.findByTestId("duplicate-cancel"));
      await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("duplicate-c-2")));
      fireEvent.click(screen.getByLabelText("Archivar Ana y Luis"));
      fireEvent.click(await screen.findByTestId("archive-confirm"));
      await screen.findByTestId("undo-banner");
      fireEvent.click(screen.getByTestId("undo-close"));
      await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("create-celebration")));
    });

    it("los iconos del escritorio muestran su nombre como tooltip al enfocar o pasar el ratón y Personalizar no usa el icono de Ajustes", async () => {
      const { client } = gateway();
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      const custom = await screen.findByLabelText("Personalizar Ana y Luis");
      expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
      fireEvent.focus(custom);
      expect(screen.getByRole("tooltip", { hidden: true }).textContent).toBe("Personalizar Ana y Luis");
      fireEvent.blur(custom);
      expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
      expect(custom.querySelector("[data-nav-icon]")?.getAttribute("data-nav-icon")).toBe("brush");
      expect(custom.querySelector("[data-nav-icon=settings]")).toBeNull();
    });

    it("cancelar la confirmación no cambia nada; un fallo se dice en la fila y se puede reintentar", async () => {
      let attempts = 0;
      const { client, calls } = gateway({ "POST /celebrations/c-1/archive": () => (++attempts === 1 ? new HttpFailure(500) : { ...CELEBRATION, status: "ARCHIVED", version: 4 }) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      fireEvent.click(await screen.findByLabelText("Archivar Ana y Luis"));
      fireEvent.click(await screen.findByTestId("archive-cancel"));
      await waitFor(() => expect(screen.queryByTestId("archive-confirm")).toBeNull());
      expect(calls.some((call) => call.method === "POST")).toBe(false);
      fireEvent.click(screen.getByLabelText("Archivar Ana y Luis"));
      fireEvent.click(await screen.findByTestId("archive-confirm"));
      const row = within(screen.getByTestId("celebration-c-1"));
      expect((await row.findByRole("alert")).textContent).toMatch(/No pudimos archivarla\./);
      expect(screen.queryByTestId("undo-banner")).toBeNull();
      fireEvent.click(row.getByLabelText("Archivar Ana y Luis"));
      fireEvent.click(await screen.findByTestId("archive-confirm"));
      expect(await screen.findByText("Archivada: Ana y Luis")).toBeTruthy();
    });

    it("en «Archivadas» están las archivadas con «Desarchivar», y la vista vacía lo explica", async () => {
      const { client, calls } = gateway({ "POST /celebrations/c-9/unarchive": () => ({ ...ARCHIVED, status: "DRAFT", version: 13 }) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      await screen.findByTestId("celebration-c-1");
      fireEvent.click(screen.getByTestId("view-archived"));
      const row = within(await screen.findByTestId("celebration-c-9"));
      expect(screen.queryByTestId("celebration-c-1")).toBeNull();
      expect(row.getByText("Archivada")).toBeTruthy();
      expect(row.queryByLabelText("Duplicar Boda de 2025")).toBeNull();
      expect(calls.some((call) => isArchivedList(call))).toBe(true);
      fireEvent.click(row.getByLabelText("Desarchivar Boda de 2025"));
      expect(await screen.findByText("Desarchivada: Boda de 2025")).toBeTruthy();
      expect(calls.find((call) => call.path === "/celebrations/c-9/unarchive")?.headers.get("if-match")).toBe("\"12\"");
    });

    it("sin archivadas lo dice, y «Crear otra celebración» sigue arriba", async () => {
      const { client } = gateway({ "GET /celebrations": (call) => ({ items: isArchivedList(call) ? [] : [CELEBRATION] }) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      await screen.findByTestId("celebration-c-1");
      fireEvent.click(screen.getByTestId("view-archived"));
      expect(await screen.findByText("No tienes celebraciones archivadas")).toBeTruthy();
      expect(screen.getByTestId("create-celebration").getAttribute("aria-label")).toBe("Crear otra celebración");
    });
  });

  it("tabla más angosta (800 px): una sola línea por fila, Abrir y el menú «Más» con Personalizar, Duplicar y Archivar", async () => {
    setWidth(800);
    const { client } = gateway();
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    await screen.findByRole("table", { name: "Tus celebraciones" });
    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
    expect(screen.queryByLabelText("Duplicar Ana y Luis")).toBeNull();
    fireEvent.click(screen.getByLabelText("Más opciones de Ana y Luis"));
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Personalizar", "Duplicar", "Archivar"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicar" }));
    expect(await screen.findByText("Duplicar celebración")).toBeTruthy();
  });

  it("hasta 720 px de espacio no cabe en una línea: tarjetas", async () => {
    setWidth(740);
    const { client } = gateway();
    renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
    await screen.findByRole("list", { name: "Tus celebraciones" });
    expect(screen.queryByRole("table")).toBeNull();
  });

  describe("estados", () => {
    it("cargando: esqueleto quieto con nombre accesible, y el botón de crear ya está", async () => {
      const { client } = gateway({ "GET /celebrations": () => new Promise(() => undefined) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      const loading = await screen.findByTestId("events-loading");
      expect(loading.getAttribute("aria-label")).toBe("Cargando…");
      expect(screen.getByTestId("create-celebration")).toBeTruthy();
      expect(screen.queryByRole("table")).toBeNull();
    });

    it("error: dice qué pasó y reintentar vuelve a pedir la lista", async () => {
      let fail = true;
      const { client, calls } = gateway({ "GET /celebrations": () => (fail ? new HttpFailure(500) : { items: [CELEBRATION] }) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      const retry = await screen.findByTestId("retry-list");
      fail = false;
      fireEvent.click(retry);
      await waitFor(() => expect(calls.filter((call) => call.path === "/celebrations").length).toBeGreaterThan(1));
      expect(await screen.findByTestId("celebration-c-1")).toBeTruthy();
      expect(screen.queryByTestId("retry-list")).toBeNull();
    });

    it("error de la lista: mensaje corto, sin «tus cambios siguen aquí»", async () => {
      const { client } = gateway({ "GET /celebrations": () => new HttpFailure(500) });
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      expect((await screen.findByRole("alert")).textContent).toBe("No pudimos cargar tus celebraciones.");
    });

    it("totales: aviso con reintento que los vuelve a pedir; con 100 celebraciones avisa que muestra las primeras 100", async () => {
      let up = false;
      const many = Array.from({ length: 100 }, (_, index) => ({ ...CELEBRATION, id: `c-${index + 100}`, content: { title: `Evento ${index}` } }));
      const { client, calls } = gateway({ "GET /guests/celebrations/summary": () => (up ? { items: [] } : new HttpFailure(503)) }, many);
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      // The first frame draws 100 rows: under CI coverage that alone took 3.1 s (FE #317, run 47905296353), past the 1 s default of
      // `findBy`. The wait is still for the screen's state (the notice), with the limit the repo uses for heavy states (email-invitations).
      expect((await screen.findByText("No pudimos cargar los totales.", undefined, { timeout: 4000 })).textContent).toBeTruthy();
      expect(screen.getByTestId("list-limit").textContent).toBe("Mostramos las primeras 100. Archiva las que ya no uses.");
      const before = calls.filter((call) => call.path === "/guests/celebrations/summary").length;
      up = true;
      fireEvent.click(screen.getByTestId("retry-totals"));
      await waitFor(() => expect(calls.filter((call) => call.path === "/guests/celebrations/summary").length).toBeGreaterThan(before));
      await waitFor(() => expect(screen.queryByText("No pudimos cargar los totales.")).toBeNull());
    });

    it("vacío: invita a crear la primera", async () => {
      const { client } = gateway({}, []);
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client);
      expect(await screen.findByText("Aquí vivirán tus celebraciones")).toBeTruthy();
      expect(screen.queryByRole("table")).toBeNull();
    });

    it("en inglés: columnas, acciones y fechas en la zona de la celebración", async () => {
      const { client } = gateway();
      renderApp(<CelebrationsScreen onNavigate={navigate} />, client, undefined, "en-US");
      const table = await screen.findByRole("table", { name: "Your celebrations" });
      expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Name", "Event type", "Date", "Status", "Confirmed", "Gifts", "Actions"]);
      expect(screen.getByLabelText("Duplicate Ana y Luis")).toBeTruthy();
      expect(screen.getByText("Create another celebration")).toBeTruthy();
    });
  });
});
