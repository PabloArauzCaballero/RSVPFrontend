import { QueryClient } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import { createTranslator } from "@rsvp/i18n";
import { ImportGuestsScreen } from "../src/host/guests/import-screen";
import { completeCsvPhones } from "../src/host/guests/csv-emails";
import { guestListCsv, looksLikeCsv, readGuestLine, readGuestList, repeatedGuests, savedSince } from "../src/host/guests/paste-list";
import { contractClient, renderApp } from "./support";

const es = createTranslator("es-BO");
const NOW = new Date("2026-12-04T12:00:00Z");
const navigate = vi.fn();
const read = (raw: string) => { const { name, phone, email, problem } = readGuestLine(raw, 1); return { name, phone, email, problem }; };

describe("AN-5 · leer una línea de «Pega tu lista»", () => {
  it.each([
    ["Marta Quispe 71234567", "Marta Quispe", "+59171234567"],
    ["71234567 Luis Mamani", "Luis Mamani", "+59171234567"],
    ["Marta Quispe, 712-34567", "Marta Quispe", "+59171234567"],
    ["1. Marta Quispe - 7123 4567", "Marta Quispe", "+59171234567"],
    ["12) Marta Quispe\t71234567", "Marta Quispe", "+59171234567"],
    ["1- Marta Quispe 71234567", "Marta Quispe", "+59171234567"],
    ["2-Marta Quispe 71234567", "Marta Quispe", "+59171234567"],
    ["3 – Marta Quispe 71234567", "Marta Quispe", "+59171234567"],
    ["4- 71234567 Marta Quispe", "Marta Quispe", "+59171234567"],
    ["5.Marta Quispe 71234567", "Marta Quispe", "+59171234567"],
    ["2- 212 3456 Marta Quispe", "Marta Quispe", "+59122123456"],
    ["• Marta Quispe: +591 71234567", "Marta Quispe", "+59171234567"],
    ["Marta Quispe 59171234567", "Marta Quispe", "+59171234567"],
    ["Marta (tía) cel. 71234567", "Marta (tía)", "+59171234567"],
    ["Marta Quispe (71234567)", "Marta Quispe", "+59171234567"],
    ["\u202A+591 712\u201134567\u202C Marta\u00A0Quispe", "Marta Quispe", "+59171234567"],
    ["Marta 71234567 Quispe", "Marta Quispe", "+59171234567"],
    ["Quispe, Marta; 71234567", "Quispe, Marta", "+59171234567"],
    ["Raquel (mesa 4) 71234567", "Raquel (mesa 4)", "+59171234567"],
    ["Marta (+591) 71234567", "Marta", "+59171234567"],
    ["Familia Pérez x4 73334444", "Familia Pérez x4", "+59173334444"],
    ["Rosa mesa 4 7333-4444", "Rosa mesa 4", "+59173334444"],
    ["Sofía Pérez +54 9 11 2345-6789", "Sofía Pérez", "+5491123456789"],
    ["Ñusta D'Orbigny 22123456", "Ñusta D'Orbigny", "+59122123456"]
  ])("%s", (raw, name, phone) => { expect(read(raw)).toEqual({ name, phone, email: "", problem: null }); });

  it("un correo también sirve de contacto, con o sin teléfono", () => {
    expect(read("Ana Pérez <ana@correo.com>")).toEqual({ name: "Ana Pérez", phone: "", email: "ana@correo.com", problem: null });
    expect(read("ana@correo.com Ana Pérez 71234567")).toEqual({ name: "Ana Pérez", phone: "+59171234567", email: "ana@correo.com", problem: null });
  });

  it("lo que no está claro se pregunta, nunca se adivina ni se pierde", () => {
    expect(read("Marta Quispe").problem).toBe("contact");
    expect(read("71234567")).toMatchObject({ phone: "+59171234567", problem: "name" });
    expect(read("Marta 7123456").problem).toBe("phone");
    expect(read("Marta 71234567, 72345678").problem).toBe("manyPhones");
    expect(read("Juan y Ana 71111111 / 72222222").problem).toBe("manyPhones");
    expect(read("1 71234567 Marta").problem).toBe("phone"); // no name before it: a list number or a typo, so it is asked
    expect(read("Marta 54 71234567").problem).toBe("phone");
    expect(read("Marta 12/05/2026").problem).toBe("phone"); // eight digits, but not a Bolivian number
    expect(read("Marta marta@").problem).toBe("contact");
    expect(read("Marta marta@correo").problem).toBe("email");
    expect(read(`${"M".repeat(201)} 71234567`).problem).toBe("nameTooLong");
  });

  it("salta las líneas en blanco y conserva el número de línea", () => {
    expect(readGuestList("Ana 71234567\r\n\r\n  \nBeto 72345678").map((guest) => [guest.line, guest.name])).toEqual([[1, "Ana"], [4, "Beto"]]);
  });

  it("repetidos: en la misma lista y con los ya guardados; el CSV cita los nombres con comas", () => {
    const list = readGuestList("Ana 71234567\nAna P 71234567\nBeto 72345678\nCarla CARLA@x.co");
    const repeated = repeatedGuests(list, [{ name: "Roberto", phone: "+59172345678", email: null }, { name: "Carla V", phone: null, email: "carla@X.co" }]);
    expect([...repeated]).toEqual([[2, { kind: "list", line: 1 }], [3, { kind: "saved", name: "Roberto" }], [4, { kind: "saved", name: "Carla V" }]]);
    expect(guestListCsv([{ name: 'Quispe, "Marta"', phone: "+59171234567", email: "" }])).toBe('name,email,phone,locale,allowedCompanions\n"Quispe, ""Marta""",,+59171234567,,');
    expect(looksLikeCsv("name,email,phone,locale,allowedCompanions\nAna,,,,")).toBe(true);
    expect(looksLikeCsv("Ana 71234567")).toBe(false);
  });
});

