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
});
