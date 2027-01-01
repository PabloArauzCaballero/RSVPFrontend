import { PROVIDER_CATEGORIES, PROVIDER_CITIES, searchProviders } from "./providers";

const BATCH = 8;

/**
 * The long-tail pages /proveedores/{categoria}/{ciudad}: the same rule as their metadata (app/proveedores/[categoria]/[ciudad]/page.tsx),
 * which is `noindex` when the catalogue answered and found no verified provider; when it did not answer, the combination is left out for this regeneration. One search per combination (cached by the data cache).
 */
export async function indexableCategoryCities(): Promise<readonly { readonly category: (typeof PROVIDER_CATEGORIES)[number]; readonly city: (typeof PROVIDER_CITIES)[number] }[]> {
  const combinations = PROVIDER_CATEGORIES.flatMap((category) => PROVIDER_CITIES.map((city) => ({ category, city })));
  const kept: typeof combinations = [];
  // In batches: ~99 searches at once would flood the gateway every time the sitemap regenerates.
  for (let start = 0; start < combinations.length; start += BATCH) {
    const batch = combinations.slice(start, start + BATCH);
    const pages = await Promise.all(batch.map(({ category, city }) => searchProviders({ category: category.code, city: city.slug, verifiedOnly: true })));
    // A catalogue that cannot answer leaves the combination out (the sitemap is cached, so listing all of them would freeze every empty page in it
    // until the next regeneration); once it answers again, the next regeneration lists the ones with results.
    batch.forEach((combination, index) => { const page = pages[index]; if (page?.available && page.items.length > 0) kept.push(combination); });
  }
  return kept;
}
