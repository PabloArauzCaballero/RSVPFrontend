import { act, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreenActivityProvider } from "@rsvp/query-hooks";
import { scrollTick } from "../src/platform/scroll-ticks";
import { WindowedRows } from "../src/platform/windowed-rows";

/** AN-3 · leaving a long list drew it whole: a hidden screen measures 0 at 0, which reads as «at the top of the screen». */
const items = Array.from({ length: 100 }, (_unused, index) => `row-${index}`);
const list = (active: boolean) => <ScreenActivityProvider active={active}><WindowedRows items={items} keyOf={(item) => item} rowHeight={100} renderRow={(item) => <Text key={item} testID="row">{item}</Text>} /></ScreenActivityProvider>;
const tick = () => act(async () => { scrollTick(); await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))); });
/** Each stretch of ten rows is 1000 px tall; the window is 768. */
const boxes = (hidden: () => boolean) => vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function box(this: HTMLElement) {
  const place = [...document.querySelectorAll("[data-testid^='rows-']")].indexOf(this);
  return (hidden() || place < 0 ? { top: 0, height: 0 } : { top: place * 1000, height: 1000 }) as DOMRect;
});

describe("WindowedRows on a screen that was left", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("keeps the few rows it had instead of drawing the hundred", async () => {
    let hidden = false;
    boxes(() => hidden);
    const view = render(list(true));
    await tick();
    const shown = screen.getAllByTestId("row").length;
    expect(shown).toBeLessThan(60);
    hidden = true;
    view.rerender(list(false));
    await tick();
    expect(screen.getAllByTestId("row")).toHaveLength(shown);
  });

  it("also when the browser hides it before the screen knows", async () => {
    let hidden = false;
    boxes(() => hidden);
    (HTMLElement.prototype as unknown as { checkVisibility?: () => boolean }).checkVisibility = () => !hidden;
    render(list(true));
    await tick();
    const shown = screen.getAllByTestId("row").length;
    hidden = true;
    await tick();
    expect(screen.getAllByTestId("row")).toHaveLength(shown);
    delete (HTMLElement.prototype as unknown as { checkVisibility?: () => boolean }).checkVisibility;
  });
});
