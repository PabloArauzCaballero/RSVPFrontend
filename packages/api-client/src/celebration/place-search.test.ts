import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../errors.js";
import type { ApiClient } from "../types.js";
import { searchMapPlaces } from "./place-search.js";

const client = (request: ApiClient["request"]): ApiClient => ({ request } as ApiClient);

describe("place search through the backend", () => {
  it("asks the authenticated search of the service (never Nominatim) and keeps only valid places", async () => {
    const request = vi.fn().mockResolvedValue({
      attribution: "© OpenStreetMap contributors",
      items: [
        null,
        { id: "node/1", name: "Floresta", label: "Floresta, Santa Cruz", lat: -17.8, lng: -63.2, osmType: "node", osmId: 1 },
        { id: "x", name: "Roto", label: "Roto", lat: null, lng: -63.2 },
        { id: "y", name: "Fuera", label: "Fuera", lat: -17.8, lng: 181 },
        { id: "way/9", name: "Calle", label: "Calle, La Paz", lat: -16.5, lng: -68.1, osmType: "planet", osmId: 9 }
      ]
    });
    const signal = new AbortController().signal;
    const found = await searchMapPlaces(client(request as ApiClient["request"]), "Floresta & zona", "es-BO", signal);
    expect(found.places).toEqual([
      { id: "node/1", name: "Floresta", label: "Floresta, Santa Cruz", point: { lat: -17.8, lng: -63.2 }, osm: { type: "node", id: 1 } },
      { id: "way/9", name: "Calle", label: "Calle, La Paz", point: { lat: -16.5, lng: -68.1 } }
    ]);
    expect(found.attribution).toBe("© OpenStreetMap contributors");
    const [path, options] = request.mock.calls[0] ?? [];
    expect(String(path).startsWith("/providers/geo/search?")).toBe(true);
    const params = new URL(`https://x${path}`).searchParams;
    expect(params.get("q")).toBe("Floresta & zona");
    expect(params.get("lang")).toBe("es-BO");
    expect(options.signal).toBe(signal);
  });

  it("sends the language the backend accepts and tolerates an empty or odd body", async () => {
    const request = vi.fn().mockResolvedValue({});
    expect((await searchMapPlaces(client(request as ApiClient["request"]), "abc", "fr-FR")).places).toEqual([]);
    expect(new URL(`https://x${request.mock.calls[0]?.[0]}`).searchParams.get("lang")).toBe("es-BO");
    await searchMapPlaces(client(request as ApiClient["request"]), "abc", "en-US");
    expect(new URL(`https://x${request.mock.calls[1]?.[0]}`).searchParams.get("lang")).toBe("en-US");
  });

  it("keeps the backend's failures (429 busy, 503 off) for the field to explain", async () => {
    const failure = new ApiError(503, "c1", { code: "GEOCODING_UNAVAILABLE", title: "off" } as never);
    await expect(searchMapPlaces(client(vi.fn().mockRejectedValue(failure) as ApiClient["request"]), "Floresta", "es-BO")).rejects.toBe(failure);
  });

  it("V11: sends the celebration's country and city so the backend looks there first, and never a value the contract would refuse", async () => {
    const request = vi.fn().mockResolvedValue({ items: [] });
    const api = client(request as ApiClient["request"]);
    const params = (index: number) => new URL(`https://x${request.mock.calls[index]?.[0]}`).searchParams;
    await searchMapPlaces(api, "Av. Mutualista", "es-BO", undefined, { country: "BO", city: "santa-cruz" });
    expect([params(0).get("country"), params(0).get("city")]).toEqual(["BO", "santa-cruz"]);
    await searchMapPlaces(api, "Av. Mutualista", "es-BO", undefined, { country: "bo" });
    expect([params(1).get("country"), params(1).has("city")]).toEqual(["BO", false]);
    await searchMapPlaces(api, "Av. Mutualista", "es-BO", undefined, { country: "Bolivia", city: "Santa Cruz" });
    expect([params(2).has("country"), params(2).has("city")]).toEqual([false, false]);
    await searchMapPlaces(api, "Av. Mutualista", "es-BO");
    expect([...params(3).keys()]).toEqual(["q", "lang"]);
  });

  it("V11: a provider-catalog before 3.18.0 refuses country and city (422 naming them): the search is asked once more without them", async () => {
    const older = new ApiError(422, "c2", { code: "INVALID_QUERY", title: "Unknown query parameters: country, city.", status: 422, details: { parameters: ["country", "city"] } });
    const request = vi.fn().mockRejectedValueOnce(older).mockResolvedValueOnce({ items: [{ id: "way/1", name: "Avenida Mutualista", label: "Avenida Mutualista, Santa Cruz", lat: -17.76, lng: -63.16 }] });
    const found = await searchMapPlaces(client(request as ApiClient["request"]), "Av. Mutualista", "es-BO", undefined, { country: "BO", city: "santa-cruz" });
    expect(found.places.map((place) => place.id)).toEqual(["way/1"]);
    expect(request).toHaveBeenCalledTimes(2);
    expect([...new URL(`https://x${request.mock.calls[1]?.[0]}`).searchParams.keys()]).toEqual(["q", "lang"]);
  });

  it("V11: any other 422, or a 422 naming other parameters, is not retried; a search without area is never retried", async () => {
    const otherParameter = new ApiError(422, "c3", { code: "INVALID_QUERY", title: "x", status: 422, details: { parameters: ["country", "zona"] } });
    const shortQuery = new ApiError(422, "c4", { code: "INVALID_QUERY", title: "q must be 3 to 200 characters.", status: 422 });
    const otherCode = new ApiError(422, "c5", { code: "VALIDATION_FAILED", title: "x", status: 422, details: { parameters: ["city"] } });
    for (const failure of [otherParameter, shortQuery, otherCode]) {
      const request = vi.fn().mockRejectedValue(failure);
      await expect(searchMapPlaces(client(request as ApiClient["request"]), "Av. Mutualista", "es-BO", undefined, { country: "BO", city: "santa-cruz" })).rejects.toBe(failure);
      expect(request).toHaveBeenCalledTimes(1);
    }
    const older = new ApiError(422, "c6", { code: "INVALID_QUERY", title: "x", status: 422, details: { parameters: ["country"] } });
    const plain = vi.fn().mockRejectedValue(older);
    await expect(searchMapPlaces(client(plain as ApiClient["request"]), "Av. Mutualista", "es-BO")).rejects.toBe(older);
    expect(plain).toHaveBeenCalledTimes(1);
    const twice = vi.fn().mockRejectedValue(older);
    await expect(searchMapPlaces(client(twice as ApiClient["request"]), "Av. Mutualista", "es-BO", undefined, { country: "BO" })).rejects.toBe(older);
    expect(twice).toHaveBeenCalledTimes(2);
  });
});
