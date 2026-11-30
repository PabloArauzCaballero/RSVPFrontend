import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { Text, View } from "react-native";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContentEditorScreen } from "../src/host/content-editor";
import { GiftsScreen } from "../src/host/gifts/gifts-screen";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { GuestRow, TextAction } from "../src/host/guests/parts";
import { PublishScreen } from "../src/host/publish-checklist";
import { useCompact, useStyles } from "../src/host/ui";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { baseHandlers, CELEBRATION, contractClient, fakeClient, renderApp } from "./support";

/** M2 · the host screens on a phone: one card rhythm, finger-sized text actions, and layouts that wrap instead of cutting words. */

/** react-native-web reads `documentElement.clientWidth` (0 in jsdom: the narrow layout unless a test widens it). */
const setWidth = (width: number): void => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  act(() => { window.dispatchEvent(new Event("resize")); });
};
const css = (testID: string): CSSStyleDeclaration => getComputedStyle(screen.getByTestId(testID));
const gift = (id: string, status: string) => ({ id, listId: "l", celebrationId: "c-1", title: id, price: { amountMinor: 10000, currency: "BOB" }, source: "CATALOGED", status, availability: "AVAILABLE", version: 0, createdAt: "2026-11-01T00:00:00Z" });
const giftsClient = (items: readonly unknown[]) => fakeClient({ ...baseHandlers(CELEBRATION), "GET /providers/geo": () => ({ country: "BO", items: [] }), "GET /gifts/celebrations/c-1/items": () => ({ items, partnerPriorityEnabled: true, nextCursor: null, closed: false }) }).client;

let renders = 0;
function CardProbe() {
  const styles = useStyles();
  const compact = useCompact();
  renders += 1;
  return <View testID="probe" style={styles.card}><Text testID="padding">{String(styles.card.padding)}</Text><Text testID="compact">{String(compact)}</Text></View>;
}

beforeEach(() => { resetSecureStore(); setWidth(390); });
afterEach(() => { cleanup(); setWidth(0); });

describe("M2 · ritmo de espaciado en teléfono", () => {
  it("una tarjeta lleva 20 px de relleno por debajo de 600 px y 32 px desde 600 px", () => {
    renderApp(<CardProbe />, fakeClient({}).client);
    expect(screen.getByTestId("padding").textContent).toBe("20");
    expect(screen.getByTestId("compact").textContent).toBe("true");
    setWidth(600);
    expect(screen.getByTestId("padding").textContent).toBe("32");
    expect(screen.getByTestId("compact").textContent).toBe("false");
    setWidth(599);
    expect(screen.getByTestId("padding").textContent).toBe("20");
  });

  it("redimensionar sin cruzar los 600 px no vuelve a pintar a quien usa la hoja; cruzarlos sí, una vez", () => {
    renderApp(<CardProbe />, fakeClient({}).client);
    const before = renders;
    for (const width of [391, 420, 480, 599]) setWidth(width);
    expect(renders).toBe(before);
    setWidth(1280);
    expect(renders).toBe(before + 1);
    setWidth(1024);
    expect(renders).toBe(before + 1);
  });

  it("una acción de texto («Enviar») ocupa al menos 44 × 44 aunque su palabra sea corta", () => {
    renderApp(<TextAction label="Enviar" onPress={vi.fn()} testID="send" />, fakeClient({}).client);
    expect(css("send").minWidth).toBe("44px");
    expect(css("send").minHeight).toBe("44px");
  });
});

