import { afterEach, describe, expect, it, vi } from "vitest";
import { timeZoneName } from "../src/format/index.js";

/** V25 · one readable zone name for every surface, in the three guest languages, never the IANA id. */
describe("timeZoneName", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("names La Paz in es-BO, en-US and pt-BR", () => {
    expect(timeZoneName("America/La_Paz", "es-BO")).toBe("hora de Bolivia");
    expect(timeZoneName("America/La_Paz", "en-US")).toBe("Bolivia Time");
    expect(timeZoneName("America/La_Paz", "pt-BR")).toBe("Horário da Bolívia");
  });

  it("uses the all-year name, not the seasonal one, for zones with daylight saving", () => {
    expect(timeZoneName("Europe/Madrid", "es-BO")).toBe("hora de Europa central");
    expect(timeZoneName("Europe/Madrid", "en-US")).toBe("Central European Time");
    expect(timeZoneName("Europe/Madrid", "pt-BR")).toBe("Horário da Europa Central");
  });

  it("falls back to the long name when the runtime rejects longGeneric (Hermes)", () => {
    const Real = Intl.DateTimeFormat;
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(((locale: string, options: Intl.DateTimeFormatOptions) => {
      if (options.timeZoneName === "longGeneric") throw new RangeError("Invalid timeZoneName");
      return new Real(locale, options);
    }) as unknown as typeof Intl.DateTimeFormat);
    expect(timeZoneName("America/La_Paz", "es-BO")).toBe("hora de Bolivia");
    expect(timeZoneName("America/La_Paz", "en-US")).toBe("Bolivia Time");
    expect(timeZoneName("America/La_Paz", "pt-BR")).toBe("Horário da Bolívia");
  });

  it("returns the id only when the zone cannot be named", () => {
    expect(timeZoneName("Not/AZone", "es-BO")).toBe("Not/AZone");
  });
});
