import { act, fireEvent, isInaccessible, screen, waitFor } from "@testing-library/react";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { libraryDefault, renderMessage } from "@rsvp/forms/whatsapp";
import { MessagePicker, type MessagePickerProps } from "../src/messages/message-picker";
import { announcedCount, editProblem, initialChoice, libraryChoices, orderChoices, type MessageChoice } from "../src/messages/model";
import { isWhatsappLink, openWhatsapp } from "../src/platform/whatsapp";
import { WhatsappFallback } from "../src/platform/whatsapp-fallback";
import { clipboard } from "./stubs/expo-clipboard";
import { fakeClient, renderApp } from "./support";

/**
 * W1-6 (plan WhatsApp 04-12 §2.6, §2.7, §2.10) on the web (react-native-web): the picker, the preview from the shared core, the edit
 * for this send, «Abrir WhatsApp» through `openWhatsapp`, and the fallback that never fails silently (PF-2). The native wiring is in
 * `w1-whatsapp.native.test.tsx`; nothing here runs on a device.
 */
const OWN: MessageChoice = { ref: "own:7d1c", source: "own", name: "Mi invitación", text: "Hola {nombre}, te espero en {celebracion}: {enlace}" };
const LIBRARY = libraryChoices("HOST_INVITATION", "es-BO");
const VALUES = { nombre: "Ana", anfitrion: "Luis", celebracion: "Boda de Ana y Luis", fecha: "19 de diciembre de 2026", hora: "19:00", lugar: "Salón Las Palmas", enlace: "https://done.example/c/boda/rsvp/x1" };

function picker(props: Partial<MessagePickerProps> = {}) {
  const onResult = vi.fn();
  const onClose = vi.fn();
  renderApp(<MessagePicker visible messageCase="HOST_INVITATION" choices={[...LIBRARY, OWN]} values={VALUES} phoneE164="+59177377232" recipientName="Ana" onClose={onClose} onResult={onResult} {...props} />, fakeClient({}).client);
  return { onResult, onClose };
}

let openURL: ReturnType<typeof vi.spyOn>;
beforeEach(() => { clipboard.value = ""; openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true); });
afterEach(() => { openURL.mockRestore(); });

describe("W1-6 · openWhatsapp", () => {
  it("opens the wa.me link built by the core and says «opened», never «sent»", async () => {
    await expect(openWhatsapp("https://wa.me/59177377232?text=Hola%20Ana", { phoneE164: "+59177377232", text: "Hola Ana" })).resolves.toEqual({ outcome: "opened", text: "Hola Ana", phoneE164: "+59177377232" });
    expect(openURL).toHaveBeenCalledWith("https://wa.me/59177377232?text=Hola%20Ana");
  });

  it("negative: a refused openURL is «failed» (no throw, no silence)", async () => {
    openURL.mockRejectedValueOnce(new Error("No app"));
    await expect(openWhatsapp("https://wa.me/59177377232", { phoneE164: "+59177377232", text: "" })).resolves.toMatchObject({ outcome: "failed" });
  });

  it("negative: never whatsapp://, another host or a tracking parameter: refused before it reaches the system", async () => {
    for (const url of ["whatsapp://send?phone=59177377232", "https://wa.me.evil.example/591", "https://api.whatsapp.com/send?phone=591", "https://wa.me/59177377232?text=a&utm_source=x", "http://wa.me/59177377232"]) {
      expect(isWhatsappLink(url)).toBe(false);
      await expect(openWhatsapp(url, { text: "a" })).resolves.toMatchObject({ outcome: "failed", phoneE164: null });
    }
    expect(openURL).not.toHaveBeenCalled();
    expect(isWhatsappLink("https://wa.me/?text=Hola")).toBe(true);
  });
});

describe("W1-6 · the picker model", () => {
  it("DOne's choices come from the library in the reader's language, default first; own ones go first in the picker", () => {
    expect(LIBRARY[0]?.ref).toBe(`done:${libraryDefault("HOST_INVITATION").id}`);
    expect(libraryChoices("HOST_INVITATION", "pt-BR")[0]?.text).toBe(libraryDefault("HOST_INVITATION").text["pt-BR"]);
    expect(orderChoices([...LIBRARY, OWN]).own).toEqual([OWN]);
    expect(initialChoice([...LIBRARY, OWN], "own:7d1c")).toBe(OWN);
    expect(initialChoice([...LIBRARY, OWN], "own:gone")?.ref).toBe(LIBRARY[0]?.ref);
  });

  it("an edit is refused when empty or over 1000 characters (an emoji is one character), and the counter is announced every 100", () => {
    expect(editProblem("  ")).toBe("empty");
    expect(editProblem("🎉".repeat(1000))).toBeUndefined();
    expect(editProblem("🎉".repeat(1001))).toBe("tooLong");
    expect([announcedCount(99), announcedCount(100), announcedCount(999)]).toEqual([0, 100, 900]);
  });
});

