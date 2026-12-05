import { describe, expect, it } from "vitest";
import { placeSearchArea } from "../src/place-search";

/** V11 · Where a venue search looks first (decision 3 of 04-12: the event's city, then its country, other countries only when empty). */
describe("placeSearchArea", () => {
  it("the celebration's own city wins: the city it names or the city in the address of the place already marked", () => {
    expect(placeSearchArea({ city: "Santa Cruz de la Sierra" }, { country: "BO", city: "La Paz" })).toEqual({ country: "BO", city: "santa-cruz" });
    expect(placeSearchArea({ locations: { main: { address: "Av. Mutualista, Santa Cruz de la Sierra, Bolivia" } } }, null)).toEqual({ country: "BO", city: "santa-cruz" });
  });

  it("without one, the host's city when the host lives in Bolivia, and the profile's country", () => {
    expect(placeSearchArea({}, { country: "BO", city: "Cochabamba" })).toEqual({ country: "BO", city: "cochabamba" });
    expect(placeSearchArea(undefined, { country: "PE", city: "Cochabamba" })).toEqual({ country: "PE" });
    expect(placeSearchArea(undefined, { country: "bo", city: "Una ciudad que no está" })).toEqual({ country: "BO" });
  });

  it("nothing known sends nothing: the backend searches Bolivia first", () => {
    expect(placeSearchArea(undefined, undefined)).toEqual({});
    expect(placeSearchArea({}, { country: null, city: null })).toEqual({});
  });
});
