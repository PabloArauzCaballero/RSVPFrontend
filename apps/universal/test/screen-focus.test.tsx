import { act, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { createTestNavigation, TestRoute } from "expo-router";
import { useScreenActive } from "@rsvp/query-hooks";
import { lazyScreen } from "../src/platform/lazy-screen";
import { ScreenFocusGate } from "../src/platform/screen-focus";
import { fakeClient, renderApp } from "./support";

function Probe() { return <Text testID="probe">{useScreenActive() ? "active" : "inactive"}</Text>; }
const text = () => screen.getByTestId("probe").textContent;

describe("M1 · a screen the stack keeps behind the current one is not active (no polling)", () => {
  it("follows the navigator's focus and blur", () => {
    const navigation = createTestNavigation(true);
    render(<TestRoute navigation={navigation}><ScreenFocusGate><Probe /></ScreenFocusGate></TestRoute>);
    expect(text()).toBe("active");
    act(() => { navigation.setFocused(false); });
    expect(text()).toBe("inactive");
    act(() => { navigation.setFocused(true); });
    expect(text()).toBe("active");
  });

  it("starts inactive when the route mounts already covered", () => {
    render(<TestRoute navigation={createTestNavigation(false)}><ScreenFocusGate><Probe /></ScreenFocusGate></TestRoute>);
    expect(text()).toBe("inactive");
  });

  it("applies to every route loaded with lazyScreen", async () => {
    const navigation = createTestNavigation(true);
    const Route = lazyScreen(async () => ({ Screen: Probe }), (zone) => zone.Screen);
    renderApp(<TestRoute navigation={navigation}><Route /></TestRoute>, fakeClient({}).client);
    expect(await screen.findByTestId("probe")).toBeTruthy();
    expect(text()).toBe("active");
    act(() => { navigation.setFocused(false); });
    expect(text()).toBe("inactive");
  });
});