describe("V4-b · el CSV completa +591 sin tocar el resto del archivo", () => {
  it.each(["71234567", "2 212 3456", "591 71234567", "+54 9 11 2345-6789", "0054 9 11 2345 6789", "12345678", "12/05/2026", "7123456", "91123456789"])("«%s» da lo mismo pegado que en el CSV: el mismo número, o ninguno", (typed) => {
    const pasted = readGuestLine(`Ana ${typed}`, 1);
    const inCsv = completeCsvPhones(`name,phone\nAna,${typed}`).split("\n")[1]?.slice("Ana,".length);
    // Not clear: the pasted line asks, and the CSV keeps what was typed, which the server refuses with its line.
    expect(inCsv).toBe(pasted.problem === null ? pasted.phone : typed);
    if (pasted.problem !== null) expect(inCsv).not.toMatch(/^\+/);
  });
  it("solo cambia la columna del teléfono, también entre comillas y con saltos dentro de una celda", () => {
    const csv = '\uFEFFname,email,phone,locale,allowedCompanions\r\n"Ana\nPérez",,77377232,es-BO,1\r\n\r\nBeto,b@x.co,"7737 7233",es-BO,0\r\nCarla,,+5491123456789,es-BO,0\r\nDani,,123,es-BO,0\r\nEli,e@x.co,,es-BO,0';
    expect(completeCsvPhones(csv)).toBe(csv.replace("77377232", "+59177377232").replace('"7737 7233"', "+59177377233"));
  });
  it("sin columna de teléfono, o vacío, devuelve lo mismo", () => {
    expect(completeCsvPhones("name,email\nAna,a@x.co")).toBe("name,email\nAna,a@x.co");
    expect(completeCsvPhones("")).toBe("");
  });
});

