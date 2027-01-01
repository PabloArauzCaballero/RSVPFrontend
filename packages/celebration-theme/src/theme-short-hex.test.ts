import { describe, expect, it } from "vitest";
import { FALLBACK_TEMPLATE, accentFill, contrastRatio, inkOnAccent, paletteFor, themeFromTemplate } from "./theme";

// V88-b (catálogo, revisión de FE #294): the contract accepts `#RGB` in `Theme.palette`, but the theme engine read six digits only,
// so `#FFF` counted as black: a white accent got white ink on the cover band and the reply button.
describe("V88-b · the theme engine reads the short form of a colour as the contract allows it", () => {
  it("measures #RGB the same as its #RRGGBB form", () => {
    expect(contrastRatio("#FFF", "#000000")).toBe(21);
    expect(contrastRatio("#fff", "#000")).toBe(21);
    expect(contrastRatio("#FFF", "#FFFFFF")).toBe(1);
    expect(contrastRatio("#7A5", "#FFFFFF")).toBeCloseTo(contrastRatio("#77AA55", "#FFFFFF"), 10);
  });

  it("puts dark ink on a white accent written as #FFF", () => {
    const ink = inkOnAccent({ surface: "#FFF", canvas: "#FFF", text: "#111", accent: "#FFF" });
    expect(ink).toBe("#111");
    expect(contrastRatio(ink, "#FFF")).toBeGreaterThanOrEqual(4.5);
  });

  it("gives a template with a short accent the same fill and ink as the long one, light and dark", () => {
    const template = (accent: string) => ({ ...FALLBACK_TEMPLATE, theme: { ...FALLBACK_TEMPLATE.theme, palette: { ...FALLBACK_TEMPLATE.theme.palette, accent } } });
    const short = themeFromTemplate(template("#FC0"), []);
    const long = themeFromTemplate(template("#FFCC00"), []);
    for (const scheme of ["light", "dark"] as const) {
      expect(accentFill(short, scheme).ink).toBe(accentFill(long, scheme).ink);
      expect(paletteFor(short, scheme).accent.toUpperCase()).toBe(scheme === "light" ? "#FC0" : paletteFor(long, scheme).accent);
    }
  });

  it("still ignores what is not a colour (no crash, lowest luminance)", () => {
    expect(contrastRatio("not-a-colour", "#FFFFFF")).toBe(21);
    expect(contrastRatio("#GGG", "#000")).toBe(1);
  });
});
