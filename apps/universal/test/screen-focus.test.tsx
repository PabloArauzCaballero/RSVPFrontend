import { useEffect, useState } from "react";
import { act, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Text } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestNavigation, TestRoute } from "expo-router";
import { useScreenActive } from "@rsvp/query-hooks";
import { lazyScreen } from "../src/platform/lazy-screen";
import { ScreenFocusGate, SLEEP_AFTER_MS } from "../src/platform/screen-focus";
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

describe("AN-3 · a screen behind the current one stops drawing", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  /** Draws the store's value and counts how many times it drew. Its own state stands for a form. */
  const world = () => {
    const listeners = new Set<(value: number) => void>();
    const drawn = { times: 0, unmounts: 0 };
    function Form() {
      const [value, setValue] = useState(0);
      const [typed] = useState(() => `form-${Math.random()}`);
      useEffect(() => { listeners.add(setValue); return () => { listeners.delete(setValue); drawn.unmounts += 1; }; }, []);
      drawn.times += 1;
      return <Text testID="form">{`${typed}:${value}`}</Text>;
    }
    return { Form, drawn, send: (value: number) => act(() => { listeners.forEach((listener) => listener(value)); }) };
  };

  it("draws none of the data that arrives while it is hidden, and all of it at once when it comes back, with its form as it was", () => {
    const navigation = createTestNavigation(true);
    const { Form, drawn, send } = world();
    render(<TestRoute navigation={navigation}><ScreenFocusGate><Form /></ScreenFocusGate></TestRoute>);
    const typed = screen.getByTestId("form").textContent?.split(":")[0];
    act(() => { navigation.setFocused(false); });
    act(() => { vi.advanceTimersByTime(SLEEP_AFTER_MS); });
    const before = drawn.times;
    for (let value = 1; value <= 20; value += 1) send(value);
    expect(drawn.times).toBe(before);
    act(() => { navigation.setFocused(true); });
    expect(screen.getByTestId("form").textContent).toBe(`${typed}:20`);
    expect(drawn.times - before).toBeLessThanOrEqual(2);
    expect(drawn.unmounts).toBe(0);
  });

  it("lets a sheet that was closing finish: it sleeps only after the delay, and not at all if the person comes right back", () => {
    const navigation = createTestNavigation(true);
    const { Form, drawn, send } = world();
    render(<TestRoute navigation={navigation}><ScreenFocusGate><Form /></ScreenFocusGate></TestRoute>);
    act(() => { navigation.setFocused(false); });
    act(() => { vi.advanceTimersByTime(SLEEP_AFTER_MS - 1); });
    const before = drawn.times;
    send(1);
    expect(drawn.times).toBeGreaterThan(before);
    act(() => { navigation.setFocused(true); });
    act(() => { vi.advanceTimersByTime(SLEEP_AFTER_MS * 2); });
    send(2);
    expect(screen.getByTestId("form").textContent).toContain(":2");
  });

  it("waits for what is being saved: the form draws the answer before it sleeps, so it never keeps saying «sin guardar»", async () => {
    const navigation = createTestNavigation(true);
    const { Form, drawn, send } = world();
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><TestRoute navigation={navigation}><ScreenFocusGate><Form /></ScreenFocusGate></TestRoute></QueryClientProvider>);
    let answer: (value: string) => void = () => undefined;
    const saving = client.getMutationCache().build(client, { mutationFn: () => new Promise<string>((resolve) => { answer = resolve; }) });
    let done: Promise<unknown> = Promise.resolve();
    await act(async () => { done = saving.execute(undefined); await vi.advanceTimersByTimeAsync(1); });
    act(() => { navigation.setFocused(false); });
    act(() => { vi.advanceTimersByTime(SLEEP_AFTER_MS * 4); });
    send(7);
    expect(screen.getByTestId("form").textContent).toContain(":7");
    await act(async () => { answer("ok"); await done; await vi.advanceTimersByTimeAsync(SLEEP_AFTER_MS); });
    const before = drawn.times;
    send(8);
    expect(drawn.times).toBe(before);
  });
});
