import { describe, expect, it } from "vitest";
import { celebrationCityHint } from "../src/host/gifts/assistant/city";

const cities = [
  { slug: "santa-cruz", name: "Santa Cruz de la Sierra", department: "Santa Cruz", departmentCode: "SC" },
  { slug: "la-paz", name: "La Paz", department: "La Paz", departmentCode: "LP" },
  { slug: "el-alto", name: "El Alto", department: "La Paz", departmentCode: "LP" }
];

describe("R4 · the delivery city that starts the assistant", () => {
  it("matches by slug or by the whole name, ignoring accents and case, and drops only the known «de la Sierra» tail", () => {
    expect(celebrationCityHint({ citySlug: "la-paz" }, cities)).toBe("la-paz");
    expect(celebrationCityHint({ city: "LA PAZ" }, cities)).toBe("la-paz");
    expect(celebrationCityHint({ city: "Santa Cruz" }, cities)).toBe("santa-cruz");
    expect(celebrationCityHint({ city: "Santa Cruz de la Sierra" }, cities)).toBe("santa-cruz");
    expect(celebrationCityHint({ venueCity: "el alto" }, cities)).toBe("el-alto");
  });
  it("a lone article is not a city: «la» and «el» do not pick La Paz or El Alto, and a free-text venue is never guessed", () => {
    expect(celebrationCityHint({ city: "la" }, cities)).toBe("");
    expect(celebrationCityHint({ city: "el" }, cities)).toBe("");
    expect(celebrationCityHint({ city: "Santa" }, cities)).toBe("");
    expect(celebrationCityHint({ venue: "Salón La Paz" }, cities)).toBe("");
    expect(celebrationCityHint({}, cities)).toBe("");
  });
  it("F4: the city the host marked with the venue is not asked again; only a whole address segment counts", () => {
    const at = (address: string) => ({ locations: { main: { lat: -16.5, lng: -68.1, address, source: "search" } } });
    expect(celebrationCityHint(at("Calle 21, Calacoto, La Paz, Bolivia"), cities)).toBe("la-paz");
    expect(celebrationCityHint(at("Av. Banzer, Santa Cruz de la Sierra, Bolivia"), cities)).toBe("santa-cruz");
    expect(celebrationCityHint(at("Ceja, El Alto, La Paz, Bolivia"), cities)).toBe("el-alto");
    expect(celebrationCityHint(at("Salón La Paz 123"), cities)).toBe("");
    expect(celebrationCityHint(at("Calle sin ciudad, Bolivia"), cities)).toBe("");
    expect(celebrationCityHint({ city: "el alto", ...at("Calacoto, La Paz") }, cities)).toBe("el-alto");
  });
});
