import { act, fireEvent, screen } from "@testing-library/react";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MessagePicker, openRoute, type MessagePickerProps, type PickerSelection, type ServerFlow } from "../src/messages/message-picker";
import { libraryChoices } from "../src/messages/model";
import type { WhatsappOpenResult } from "../src/platform/whatsapp";
import { fakeClient, renderApp } from "./support";

/**
 * W6 × W5 · the two extension points of «Abrir WhatsApp» in `MessagePicker` (`server.open` from W6, `opener` from W5) and their
 * precedence: `server` with a selection wins; without a selection, `opener`; with neither, the local `wa.me` link. If the order is
 * inverted, these tests fail.
 */
const LIBRARY = libraryChoices("HOST_INVITATION", "es-BO");
const VALUES = { nombre: "Ana", anfitrion: "Luis", celebracion: "Boda de Ana y Luis", fecha: "19 de diciembre de 2026", hora: "19:00", lugar: "Salón Las Palmas", enlace: "https://done.example/c/boda/rsvp/x1" };
const SELECTION: PickerSelection = { ref: LIBRARY[0]?.ref ?? "", template: null };
const OPENED: WhatsappOpenResult = { outcome: "opened", text: "Hola Ana", phoneE164: null };

function serverFlow(open: ServerFlow["open"]): ServerFlow {
  return {
    onSelection: () => undefined,
    confirmed: { status: "ready", text: "Hola Ana, texto del servidor" },
    open,
    editProblem: () => undefined,
    labels: { checking: "Comprobando…", confirmed: "Confirmado", failed: "No se pudo confirmar", retry: "Reintentar" },
  };
}

function picker(props: Partial<MessagePickerProps>) {
  const onResult = vi.fn();
  renderApp(<MessagePicker visible messageCase="HOST_INVITATION" choices={LIBRARY} values={VALUES} phoneE164="+59177377232" recipientName="Ana" onClose={() => undefined} onResult={onResult} {...props} />, fakeClient({}).client);
  return { onResult };
}

const tapOpen = async () => { await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" })); }); };

let openURL: ReturnType<typeof vi.spyOn>;
beforeEach(() => { openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true); });
afterEach(() => { openURL.mockRestore(); });

describe("W6 · openRoute (precedence of the two extension points)", () => {
  const server = serverFlow(async () => OPENED);
  const opener = async () => OPENED;

  it("both props with a selection → server", () => {
    expect(openRoute({ server, selection: SELECTION, opener })).toBe("server");
  });

  it("both props without a selection → opener (server.open needs the selection)", () => {
    expect(openRoute({ server, selection: undefined, opener })).toBe("opener");
  });

  it("only server, without a selection → local; only opener → opener; neither → local", () => {
    expect(openRoute({ server, selection: undefined })).toBe("local");
    expect(openRoute({ opener, selection: SELECTION })).toBe("opener");
    expect(openRoute({ selection: SELECTION })).toBe("local");
    expect(openRoute({})).toBe("local");
  });
});

describe("W6 · MessagePicker with both extension points", () => {
  it("server and opener together: only server.open runs, with the selection; opener and wa.me are never called", async () => {
    const open = vi.fn(async (_selection: PickerSelection) => OPENED);
    const opener = vi.fn(async () => OPENED);
    const { onResult } = picker({ server: serverFlow(open), opener });
    await tapOpen();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(SELECTION);
    expect(opener).not.toHaveBeenCalled();
    expect(openURL).not.toHaveBeenCalled();
    expect(onResult).toHaveBeenCalledWith({ ...OPENED, ref: SELECTION.ref, edited: false });
  });

  it("only opener: opener runs with the final text and the choice; wa.me is never built here", async () => {
    const opener = vi.fn(async (text: string) => ({ outcome: "opened" as const, text, phoneE164: null }));
    picker({ opener, phoneE164: null });
    const text = screen.getByTestId("message-picker-preview").textContent ?? "";
    await tapOpen();
    expect(opener).toHaveBeenCalledTimes(1);
    expect(opener).toHaveBeenCalledWith(text, LIBRARY[0]);
    expect(openURL).not.toHaveBeenCalled();
  });

  it("neither: the local wa.me link with the preview text", async () => {
    picker({});
    const text = screen.getByTestId("message-picker-preview").textContent ?? "";
    await tapOpen();
    expect(openURL).toHaveBeenCalledWith(`https://wa.me/59177377232?text=${encodeURIComponent(text)}`);
  });
});
