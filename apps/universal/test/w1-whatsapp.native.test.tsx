import { act, fireEvent, renderHook, screen } from "@testing-library/react";
import { Linking, Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { libraryDefault, renderMessage } from "@rsvp/forms/whatsapp";
import { MessagePicker } from "../src/messages/message-picker";
import { libraryChoices } from "../src/messages/model";
import { WhatsappFallback } from "../src/platform/whatsapp-fallback";
import { useAccessibilityHint } from "../src/platform/a11y-hint";
import { fakeClient, renderApp } from "./support";

/**
 * W1-6 with `Platform.OS = "ios"` (and "android"): the same component still renders with react-native-web, so this checks the wiring
 * only: the universal https link (never `whatsapp://`), the fallback when `openURL` refuses, and that the web-only hint text is not
 * drawn (iOS/Android read `accessibilityHint`). VoiceOver, TalkBack and a real WhatsApp are «Pasos para Claude en el Mac».
 */
const CHOICES = libraryChoices("PROVIDER_REPLY_QUOTE", "es-BO");
const VALUES = { cliente: "Ana", proveedor: "Tortas Dulce", oferta: "Torta de bodas", fecha: "19 de diciembre de 2026", ciudad: "Sucre", invitados: "120" };

describe.each(["ios", "android"] as const)("W1-6 · native wiring (%s)", (os) => {
  const original = Platform.OS;
  let openURL: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { Platform.OS = os; openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true); });
  afterEach(() => { Platform.OS = original; openURL.mockRestore(); });

  it("opens the https://wa.me universal link with the exact text, and shows «Abierto en WhatsApp» with the copy fallback", async () => {
    renderApp(<MessagePicker visible messageCase="PROVIDER_REPLY_QUOTE" choices={CHOICES} values={VALUES} phoneE164="+59177377232" recipientName="Ana" editable onClose={() => undefined} />, fakeClient({}).client);
    const open = screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" });
    expect(open.getAttribute("aria-describedby")).toBeNull();
    expect(screen.queryByText("Sale de DOne")).toBeNull();
    await act(async () => { fireEvent.click(open); });
    const text = renderMessage(libraryDefault("PROVIDER_REPLY_QUOTE").text["es-BO"], VALUES, "PROVIDER_REPLY_QUOTE");
    expect(openURL).toHaveBeenCalledWith(`https://wa.me/59177377232?text=${encodeURIComponent(text)}`);
    expect(String(openURL.mock.calls[0]?.[0])).not.toMatch(/^whatsapp:/);
    expect(await screen.findByText("Abierto en WhatsApp")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copiar mensaje" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copiar número" })).toBeTruthy();
  });

  it("negative: openURL refuses (no browser, no app) → the fallback, never a silence", async () => {
    openURL.mockRejectedValueOnce(new Error("Unable to open URL"));
    renderApp(<MessagePicker visible messageCase="PROVIDER_REPLY_QUOTE" choices={CHOICES} values={VALUES} phoneE164="+59177377232" recipientName="Ana" onClose={() => undefined} />, fakeClient({}).client);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp para escribir a Ana" })); });
    expect((await screen.findByRole("alert")).textContent).toBe("No pudimos abrir WhatsApp");
    expect(screen.getByTestId("message-picker-fallback-message").textContent).toBe(renderMessage(libraryDefault("PROVIDER_REPLY_QUOTE").text["es-BO"], VALUES, "PROVIDER_REPLY_QUOTE"));
  });

  it("the standalone fallback works the same on the phone", () => {
    renderApp(<WhatsappFallback visible outcome="opened" text="Hola" phoneE164="+59177377232" onRetry={() => undefined} onClose={() => undefined} />, fakeClient({}).client);
    expect(screen.getByTestId("whatsapp-fallback-status").textContent).toBe("Abierto en WhatsApp");
    expect(screen.getByTestId("whatsapp-fallback-number").textContent).toBe("+591 77377232");
  });

  it("the hint goes only through `accessibilityHint`: no hidden node and no `aria-describedby` (W6-10)", () => {
    const { result } = renderHook(() => useAccessibilityHint("Abre los datos y la respuesta de esta persona"));
    expect(result.current.props).toEqual({ accessibilityHint: "Abre los datos y la respuesta de esta persona" });
    expect(result.current.node).toBeNull();
  });
});
