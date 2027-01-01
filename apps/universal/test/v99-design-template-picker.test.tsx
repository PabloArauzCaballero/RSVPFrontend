import { afterEach, describe, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { colors } from "@rsvp/design-tokens";
import { DesignTemplatePicker } from "../src/host/design-template-picker";
import { themeStore } from "../src/platform/theme";
import { CELEBRATION, fakeClient, renderApp, TEMPLATES, WEDDING } from "./support";

/** The colour the browser paints for a node: its own, or the one it inherits (React Native Web writes it as a class rule). */
function paintedColor(node: Element): string {
  return getComputedStyle(node).color;
}
const rgb = (hex: string): string => {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(value.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

afterEach(() => {
  cleanup();
  themeStore.setPreference("system");
});

describe("V99 · /diseno › «Elige tu plantilla» reads in dark mode (it was black text on the black canvas)", () => {
  it.each(["light", "dark"] as const)("in %s the title uses palette.text and the explanation palette.textMuted, the pairs `packages/design-tokens/src/contrast.test.ts` keeps at AA", async (scheme) => {
    themeStore.setPreference(scheme);
    const { client } = fakeClient({ "GET /media/templates": () => ({ items: TEMPLATES }) });
    renderApp(<DesignTemplatePicker celebration={{ ...CELEBRATION, templateId: null }} eventType={WEDDING} busy={false} failed={false} onPick={() => undefined} />, client);
    const palette = colors[scheme];
    const title = await screen.findByRole("heading", { name: "Elige tu plantilla" });
    const body = screen.getByText(/Elige una y mira cómo queda con tus datos/);
    expect(paintedColor(title)).toBe(rgb(palette.text));
    expect(paintedColor(body)).toBe(rgb(palette.textMuted));
  });
});
