import { act, cleanup, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COMPACT_BELOW, useCompact, useStyles } from "../src/host/ui";
import { TextAction } from "../src/host/guests/parts";
import { fakeClient, renderApp } from "./support";

/** M2 · one spacing rhythm for the host screens on a phone: cards tighten below 600 px, and a text action is never narrower than a finger. */

/** react-native-web reads `documentElement.clientWidth` (0 in jsdom: the narrow layout unless a test widens it). */
const setWidth = (width: number): void => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  act(() => { window.dispatchEvent(new Event("resize")); });
};

function CardProbe() {
  const styles = useStyles();
  const compact = useCompact();
  return <View testID="probe" style={styles.card}><Text testID="padding">{String(styles.card.padding)}</Text><Text testID="compact">{String(compact)}</Text></View>;
}

describe("M2 · ritmo de espaciado en teléfono", () => {
  afterEach(() => { cleanup(); setWidth(0); });

  it("una tarjeta lleva 20 px de relleno en un teléfono y 32 px desde 600 px", () => {
    expect(COMPACT_BELOW).toBe(600);
    setWidth(390);
    renderApp(<CardProbe />, fakeClient({}).client);
    expect(screen.getByTestId("padding").textContent).toBe("20");
    expect(screen.getByTestId("compact").textContent).toBe("true");
    setWidth(1280);
    expect(screen.getByTestId("padding").textContent).toBe("32");
    expect(screen.getByTestId("compact").textContent).toBe("false");
    setWidth(599);
    expect(screen.getByTestId("padding").textContent).toBe("20");
  });

  it("una acción de texto («Enviar») ocupa al menos 44 × 44 aunque su palabra sea corta", () => {
    setWidth(390);
    renderApp(<TextAction label="Enviar" onPress={vi.fn()} testID="send" />, fakeClient({}).client);
    const style = getComputedStyle(screen.getByTestId("send"));
    expect(style.minWidth).toBe("44px");
    expect(style.minHeight).toBe("44px");
  });
});
