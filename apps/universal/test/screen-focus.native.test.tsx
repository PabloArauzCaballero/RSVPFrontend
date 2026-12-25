import { useEffect, useState } from "react";
import { act, render } from "@testing-library/react";
import { Platform, Text } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScreenFocusGate, SLEEP_AFTER_MS } from "../src/platform/screen-focus";
import { TestRoute, type TestNavigation } from "./stubs/expo-router";

/**
 * AN-3 on a phone: the screen right under the front stays drawn, because the edge swipe uncovers it before the navigator says it is back.
 * It renders with react-native-web and a stack written here: the rule is checked, not iOS.
 */
function stack(keys: readonly string[]) {
  let index = 0;
  const listeners = new Map<string, Set<() => void>>();
  const emit = (name: string) => listeners.get(name)?.forEach((listener) => listener());
  const navigationOf = (own: number): TestNavigation => ({
    isFocused: () => index === own,
    getState: () => ({ index, routes: keys.slice(0, index + 1).map((key) => ({ key })) }),
    addListener: (event: string, listener: () => void) => { const name = event === "state" ? event : `${event}-${own}`; const set = listeners.get(name) ?? new Set(); listeners.set(name, set.add(listener)); return () => { set.delete(listener); }; }
  }) as unknown as TestNavigation;
  return { navigationOf, go: (next: number) => { const before = index; index = next; emit(`blur-${before}`); emit(`focus-${next}`); emit("state"); } };
}

describe("ScreenFocusGate on iOS and Android", () => {
  const os = Platform.OS;
  beforeEach(() => { vi.useFakeTimers(); Platform.OS = "ios"; });
  afterEach(() => { Platform.OS = os; vi.useRealTimers(); });

  it("keeps the previous screen awake for the back swipe and puts to sleep the ones further back", () => {
    const { navigationOf, go } = stack(["inicio", "invitados", "regalos"]);
    let draw: (value: number) => void = () => undefined;
    let times = 0;
    function Probe() { const [value, setValue] = useState(0); useEffect(() => { draw = setValue; }, []); times += 1; return <Text>{value}</Text>; }
    const [home] = [navigationOf(0)];
    render(<TestRoute navigation={home}><ScreenFocusGate><Probe /></ScreenFocusGate></TestRoute>);
    act(() => { go(1); });
    act(() => { vi.advanceTimersByTime(SLEEP_AFTER_MS * 2); });
    let before = times;
    act(() => { draw(1); });
    expect(times).toBe(before + 1);
    act(() => { go(2); });
    act(() => { vi.advanceTimersByTime(SLEEP_AFTER_MS * 2); });
    before = times;
    act(() => { draw(2); });
    expect(times).toBe(before);
    act(() => { go(1); });
    expect(times).toBeGreaterThan(before);
  });
});