describe("W1-6 · MessagePicker (web)", () => {
  it("a named radio group with the default checked and labelled, own first and «De DOne» after; the preview is the core's text", () => {
    picker();
    expect(screen.getByText("Mensaje para Ana")).toBeTruthy();
    const group = screen.getByRole("radiogroup", { name: "Mensajes para elegir" });
    const radios = Array.from(group.querySelectorAll('[role="radio"]'));
    expect(radios.map((radio) => radio.getAttribute("aria-label"))).toEqual([OWN.name, ...LIBRARY.map((choice, index) => (index === 0 ? `${choice.name}, Por defecto` : choice.name))]);
    expect(radios[1]?.getAttribute("aria-checked")).toBe("true");
    const headings = screen.getAllByRole("heading").map((node) => node.textContent);
    expect(headings.indexOf("Tus mensajes")).toBeLessThan(headings.indexOf("De DOne"));
    const preview = screen.getByTestId("message-picker-preview");
    expect(preview.getAttribute("aria-live")).toBe("polite");
    expect(preview.textContent).toBe(renderMessage(libraryDefault("HOST_INVITATION").text["es-BO"], VALUES, "HOST_INVITATION"));
    expect(screen.getByTestId("message-picker-count").textContent).toBe(`${Array.from(preview.textContent ?? "").length}/1000`);
  });

  it("choosing another template changes the preview; the owner's default is the one checked when there is one", () => {
    picker({ defaultRef: OWN.ref });
    expect(screen.getByRole("radio", { name: `${OWN.name}, Por defecto` }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("message-picker-preview").textContent).toBe("Hola Ana, te espero en Boda de Ana y Luis: https://done.example/c/boda/rsvp/x1");
    fireEvent.click(screen.getByRole("radio", { name: LIBRARY[1]?.name }));
    expect(screen.getByTestId("message-picker-preview").textContent).toBe(renderMessage(LIBRARY[1]?.text ?? "", VALUES, "HOST_INVITATION"));
  });

  it("«Abrir WhatsApp» names the recipient, says it leaves DOne, opens the exact wa.me link and shows «Abierto en WhatsApp» with copy", async () => {
    const { onResult } = picker({ defaultRef: OWN.ref });
    const open = screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" });
    expect(document.getElementById(open.getAttribute("aria-describedby") ?? "")?.textContent).toBe("Sale de DOne");
    // Said once, as the button's description (accname 1.2 reads the hidden node it points to), never again as loose text (W6-10).
    expect(screen.getByRole("button", { description: "Sale de DOne" })).toBe(open);
    expect(screen.getAllByText("Sale de DOne").filter((node) => !isInaccessible(node))).toEqual([]);
    await act(async () => { fireEvent.click(open); });
    const text = "Hola Ana, te espero en Boda de Ana y Luis: https://done.example/c/boda/rsvp/x1";
    expect(openURL).toHaveBeenCalledWith(`https://wa.me/59177377232?text=${encodeURIComponent(text)}`);
    expect(await screen.findByText("Abierto en WhatsApp")).toBeTruthy();
    expect(screen.queryByText(/enviado/i)).toBeNull();
    expect(onResult).toHaveBeenCalledWith({ outcome: "opened", text, phoneE164: "+59177377232", ref: OWN.ref, edited: false });
    fireEvent.click(screen.getByRole("button", { name: "Copiar número" }));
    await waitFor(() => expect(clipboard.value).toBe("+59177377232"));
    expect(screen.getByTestId("message-picker-fallback-number").textContent).toBe("+591 77377232");
  });

  it("negative: WhatsApp does not open → «No pudimos abrir WhatsApp», the selectable message, «Copiar mensaje» and «Copiar número», and a retry", async () => {
    openURL.mockRejectedValueOnce(new Error("refused"));
    const { onResult } = picker();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" })); });
    expect((await screen.findByRole("alert")).textContent).toBe("No pudimos abrir WhatsApp");
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ outcome: "failed" }));
    const message = screen.getByTestId("message-picker-fallback-message");
    fireEvent.click(screen.getByRole("button", { name: "Copiar mensaje" }));
    await waitFor(() => expect(clipboard.value).toBe(message.textContent));
    expect(screen.getByTestId("message-picker-fallback-copied").textContent).toBe("Mensaje copiado");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp otra vez" })); });
    expect(openURL).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Abierto en WhatsApp")).toBeTruthy();
  });

  it("edit for this send: the change goes into the link, an empty text is refused with the error tied to the field, and reset goes back", async () => {
    const { onResult } = picker({ editable: true });
    fireEvent.click(screen.getByRole("button", { name: "Editar este mensaje" }));
    const field = screen.getByTestId("message-picker-edit");
    fireEvent.change(field, { target: { value: "   " } });
    const error = screen.getByTestId("message-picker-edit-error");
    expect(error.textContent).toBe("Escribe un mensaje antes de abrir WhatsApp.");
    expect(field.getAttribute("aria-describedby")).toBe(error.getAttribute("id"));
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.change(field, { target: { value: "¿Vienes el 19? 🎉 & más" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" })); });
    expect(openURL).toHaveBeenCalledWith(`https://wa.me/59177377232?text=${encodeURIComponent("¿Vienes el 19? 🎉 & más")}`);
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ edited: true }));
  });

  it("edit: over 1000 characters is refused (the core would cut it); «Volver al texto de la plantilla» restores the preview", () => {
    picker({ editable: true });
    fireEvent.click(screen.getByRole("button", { name: "Editar este mensaje" }));
    fireEvent.change(screen.getByTestId("message-picker-edit"), { target: { value: "a".repeat(1001) } });
    expect(screen.getByTestId("message-picker-edit-error").textContent).toBe("El mensaje tiene 1001 caracteres. Acórtalo a 1000 como máximo.");
    expect(screen.getByTestId("message-picker-count").textContent).toBe("1001/1000");
    expect(screen.getByTestId("message-picker-count-announce").textContent).toBe("1000 de 1000 caracteres");
    fireEvent.click(screen.getByRole("button", { name: "Volver al texto de la plantilla" }));
    expect(screen.queryByTestId("message-picker-edit")).toBeNull();
    expect(screen.getByTestId("message-picker-preview")).toBeTruthy();
  });

  it("flow (a): not editable, and without a recipient the link has no number and the fallback says to pick the chat", async () => {
    picker({ editable: false, phoneE164: null, recipientName: undefined });
    expect(screen.queryByRole("button", { name: "Editar este mensaje" })).toBeNull();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp" })); });
    expect(String(openURL.mock.calls[0]?.[0])).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(await screen.findByText("Copia el mensaje y elige el chat en WhatsApp.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copiar número" })).toBeNull();
  });

  it("negative: a recipient that is not E.164 never builds a link to a wrong chat: it fails visibly", async () => {
    picker({ phoneE164: "77377232" });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" })); });
    expect(openURL).not.toHaveBeenCalled();
    expect((await screen.findByRole("alert")).textContent).toBe("No pudimos abrir WhatsApp");
  });

  it("states: loading, error with retry, and no templates", () => {
    const retry = vi.fn();
    const base = { visible: true, messageCase: "HOST_INVITATION" as const, choices: [], values: {}, phoneE164: null, onClose: () => undefined };
    const loading = renderApp(<MessagePicker {...base} state="loading" />, fakeClient({}).client);
    expect(screen.getByText("Cargando los mensajes…")).toBeTruthy();
    loading.unmount();
    const failed = renderApp(<MessagePicker {...base} state="error" onRetryLoad={retry} />, fakeClient({}).client);
    expect(screen.getByRole("alert").textContent).toBe("No pudimos cargar los mensajes. Revisa tu conexión e inténtalo de nuevo.");
    fireEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));
    expect(retry).toHaveBeenCalled();
    failed.unmount();
    renderApp(<MessagePicker {...base} />, fakeClient({}).client);
    expect(screen.getByText("Todavía no hay mensajes para elegir.")).toBeTruthy();
  });

  it("English: the same picker in en-US", () => {
    renderApp(<MessagePicker visible messageCase="HOST_INVITATION" choices={libraryChoices("HOST_INVITATION", "en-US")} values={VALUES} phoneE164="+59177377232" recipientName="Ann" onClose={() => undefined} />, fakeClient({}).client, undefined, "en-US");
    expect(screen.getByRole("radiogroup", { name: "Messages to choose from" })).toBeTruthy();
    const open = screen.getByRole("button", { name: "Open WhatsApp to write to Ann" });
    expect(document.getElementById(open.getAttribute("aria-describedby") ?? "")?.textContent).toBe("Leaves DOne");
  });
});

describe("W1-6 · WhatsappFallback on its own (W5, W6)", () => {
  it("copy failure says how to copy by hand; close calls back", async () => {
    const onClose = vi.fn();
    renderApp(<WhatsappFallback visible outcome="failed" text="Hola" phoneE164="+59177377232" onRetry={() => undefined} onClose={onClose} />, fakeClient({}).client);
    const spy = vi.spyOn(await import("./stubs/expo-clipboard"), "setStringAsync").mockRejectedValueOnce(new Error("denied"));
    fireEvent.click(screen.getByRole("button", { name: "Copiar mensaje" }));
    await waitFor(() => expect(screen.getByTestId("whatsapp-fallback-copied").textContent).toBe("No se pudo copiar. Mantén presionado el texto para seleccionarlo y copiarlo."));
    spy.mockRestore();
    fireEvent.click(screen.getByTestId("whatsapp-fallback-sheet-close"));
    expect(onClose).toHaveBeenCalled();
  });
});
