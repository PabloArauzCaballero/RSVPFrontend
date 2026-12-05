import { ApiError, searchMapPlaces, type ApiClient, type PlaceSearchArea } from '@rsvp/api-client';
import { useQuery } from '@tanstack/react-query';
import { PROVIDER_CITIES } from './provider/directory.js';
import { celebrationCityHint } from './provider/marketplace.js';

/** The service caches for 30 days; this only avoids asking twice while the field is open. */
const CACHE_MS = 15 * 60 * 1000;

/** Why a search failed, for the field's message: busy (429), off or down (503) or anything else. */
export type PlaceSearchFailure = 'busy' | 'off' | 'error';
export function placeSearchFailure(error: unknown): PlaceSearchFailure {
  if (error instanceof ApiError) return error.status === 429 ? 'busy' : error.status === 503 ? 'off' : 'error';
  return 'error';
}

/** The catalogue of cities (`GET /providers/geo`) is Bolivia's: a city slug only narrows a search inside Bolivia. */
const CATALOGUE_COUNTRY = 'BO';

/**
 * V11 · Where a venue search looks first. The celebration's own city wins: the city its content names, or the city in the address of the
 * place already marked (`celebrationCityHint`). Without one, the city of the host's profile, when the host lives in Bolivia. The country is
 * Bolivia for a city of the catalogue, otherwise the profile's; with nothing known the backend searches Bolivia first.
 */
export function placeSearchArea(content: Readonly<Record<string, unknown>> | undefined, profile?: { readonly country?: string | null; readonly city?: string | null } | null): PlaceSearchArea {
  const own = celebrationCityHint(content, PROVIDER_CITIES);
  if (own) return { country: CATALOGUE_COUNTRY, city: own };
  const country = profile?.country?.trim().toUpperCase() || undefined;
  const lives = country === undefined || country === CATALOGUE_COUNTRY ? celebrationCityHint(profile?.city ? { city: profile.city } : undefined, PROVIDER_CITIES) : undefined;
  return { ...(country ? { country } : lives ? { country: CATALOGUE_COUNTRY } : {}), ...(lives ? { city: lives } : {}) };
}

/** Runs only for a query the host submitted: the field sets `query` on «Buscar», never while typing (OSMF policy: no autocomplete). */
export function usePlaceSearch(client: ApiClient, query: string, locale: string, area?: PlaceSearchArea) {
  const country = area?.country ?? null;
  const city = area?.city ?? null;
  return useQuery({
    // The same words in another city are another search.
    queryKey: ['place-search', locale, country, city, query],
    queryFn: ({ signal }) => searchMapPlaces(client, query, locale, signal, { ...(country ? { country } : {}), ...(city ? { city } : {}) }),
    enabled: Boolean(query),
    staleTime: CACHE_MS,
    gcTime: CACHE_MS,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