describe("M2 · Regalos: las cifras no parten palabras", () => {
  it("cuatro cifras van de dos en dos en un teléfono y en una fila desde 600 px", async () => {
    renderApp(<GiftsScreen celebrationId="c-1" onNavigate={vi.fn()} />, giftsClient([gift("Copas", "AVAILABLE"), gift("Torta", "PROPOSED"), gift("Licuadora", "COMMITTED")]));
    await screen.findByTestId("gift-review");
    expect(css("gift-figures").flexWrap).toBe("wrap");
    for (const id of ["gift-count", "gift-available", "gift-reserved", "gift-review"]) expect(css(id).flexBasis).toBe("40%");
    setWidth(1280);
    for (const id of ["gift-count", "gift-review"]) expect(css(id).flexBasis).toBe("0px");
  });

  it("tres cifras siguen en una sola fila en un teléfono", async () => {
    renderApp(<GiftsScreen celebrationId="c-1" onNavigate={vi.fn()} />, giftsClient([gift("Copas", "AVAILABLE"), gift("Licuadora", "COMMITTED")]));
    await screen.findByTestId("gift-reserved");
    expect(screen.queryByTestId("gift-review")).toBeNull();
    for (const id of ["gift-count", "gift-available", "gift-reserved"]) expect(css(id).flexBasis).toBe("0px");
  });

  for (const [name, items] of [["con regalos", [gift("Copas", "AVAILABLE")]], ["sin regalos", []]] as const) {
    it(`${name}: cerrar la lista y quién ve quién reservó van en tarjetas propias, del mismo ancho que la lista`, async () => {
      renderApp(<GiftsScreen celebrationId="c-1" onNavigate={vi.fn()} />, giftsClient(items));
      await screen.findByTestId("gift-closure-card");
      for (const id of ["gift-closure-card", "gift-visibility-card"]) {
        expect(css(id).maxWidth).not.toBe("720px");
        expect(css(id).borderTopWidth).toBe("1px");
      }
    });
  }
});

describe("M2 · Invitados: filtros y filas en un teléfono", () => {
  it("los dos selectores comparten una fila (puerta e2e/gestion-filtros-layout) y una opción larga termina en «…», sin cortarse a media letra", async () => {
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z") });
    mock.addGuest({ name: "Ana Pérez", status: "CONFIRMED" });
    const { client } = contractClient(mock);
    renderApp(<GuestListScreen celebrationId={mock.celebrationId} onNavigate={vi.fn()} />, client);
    await screen.findByLabelText("Abrir a Ana Pérez");
    expect(css("guest-filters").flexDirection).toBe("row");
    expect(css("status-filter").textOverflow).toBe("ellipsis");
    expect(css("status-filter").whiteSpace).toBe("nowrap");
  });

  it("con pie, la respuesta y «Enviar» comparten una línea fuera del botón de la fila; en escritorio la respuesta sigue a la derecha del nombre", () => {
    renderApp(<GuestRow name="Ana Pérez" status="PENDING" label="Abrir a Ana Pérez" onPress={vi.fn()} footer={<TextAction label="Enviar" onPress={vi.fn()} testID="send" />} />, fakeClient({}).client);
    const meta = screen.getByTestId("guest-row-meta");
    expect(getComputedStyle(meta).flexDirection).toBe("row");
    expect(meta.textContent).toContain("Sin responder");
    expect(meta.textContent).toContain("Enviar");
    expect(screen.getByLabelText("Abrir a Ana Pérez").textContent).not.toContain("Sin responder");
    setWidth(1280);
    expect(screen.getByTestId("guest-row-meta").textContent).not.toContain("Sin responder");
    expect(screen.getByLabelText("Abrir a Ana Pérez").textContent).toContain("Sin responder");
  });
});

describe("M2 · Mi invitación y Publicar", () => {
  it("en el teléfono la parte abierta del editor es un bloque con borde que contiene sus campos", async () => {
    renderApp(<ContentEditorScreen section="general" celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient(baseHandlers()).client);
    const block = await screen.findByTestId("editor-open-part");
    expect(getComputedStyle(block).borderTopWidth).toBe("1px");
    expect(block.textContent).toContain("Nombre de la celebración");
  });

  it("la vista de WhatsApp ocupa el ancho disponible hasta 320 px, en vez de 320 px fijos", async () => {
    renderApp(<PublishScreen celebrationId="c-1" onNavigate={vi.fn()} />, fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/publish-check": () => ({ ready: true, missingFields: [], status: "DRAFT", version: 3 }), "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "POST /celebrations/c-1/publish": () => ({ ...CELEBRATION, status: "PUBLISHED" }) }).client);
    await screen.findByText("Tu celebración está lista para publicar.");
    fireEvent.click(screen.getByTestId("publish"));
    fireEvent.click(screen.getAllByText("Publicar celebración").at(-1) as HTMLElement);
    await waitFor(() => expect(screen.getByTestId("whatsapp-card")).toBeTruthy());
    expect(css("whatsapp-card").width).toBe("100%");
    expect(css("whatsapp-card").maxWidth).toBe("320px");
  });
});
