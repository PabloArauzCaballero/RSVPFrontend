import { ApiError } from "../errors.js";
import type { ApiClient } from "../types.js";

/**
 * Place search for the host's venue (MAP-03). It goes through the backend (`GET /providers/geo/search`), never straight to
 * Nominatim: the backend keeps the one-request-per-second budget of the whole app, caches, identifies us and can switch the
 * search off without publishing the apps. Call it only for a query the host explicitly submitted (never while typing).
 */
export interface MapPlace {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly point: { readonly lat: number; readonly lng: number };
  readonly osm?: { readonly type: "node" | "way" | "relation"; readonly id: number };
}

export interface MapPlaceSearch { readonly places: readonly MapPlace[]; readonly attribution: string }

/**
 * V11 · Where the search looks first: the celebration's country (ISO 3166-1 alpha-2) and city (a slug of `GET /providers/geo`). The
 * backend asks the city, then the country, and the rest of the world only when neither gave a place (provider-catalog 3.18.0).
 */
export interface PlaceSearchArea { readonly country?: string | undefined; readonly city?: string | undefined }

const COUNTRY = /^[A-Z]{2}$/;
const CITY = /^[a-z0-9][a-z0-9-]{0,79}$/;

const MAX_RESULTS = 5;

function toPlace(entry: unknown): MapPlace[] {
  if (!entry || typeof entry !== "object") return [];
  const row = entry as Record<string, unknown>;
  const { id, name, label, lat, lng, osmType, osmId } = row;
  if (typeof id !== "string" || typeof name !== "string" || typeof label !== "string" || !name || !label) return [];
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
  const kind = (["node", "way", "relation"] as const).find((candidate) => candidate === osmType);
  const osm = kind && typeof osmId === "number" && Number.isSafeInteger(osmId) && osmId > 0 ? { type: kind, id: osmId } : undefined;
  return [{ id, name, label, point: { lat, lng }, ...(osm ? { osm } : {}) }];
}

/** The search parameters a provider-catalog older than 3.18.0 does not know (it answers 422 `INVALID_QUERY` naming them). */
const AREA_PARAMETERS = ["country", "city"] as const;

/**
 * V11 · A provider-catalog before 3.18.0 refuses `country` and `city` with 422 `INVALID_QUERY` and lists them in `details.parameters`.
 * An installed app cannot be rolled back with the backend, so that answer (and only that one) means «search without the area».
 */
function refusesArea(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 422 || error.problem?.code !== "INVALID_QUERY") return false;
  const details = error.problem["details"];
  const named = details && typeof details === "object" ? (details as { parameters?: unknown }).parameters : undefined;
  return Array.isArray(named) && named.length > 0 && named.every((name) => (AREA_PARAMETERS as readonly unknown[]).includes(name));
}

export async function searchMapPlaces(client: ApiClient, query: string, locale: string, signal?: AbortSignal, area?: PlaceSearchArea): Promise<MapPlaceSearch> {
  const params = new URLSearchParams({ q: query, lang: locale === "en-US" ? "en-US" : "es-BO" });
  // Only values the contract accepts are sent: anything else would be a 422 for the whole search.
  const country = area?.country?.toUpperCase();
  if (country && COUNTRY.test(country)) params.set("country", country);
  if (area?.city && CITY.test(area.city)) params.set("city", area.city);
  const ask = (search: URLSearchParams) => client.request<{ readonly items?: unknown; readonly attribution?: unknown }>(`/providers/geo/search?${search}`, { ...(signal ? { signal } : {}) });
  let body: Awaited<ReturnType<typeof ask>>;
  try {
    body = await ask(params);
  } catch (error) {
    if (!AREA_PARAMETERS.some((name) => params.has(name)) || !refusesArea(error)) throw error;
    // Once, without the area: the older backend searches with its Bolivia bias, as before V11.
    for (const name of AREA_PARAMETERS) params.delete(name);
    body = await ask(params);
  }
  const items = Array.isArray(body?.items) ? body.items.slice(0, MAX_RESULTS).flatMap(toPlace) : [];
  return { places: items, attribution: typeof body?.attribution === "string" && body.attribution ? body.attribution : "© OpenStreetMap contributors" };
}