describe("AN-5 · pantalla: pegar, revisar y guardar", () => {
  beforeEach(() => { navigate.mockClear(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW); });
  afterEach(() => { vi.useRealTimers(); });
  const open = async (text: string, setup?: (mock: ContractMock) => void) => {
    const mock = createContractMock({ now: () => NOW });
    setup?.(mock);
    const { client } = contractClient(mock);
    renderApp(<ImportGuestsScreen celebrationId={mock.celebrationId} onNavigate={navigate} />, client);
    fireEvent.change(await screen.findByTestId("paste-input"), { target: { value: text } });
    fireEvent.click(screen.getByTestId("review-list"));
    return mock;
  };
  const posts = (mock: ContractMock) => mock.state.log.filter((call) => call.method === "POST" && call.path.endsWith("/guests/import"));

  it("50 personas: dos toques, un solo envío, y nada se guarda antes de revisar", async () => {
    const mock = await open(Array.from({ length: 50 }, (_, n) => `Persona ${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"[n % 26]}${n < 26 ? "" : "bis"} 7123${String(1000 + n)}`).join("\n"));
    expect((await screen.findByTestId("paste-counts")).textContent).toBe("50 personas por guardar");
    expect(within(screen.getByTestId("paste-ready")).getByText("+591 71231000")).toBeTruthy();
    expect(mock.listGuests()).toHaveLength(0);
    fireEvent.click(await screen.findByTestId("save-list"));
    expect((await screen.findByTestId("paste-saved")).textContent).toContain("50 invitados más en tu lista");
    expect(posts(mock)).toHaveLength(1);
    expect(mock.listGuests()).toHaveLength(50);
    expect(mock.listGuests()[0]).toMatchObject({ name: "Persona A", phone: "+59171231000" });
    fireEvent.click(screen.getByTestId("view-guests"));
    expect(navigate).toHaveBeenCalledWith(`/invitados?c=${mock.celebrationId}`);
  });

  it("una línea incompleta se corrige ahí mismo, al salir del campo", async () => {
    const mock = await open("Marta Quispe\nLuis 71234567");
    expect((await screen.findByTestId("paste-counts")).textContent).toBe("1 persona por guardar · 1 por corregir");
    const line = screen.getByTestId("fix-1");
    expect(screen.getByText(es("guests.paste.problems.contact"))).toBeTruthy();
    fireEvent.change(line, { target: { value: "Marta Quispe 72345678" } });
    expect(screen.getByTestId("paste-counts").textContent).toContain("1 por corregir");
    fireEvent.blur(line);
    expect(screen.getByTestId("paste-counts").textContent).toBe("2 personas por guardar");
    fireEvent.click(await screen.findByTestId("save-list"));
    await screen.findByTestId("paste-saved");
    expect(mock.listGuests().map((guest) => guest.name)).toEqual(["Marta Quispe", "Luis"]);
  });

  it("guardar con pendientes lo dice y ofrece corregir solo esas", async () => {
    await open("Marta Quispe\nLuis 71234567");
    fireEvent.click(await screen.findByTestId("save-list"));
    expect((await screen.findByTestId("paste-unsaved")).textContent).toContain("1 persona quedó fuera");
    fireEvent.click(screen.getByTestId("fix-unsaved"));
    expect((await screen.findByTestId("paste-input") as HTMLTextAreaElement).value).toBe("Marta Quispe");
  });

  it("quien ya está en la lista no entra dos veces, salvo que el anfitrión lo pida", async () => {
    const mock = await open("Ana 71234567", (m) => { m.addGuest({ name: "Anita", phone: "+59171234567" }); });
    expect((await screen.findByText("Ya está en tu lista como Anita."))).toBeTruthy();
    expect(screen.getByTestId("save-list").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByTestId("keep-1"));
    fireEvent.click(await screen.findByTestId("save-list"));
    await screen.findByTestId("paste-saved");
    expect(mock.listGuests()).toHaveLength(2);
  });

  it("negativo: sin texto, con un CSV y con más de 1000 no revisa ni envía", async () => {
    const mock = await open("  \n ");
    expect(await screen.findByText(es("guests.paste.empty"))).toBeTruthy();
    fireEvent.change(screen.getByTestId("paste-input"), { target: { value: "name,email,phone,locale,allowedCompanions\nAna,,71234567,es-BO,1" } });
    fireEvent.click(screen.getByTestId("review-list"));
    expect(await screen.findByText(es("guests.paste.isCsv"))).toBeTruthy();
    fireEvent.change(screen.getByTestId("paste-input"), { target: { value: Array.from({ length: 1001 }, () => "Ana 71234567").join("\n") } });
    fireEvent.click(screen.getByTestId("review-list"));
    expect(await screen.findByText(es("guests.paste.tooMany"))).toBeTruthy();
    expect(posts(mock)).toHaveLength(0);
  });

  it("si el envío falla, la lista sigue ahí y el reintento vuelve a leer quién ya entró (PF-4)", async () => {
    const mock = await open("Ana 71234567\nBeto 72345678");
    await screen.findByTestId("paste-counts");
    mock.state.failNext.push({ status: 503, body: { type: "x", title: "down", status: 503 }, headers: { "content-type": "application/problem+json" } });
    fireEvent.click(await screen.findByTestId("save-list"));
    expect(await screen.findByText(es("guests.errors.unavailable"))).toBeTruthy();
    mock.addGuest({ name: "Ana", phone: "+59171234567" }); // the server had saved her before the answer was lost
    fireEvent.click(await screen.findByTestId("save-list"));
    await screen.findByTestId("paste-saved");
    expect(mock.listGuests().map((guest) => guest.name)).toEqual(["Ana", "Beto"]);
  });

  const DOWN = { type: "x", title: "down", status: 504 };
  /** Nobody knows whether they are in, so it is not said that they are still to be saved. */
  const IN_DOUBT = `${es("host.creating.server")} ${es("host.creating.check.pasted")}`;
  /** The real accident: the server saves and the answer never arrives. `reads` decides what happens to each later reading of the list. */
  const openWithLostAnswer = async (text: string, setup?: (mock: ContractMock) => void) => {
    const mock = createContractMock({ now: () => NOW });
    setup?.(mock);
    const line = { loseAnswer: true, readsFail: false };
    const reply = () => new Response(JSON.stringify(DOWN), { status: 504, headers: { "content-type": "application/problem+json" } });
    const fetchFn: typeof mock.fetch = async (...args) => {
      const url = String(args[0]);
      if (line.readsFail && url.includes("/guest-list")) return reply();
      const answer = await mock.fetch(...args);
      if (line.loseAnswer && url.endsWith("/guests/import")) { line.loseAnswer = false; return reply(); }
      return answer;
    };
    const { client } = contractClient({ ...mock, fetch: fetchFn });
    renderApp(<ImportGuestsScreen celebrationId={mock.celebrationId} onNavigate={navigate} />, client);
    fireEvent.change(await screen.findByTestId("paste-input"), { target: { value: text } });
    fireEvent.click(screen.getByTestId("review-list"));
    await screen.findByTestId("paste-counts");
    return { mock, line };
  };
  const save = async () => { await waitFor(() => expect(screen.getByTestId("save-list").getAttribute("aria-disabled")).not.toBe("true")); fireEvent.click(screen.getByTestId("save-list")); };
  const people = (mock: ContractMock) => mock.listGuests().map((guest) => `${guest.name} ${guest.phone}`);

  it("PF-4 · sin respuesta y sin poder leer la lista: no reenvía, lo dice, y al volver la red nadie está dos veces", async () => {
    const { mock, line } = await openWithLostAnswer("Ana 71234567\nBeto 72345678");
    await save();
    expect(await screen.findByText(IN_DOUBT)).toBeTruthy();
    expect(mock.listGuests()).toHaveLength(2); // they are in, but the host was not told
    line.readsFail = true;
    await save();
    expect((await screen.findByTestId("paste-unverified")).textContent).toContain(es("guests.paste.unverified"));
    fireEvent.click(screen.getByTestId("save-list")); // the button beside the notice is the way to try again
    await waitFor(() => expect(screen.getByTestId("save-list").getAttribute("aria-disabled")).not.toBe("true"));
    expect(posts(mock)).toHaveLength(1);
    expect(screen.getByTestId("paste-counts").textContent).toBe("2 personas por guardar");
    line.readsFail = false;
    await save();
    expect((await screen.findByTestId("paste-saved")).textContent).toContain("2 invitados más en tu lista");
    expect(posts(mock)).toHaveLength(1);
    expect(people(mock)).toEqual(["Ana +59171234567", "Beto +59172345678"]);
  });

  it("PF-4 · una lista que todavía no refleja lo último tampoco sirve para reenviar", async () => {
    const { mock } = await openWithLostAnswer("Ana 71234567");
    await save();
    await screen.findByText(IN_DOUBT);
    mock.state.pendingEvents = 1;
    await save();
    expect(await screen.findByTestId("paste-unverified")).toBeTruthy();
    expect(posts(mock)).toHaveLength(1);
    mock.state.pendingEvents = 0;
    await save();
    await screen.findByTestId("paste-saved");
    expect(people(mock)).toEqual(["Ana +59171234567"]);
  });

  it("PF-4 · tampoco reenvía a ciegas después de volver a editar la lista o de mirar el CSV", async () => {
    const { mock, line } = await openWithLostAnswer("Ana 71234567");
    await save();
    await screen.findByText(IN_DOUBT);
    line.readsFail = true;
    fireEvent.click(screen.getByTestId("edit-list"));
    fireEvent.click(await screen.findByTestId("use-csv"));
    fireEvent.click(await screen.findByTestId("use-paste"));
    fireEvent.click(await screen.findByTestId("review-list"));
    expect(await screen.findByTestId("paste-unverified")).toBeTruthy();
    expect(screen.queryByTestId("paste-unchecked")).toBeNull();
    await save();
    await waitFor(() => expect(screen.getByTestId("save-list").getAttribute("aria-disabled")).not.toBe("true"));
    expect(posts(mock)).toHaveLength(1);
    line.readsFail = false;
    fireEvent.click(screen.getByTestId("edit-list"));
    fireEvent.click(await screen.findByTestId("review-list"));
    expect(await screen.findByText("Ya está en tu lista como Ana.")).toBeTruthy();
    expect(people(mock)).toHaveLength(1);
  });

  it("PF-4 · «Agregar igual» no vuelve a meter a quien ya entró en el intento sin respuesta", async () => {
    const { mock } = await openWithLostAnswer("Ana 71234567\nLuis 71234567");
    fireEvent.click(screen.getByTestId("keep-2"));
    await save();
    await screen.findByText(IN_DOUBT);
    await save();
    expect((await screen.findByTestId("paste-saved")).textContent).toContain("2 invitados más en tu lista");
    expect(people(mock)).toEqual(["Ana +59171234567", "Luis +59171234567"]);
  });

  it("…y sigue sirviendo cuando en la lista solo está la otra persona", async () => {
    const { mock, line } = await openWithLostAnswer("Luis 71234567", (m) => { m.addGuest({ name: "Ana", phone: "+59171234567" }); });
    fireEvent.click(await screen.findByTestId("keep-1"));
    line.loseAnswer = false;
    mock.state.failNext.push({ status: 503, body: DOWN, headers: { "content-type": "application/problem+json" } }); // this time nothing was saved
    await save();
    await screen.findByText(es("guests.errors.unavailable"));
    line.loseAnswer = true;
    await save();
    // The answer of this second one is the lost one: he is in, and the third press only finds that out.
    await waitFor(() => expect(people(mock)).toHaveLength(2));
    await screen.findByText(IN_DOUBT);
    await save();
    expect((await screen.findByTestId("paste-saved")).textContent).toContain("1 invitado más en tu lista");
    expect(people(mock)).toEqual(["Ana +59171234567", "Luis +59171234567"]);
  });

  it("un tocayo con el mismo número que ya estaba antes no cuenta como recién guardado", () => {
    const ana = { name: "Ana", phone: "+59171234567", email: null };
    const list = readGuestList("Ana 71234567\nAna 71234567");
    expect([...savedSince(list, [ana], [ana])]).toEqual([]);
    expect([...savedSince(list, [ana], [ana, ana])]).toEqual([1]);
    expect([...savedSince(list, [], [ana, ana])]).toEqual([1, 2]);
  });

  it("ir al CSV y volver conserva lo escrito en los dos lados", async () => {
    renderApp(<ImportGuestsScreen celebrationId={"5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6"} onNavigate={navigate} />, contractClient(createContractMock({ now: () => NOW })).client);
    fireEvent.change(await screen.findByTestId("paste-input"), { target: { value: "Ana 71234567\nBeto 72345678" } });
    fireEvent.click(screen.getByTestId("use-csv"));
    fireEvent.change(await screen.findByTestId("csv-input"), { target: { value: "name,phone" } });
    fireEvent.click(screen.getByTestId("use-paste"));
    expect((await screen.findByTestId("paste-input") as HTMLTextAreaElement).value).toBe("Ana 71234567\nBeto 72345678");
    fireEvent.click(screen.getByTestId("use-csv"));
    expect((await screen.findByTestId("csv-input") as HTMLTextAreaElement).value).toBe("name,phone");
  });

  it("si guardar falla, el aviso sale junto al botón fijo, no al comienzo de la lista", async () => {
    const mock = await open("Ana 71234567\nBeto 72345678");
    const button = await screen.findByTestId("save-list");
    const dock = button.closest("[role=group]") as HTMLElement;
    mock.state.failNext.push({ status: 503, body: { type: "x", title: "down", status: 503 }, headers: { "content-type": "application/problem+json" } });
    fireEvent.click(button);
    expect(await within(dock).findByText(es("guests.errors.unavailable"))).toBeTruthy();
    mock.state.failNext.push({ status: 503, body: { type: "x", title: "down", status: 503 }, headers: { "content-type": "application/problem+json" } });
    fireEvent.click(within(dock).getByTestId("save-list"));
    expect(await within(dock).findByTestId("paste-unverified")).toBeTruthy();
    expect(within(screen.getByTestId("paste-review")).queryByText(es("guests.errors.unavailable"))).toBeNull();
    expect(posts(mock)).toHaveLength(1);
    fireEvent.click(within(dock).getByTestId("save-list"));
    await screen.findByTestId("paste-saved");
    expect(screen.queryByTestId("paste-unverified")).toBeNull();
  });

  it("si no se puede leer la lista actual, lo dice y deja guardar", async () => {
    const mock = createContractMock({ now: () => NOW });
    const { client } = contractClient(mock);
    renderApp(<ImportGuestsScreen celebrationId={mock.celebrationId} onNavigate={navigate} />, client);
    fireEvent.change(await screen.findByTestId("paste-input"), { target: { value: "Ana 71234567" } });
    mock.state.failNext.push({ status: 403, body: { type: "x", title: "no", status: 403 }, headers: { "content-type": "application/problem+json" } });
    fireEvent.click(screen.getByTestId("review-list"));
    expect(await screen.findByTestId("paste-unchecked")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("save-list").getAttribute("aria-disabled")).not.toBe("true"));
  });

  describe("V4-d · una clave por intento", () => {
    const REFUSED = { "content-type": "application/problem+json" };
    /**
     * The first import reaches the server, which is STILL SAVING when the connection is cut: nobody is in the list yet and nothing is pending.
     * `finish` is the server ending that work. A server that knows the key makes the retry wait for it; one from before 1.18.0 ignores it.
     */
    const openWhileSaving = async (server: "conClave" | "sinClave" = "conClave") => {
      const mock = createContractMock({ now: () => NOW });
      const calls: { key: string | null; csv: string }[] = [];
      let finish: (() => Promise<unknown>) | null = null;
      const fetchFn: typeof mock.fetch = async (input, init) => {
        if (!String(input).endsWith("/guests/import")) return mock.fetch(input, init);
        const headers = new Headers(init?.headers); const key = headers.get("idempotency-key");
        calls.push({ key, csv: (JSON.parse(String(init?.body)) as { csv: string }).csv });
        if (server === "sinClave") headers.delete("idempotency-key");
        const arrive = () => mock.fetch(input, { ...init, headers });
        if (calls.length === 1) { finish = arrive; return Promise.reject(new TypeError("Failed to fetch")); }
        if (server === "conClave" && finish && key === calls[0]?.key) { await finish(); finish = null; }
        return arrive();
      };
      const { client } = contractClient({ ...mock, fetch: fetchFn });
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      /** Opens the screen; again after `cleanup()`, it is the same app session coming back to it. */
      const enter = () => renderApp(<ImportGuestsScreen celebrationId={mock.celebrationId} onNavigate={navigate} />, client, undefined, undefined, queryClient);
      enter();
      return { mock, calls, enter, finish: async () => { await finish?.(); finish = null; } };
    };
    const paste = async (text: string) => { fireEvent.change(await screen.findByTestId("paste-input"), { target: { value: text } }); fireEvent.click(screen.getByTestId("review-list")); await screen.findByTestId("paste-counts"); };
    const failed = () => screen.findByTestId("paste-failed");

    it("si el servidor sigue guardando, el reintento repite la clave y nadie queda dos veces", async () => {
      const { mock, calls } = await openWhileSaving();
      await paste("Ana 71234567\nBeto 72345678");
      await save(); await failed();
      await save();
      expect((await screen.findByTestId("paste-saved")).textContent).toContain("2 invitados más en tu lista");
      expect(calls).toHaveLength(2);
      expect(calls[0]?.key).toMatch(/^[!-~]{1,128}$/);
      expect(calls[1]).toEqual(calls[0]);
      expect(people(mock)).toEqual(["Ana +59171234567", "Beto +59172345678"]);
    });

    it("volver a editar sin cambiar nada conserva la clave", async () => {
      const { mock, calls } = await openWhileSaving();
      await paste("Ana 71234567");
      await save(); await failed();
      fireEvent.click(screen.getByTestId("edit-list"));
      await paste("Ana 71234567");
      await save(); await screen.findByTestId("paste-saved");
      expect(calls).toHaveLength(2);
      expect(calls[1]).toEqual(calls[0]);
      expect(people(mock)).toEqual(["Ana +59171234567"]);
    });

    it("si la persona cambia la lista, usa otra clave", async () => {
      const { mock, calls } = await openWhileSaving(); // the first one never gets to finish: it was lost on the way
      await paste("Ana 71234567");
      await save(); await failed();
      fireEvent.click(screen.getByTestId("edit-list"));
      await paste("Ana 71234567\nCarla 73456789");
      await save(); await screen.findByTestId("paste-saved");
      expect(calls).toHaveLength(2);
      expect(calls[1]?.csv).toContain("Carla");
      expect(calls[1]?.key).not.toBe(calls[0]?.key);
      expect(people(mock)).toEqual(["Ana +59171234567", "Carla +59173456789"]);
    });

    it("si cambió la lista y el primer envío ya terminó, solo sale quien falta", async () => {
      const { mock, calls, finish } = await openWhileSaving();
      await paste("Ana 71234567");
      await save(); await failed();
      fireEvent.click(screen.getByTestId("edit-list"));
      await paste("Ana 71234567\nCarla 73456789"); // read while the server is still saving: Ana is not in sight yet
      await finish();
      await save();
      await screen.findByTestId("paste-saved");
      expect(calls).toHaveLength(2);
      expect(calls[1]?.csv).not.toContain("Ana");
      expect(people(mock)).toEqual(["Ana +59171234567", "Carla +59173456789"]);
    });

    it("agregar de nuevo a propósito, ya con todos guardados, es otra importación y no una repetida", async () => {
      const { mock, calls, finish } = await openWhileSaving();
      await paste("Ana 71234567");
      await save(); await failed();
      await finish();
      fireEvent.click(screen.getByTestId("edit-list"));
      await paste("Ana 71234567");
      fireEvent.click(await screen.findByTestId("keep-1"));
      await save();
      await screen.findByTestId("paste-saved");
      expect(calls[1]?.csv).toBe(calls[0]?.csv);
      expect(calls[1]?.key).not.toBe(calls[0]?.key);
      expect(people(mock)).toHaveLength(2);
    });

    it("un servidor anterior, que no conoce la clave, conserva la protección: relee y no reenvía a quien ya entró", async () => {
      const { mock, calls, finish } = await openWhileSaving("sinClave");
      await paste("Ana 71234567\nBeto 72345678");
      await save(); await failed();
      await finish();
      await save();
      expect((await screen.findByTestId("paste-saved")).textContent).toContain("2 invitados más en tu lista");
      expect(calls).toHaveLength(1);
      expect(people(mock)).toHaveLength(2);
    });

    const csvWay = async (csv: string) => { fireEvent.click(await screen.findByTestId("use-csv")); fireEvent.change(await screen.findByTestId("csv-input"), { target: { value: csv } }); };
    const send = async () => { await waitFor(() => expect(screen.getByTestId("run-import").getAttribute("aria-disabled")).not.toBe("true")); fireEvent.click(screen.getByTestId("run-import")); };
    const CSV = "name,phone,locale,allowedCompanions\nAna,71234567,,\nBeto,72345678,,";

    it("el CSV reintentado repite la clave, también después de mirar «Pega tu lista»; cambiado, usa otra", async () => {
      const { mock, calls } = await openWhileSaving();
      await csvWay(CSV);
      await send(); await waitFor(() => expect(calls).toHaveLength(1));
      await waitFor(() => expect(screen.getByTestId("run-import").getAttribute("aria-disabled")).not.toBe("true"));
      fireEvent.click(screen.getByTestId("use-paste"));
      fireEvent.click(await screen.findByTestId("use-csv"));
      mock.state.failNext.push({ status: 503, body: DOWN, headers: REFUSED });
      await csvChanged(`${CSV}\nCarla,73456789,,`);
      await send(); await waitFor(() => expect(calls).toHaveLength(2));
      expect(calls[1]?.key).not.toBe(calls[0]?.key);
      await csvChanged(CSV);
      await send();
      await screen.findByTestId("import-summary");
      expect(calls[2]).toEqual(calls[0]);
      expect(people(mock)).toEqual(["Ana +59171234567", "Beto +59172345678"]);
    });
    const csvChanged = async (value: string) => { fireEvent.change(await screen.findByTestId("csv-input"), { target: { value } }); };

    const FAMILY = CSV;
    const FRIENDS = "name,phone,locale,allowedCompanions\nCarla,73456789,,";
    const again = () => fireEvent.click(screen.getByText(es("guests.import.again")));

    it("mirar «Pega tu lista» mientras el CSV se importa no pierde cómo terminó ni deja enviarlo otra vez", async () => {
      const mock = createContractMock({ now: () => NOW });
      const calls: (string | null)[] = [];
      let release = (): void => undefined;
      const held = new Promise<void>((done) => { release = done; });
      const fetchFn: typeof mock.fetch = async (input, init) => {
        if (String(input).endsWith("/guests/import")) { calls.push(new Headers(init?.headers).get("idempotency-key")); await held; }
        return mock.fetch(input, init);
      };
      renderApp(<ImportGuestsScreen celebrationId={mock.celebrationId} onNavigate={navigate} />, contractClient({ ...mock, fetch: fetchFn }).client);
      await csvWay(CSV);
      await send(); await waitFor(() => expect(calls).toHaveLength(1));
      fireEvent.click(screen.getByTestId("use-paste"));
      await screen.findByTestId("paste-input");
      // Back before it ends: it is still running, and the button says so.
      fireEvent.click(screen.getByTestId("use-csv"));
      expect((await screen.findByTestId("run-import")).getAttribute("aria-disabled")).toBe("true");
      fireEvent.click(screen.getByTestId("run-import"));
      fireEvent.click(screen.getByTestId("use-paste"));
      await screen.findByTestId("paste-input");
      release();
      await waitFor(() => expect(mock.listGuests()).toHaveLength(2));
      fireEvent.click(screen.getByTestId("use-csv"));
      expect((await screen.findByTestId("import-summary")).textContent).toContain("2 importados");
      expect(screen.queryByTestId("run-import")).toBeNull();
      expect(calls).toHaveLength(1);
      again(); // «Importar otro» still starts from nothing, and the same file on purpose is a new import
      expect((await screen.findByTestId("csv-input") as HTMLTextAreaElement).value).toBe("");
      await csvChanged(CSV);
      await send(); await screen.findByTestId("import-summary");
      expect(new Set(calls).size).toBe(2);
      expect(mock.listGuests()).toHaveLength(4);
    });

    it("importar otro archivo entre medio no olvida la clave del que quedó sin respuesta", async () => {
      const { mock, calls, finish } = await openWhileSaving();
      await csvWay(FAMILY);
      await send(); await waitFor(() => expect(calls).toHaveLength(1));
      await finish(); // saved, and the host was never told
      await csvChanged(FRIENDS);
      await send(); await screen.findByTestId("import-summary");
      again();
      await csvChanged(FAMILY);
      await send(); await screen.findByTestId("import-summary");
      expect(calls).toHaveLength(3);
      expect(calls[2]).toEqual(calls[0]);
      expect(mock.listGuests().map((guest) => guest.name)).toEqual(["Ana", "Beto", "Carla"]);
    });

    it("salir de Importar y volver con el mismo CSV repite la clave", async () => {
      const { mock, calls, finish, enter } = await openWhileSaving();
      await csvWay(CSV);
      await send(); await waitFor(() => expect(calls).toHaveLength(1));
      await finish();
      cleanup();
      enter();
      await csvWay(CSV);
      await send(); await screen.findByTestId("import-summary");
      expect(calls).toHaveLength(2);
      expect(calls[1]).toEqual(calls[0]);
      expect(mock.listGuests()).toHaveLength(2);
    });

    it("un CSV importado con éxito y vuelto a enviar a propósito es otra importación", async () => {
      const mock = createContractMock({ now: () => NOW });
      renderApp(<ImportGuestsScreen celebrationId={mock.celebrationId} onNavigate={navigate} />, contractClient(mock).client);
      await csvWay(CSV);
      await send(); await screen.findByTestId("import-summary");
      fireEvent.click(screen.getByText(es("guests.import.again")));
      await csvChanged(CSV);
      await send(); await screen.findByTestId("import-summary");
      expect(mock.listGuests()).toHaveLength(4);
    });
  });
});
