import { describe, expect, it } from 'vitest';
import { filterBySearch, normalizeSearch } from './search-text';

describe('search text', () => {
  it('ignores case, accents and surrounding spaces', () => {
    expect(normalizeSearch('  POTOSÍ ')).toBe('potosi');
    expect(normalizeSearch('Cochabamba')).toBe(normalizeSearch('cochabámba'));
  });
  it('keeps order and pinned options, and returns everything for an empty query', () => {
    const options = [{ label: 'Sucre' }, { label: 'Oruro' }, { label: 'Otra ciudad', pinned: true }];
    expect(filterBySearch(options, 'sU').map((option) => option.label)).toEqual(['Sucre', 'Otra ciudad']);
    expect(filterBySearch(options, ' ')).toHaveLength(3);
  });
  it('matches the keywords too, which are not shown (a country by its code or by another language name)', () => {
    const options = [{ label: 'Bolivia (+591)', keywords: 'BO Bolivia Bolívia 591' }, { label: 'Alemania (+49)', keywords: 'DE Germany Alemanha 49' }];
    expect(filterBySearch(options, '591').map((option) => option.label)).toEqual(['Bolivia (+591)']);
    expect(filterBySearch(options, 'germany').map((option) => option.label)).toEqual(['Alemania (+49)']);
    expect(filterBySearch(options, '+49').map((option) => option.label)).toEqual(['Alemania (+49)']);
  });
});
