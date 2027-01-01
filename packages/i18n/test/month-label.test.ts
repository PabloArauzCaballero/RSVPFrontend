import { describe, expect, it } from "vitest";
import { monthLabel, monthPhrase } from "../src/format/index.js";

/** V74-b · one month title (and one in-sentence form) for the portal, the app's public agenda and the web's public agenda. */
describe("monthLabel", () => {
  it("raises only the first letter, in the three languages", () => {
    expect(monthLabel("2026-11", "es-BO")).toBe("Noviembre de 2026");
    expect(monthLabel("2026-11", "en-US")).toBe("November 2026");
    expect(monthLabel("2026-11", "pt-BR")).toBe("Novembro de 2026");
  });

  it("keeps the month as Intl writes it inside a sentence («para febrero de 2027»)", () => {
    expect(monthPhrase("2027-02", "es-BO")).toBe("febrero de 2027");
    expect(monthPhrase("2027-02", "en-US")).toBe("February 2027");
  });

  it("returns what it got when the value is not YYYY-MM", () => {
    expect(monthLabel("2026-1", "es-BO")).toBe("2026-1");
    expect(monthPhrase("2026-1", "es-BO")).toBe("2026-1");
  });
});
