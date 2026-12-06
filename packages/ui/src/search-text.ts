/** Lower-cases and strips accents so "Cochabamba", "cochabamba" and "COCHABAMBÁ" match each other. */
export const normalizeSearch = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Options keep their order; `pinned` ones (e.g. "Otra ciudad") always stay, whatever the query. `keywords` are matched too (a country's code). */
export function filterBySearch<T extends { label: string; pinned?: boolean; keywords?: string }>(options: readonly T[], query: string): T[] {
  const needle = normalizeSearch(query);
  if (!needle) return [...options];
  return options.filter((option) => option.pinned || normalizeSearch(option.label).includes(needle) || (option.keywords !== undefined && normalizeSearch(option.keywords).includes(needle)));
}
