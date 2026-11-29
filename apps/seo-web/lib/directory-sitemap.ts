import { PROVIDER_CATEGORIES, PROVIDER_CITIES, searchProviders } from "./providers";

/**
 * The long-tail pages /proveedores/{categoria}/{ciudad}: the same rule as their metadata (app/proveedores/[categoria]/[ciudad]/page.tsx),
 * which is `noindex` only when the catalogue answered and found no verified provider. One search per combination (cached by the data cache).
 */
export async function indexableCategoryCities(): Promise<readonly { readonly category: (typeof PROVIDER_CATEGORIES)[number]; readonly city: (typeof PROVIDER_CITIES)[number] }[]> {
  const combinations = PROVIDER_CATEGORIES.flatMap((category) => PROVIDER_CITIES.map((city) => ({ category, city })));
  const checks = await Promise.all(combinations.map(async (combination) => ({ combination, page: await searchProviders({ category: combination.category.code, city: combination.city.slug, verifiedOnly: true }).catch(() => null) })));
  return checks.filter(({ page }) => !page || !page.available || page.items.length > 0).map(({ combination }) => combination);
}
