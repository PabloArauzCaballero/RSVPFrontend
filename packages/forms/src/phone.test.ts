import { describe, expect, it } from 'vitest';
import { DEFAULT_PHONE_COUNTRY, DIAL_COUNTRIES, dialCountry, flagOf, isValidPhone, normalizePhone, parsePhone, phoneCountries, toE164 } from './phone';

describe('phone countries', () => {
  it('lists every country once, with a calling code of 1 to 3 digits and a name in each language', () => {
    expect(DIAL_COUNTRIES.length).toBeGreaterThan(240);
    expect(new Set(DIAL_COUNTRIES.map((country) => country.iso)).size).toBe(DIAL_COUNTRIES.length);
    for (const country of DIAL_COUNTRIES) {
      expect(country.iso).toMatch(/^[A-Z]{2}$/);
      expect(country.dial).toMatch(/^[1-9]\d{0,2}$/);
      expect(country.names.es && country.names.en && country.names.pt).toBeTruthy();
    }
  });

  it('puts Bolivia first and chosen by default, then the rest alphabetically in the reader language', () => {
    expect(DEFAULT_PHONE_COUNTRY).toBe('BO');
    const es = phoneCountries('es-BO');
    expect(es[0]?.iso).toBe('BO');
    expect(es[1]?.iso).toBe('AF');
    expect(es.map((country) => country.iso)).toContain('DE');
    const names = es.slice(1).map((country) => country.names.es);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es-BO')));
    expect(phoneCountries('en-US').find((country) => country.iso === 'DE')?.names.en).toBe('Germany');
    expect(phoneCountries('pt-BR').find((country) => country.iso === 'DE')?.names.pt).toBe('Alemanha');
    expect(phoneCountries('es-BO').find((country) => country.iso === 'DE')?.names.es).toBe('Alemania');
  });

  it('knows the calling codes of the neighbours', () => {
    expect([dialCountry('BO')?.dial, dialCountry('AR')?.dial, dialCountry('BR')?.dial, dialCountry('CL')?.dial, dialCountry('PE')?.dial, dialCountry('PY')?.dial]).toEqual(['591', '54', '55', '56', '51', '595']);
    expect(dialCountry('us')?.dial).toBe('1');
  });

  it('draws the flag from the ISO code', () => {
    expect(flagOf('BO')).toBe('🇧🇴');
    expect(flagOf('es')).toBe('🇪🇸');
  });
});

describe('toE164', () => {
  it('V4: 77377232 with Bolivia chosen is saved as +59177377232', () => {
    expect(toE164({ country: 'BO', local: '77377232' })).toBe('+59177377232');
  });

  it('drops the spaces, dots, dashes and parentheses people type', () => {
    expect(toE164({ country: 'BO', local: ' 773 77-232 ' })).toBe('+59177377232');
    expect(toE164({ country: 'US', local: '(212) 555-0100' })).toBe('+12125550100');
  });

  it('is empty when nothing was typed, so an optional field stays empty', () => {
    expect(toE164({ country: 'BO', local: '' })).toBe('');
    expect(toE164({ country: 'BO', local: '  ' })).toBe('');
  });

  it('keeps a number typed or auto-filled with its own code, whatever country is chosen', () => {
    expect(toE164({ country: 'BO', local: '+54 9 11 1234 5678' })).toBe('+5491112345678');
    expect(toE164({ country: 'BO', local: '0054 9 11 1234 5678' })).toBe('+5491112345678');
  });

  it('does not repeat the code when the Bolivian number was typed with 591 in front', () => {
    expect(toE164({ country: 'BO', local: '59177377232' })).toBe('+59177377232');
  });

  it('drops the trunk 0 except where the 0 belongs to the number', () => {
    expect(toE164({ country: 'GB', local: '07911 123456' })).toBe('+447911123456');
    expect(toE164({ country: 'IT', local: '06 1234 5678' })).toBe('+390612345678');
  });

  it('keeps letters so the check fails instead of saving another number', () => {
    expect(toE164({ country: 'BO', local: '7737x232' })).toBe('+5917737x232');
    expect(isValidPhone(toE164({ country: 'BO', local: '7737x232' }))).toBe(false);
  });

  it('falls back to Bolivia for an unknown country code', () => {
    expect(toE164({ country: 'ZZ', local: '77377232' })).toBe('+59177377232');
  });
});

describe('parsePhone', () => {
  it('splits a saved number into country and local number', () => {
    expect(parsePhone('+59177377232')).toEqual({ country: 'BO', local: '77377232' });
    expect(parsePhone('+5491112345678')).toEqual({ country: 'AR', local: '91112345678' });
    expect(parsePhone('+34 612 34 56 78')).toEqual({ country: 'ES', local: '612345678' });
  });

  it('starts empty on Bolivia, or on the country already chosen', () => {
    expect(parsePhone('')).toEqual({ country: 'BO', local: '' });
    expect(parsePhone(null)).toEqual({ country: 'BO', local: '' });
    expect(parsePhone(undefined, 'PE')).toEqual({ country: 'PE', local: '' });
  });

  it('tells apart countries that share a code', () => {
    expect(parsePhone('+12125550100').country).toBe('US');
    expect(parsePhone('+14165550100', 'CA')).toEqual({ country: 'CA', local: '4165550100' });
    expect(parsePhone('+18761234567').country).toBe('JM');
    expect(parsePhone('+18761234567', 'US').country).toBe('JM');
    expect(parsePhone('+18091234567').country).toBe('DO');
    expect(parsePhone('+74951234567').country).toBe('RU');
    expect(parsePhone('+77011234567').country).toBe('KZ');
    expect(parsePhone('+447911123456').country).toBe('GB');
    expect(parsePhone('+447911123456', 'JE').country).toBe('JE');
  });

  it('reads an older number saved without + as a local one', () => {
    expect(parsePhone('77377232')).toEqual({ country: 'BO', local: '77377232' });
    expect(parsePhone('59177377232')).toEqual({ country: 'BO', local: '77377232' });
    expect(parsePhone('00591 77377232')).toEqual({ country: 'BO', local: '77377232' });
  });

  it('keeps the whole text of a number with an unknown code, so saving again loses nothing', () => {
    const parts = parsePhone('+999123456');
    expect(parts).toEqual({ country: 'BO', local: '+999123456' });
    expect(toE164(parts)).toBe('+999123456');
  });

  it('round-trips: what is saved is shown and saved again unchanged', () => {
    for (const saved of ['+59177377232', '+5491112345678', '+12125550100', '+18761234567', '+447911123456', '+390612345678', '+77011234567']) {
      expect(toE164(parsePhone(saved))).toBe(saved);
    }
  });
});

describe('normalizePhone', () => {
  it('brings older saved numbers to the form the field saves', () => {
    expect(normalizePhone('70000000')).toBe('+59170000000');
    expect(normalizePhone('+591 7000 0000')).toBe('+59170000000');
    expect(normalizePhone('59170000000')).toBe('+59170000000');
    expect(normalizePhone('')).toBe('');
  });
});

describe('isValidPhone', () => {
  it('accepts complete numbers', () => {
    expect(isValidPhone('+59177377232')).toBe(true);
    expect(isValidPhone('+5491112345678')).toBe(true);
    expect(isValidPhone('+12125550100')).toBe(true);
  });

  it('rejects incomplete, too long or malformed numbers', () => {
    expect(isValidPhone('')).toBe(false);
    expect(isValidPhone('+591')).toBe(false);
    expect(isValidPhone('+5917737723')).toBe(false);
    expect(isValidPhone('+591773772321')).toBe(false);
    expect(isValidPhone('+1234567')).toBe(false);
    expect(isValidPhone('+1234567890123456')).toBe(false);
    expect(isValidPhone('77377232')).toBe(false);
    expect(isValidPhone('+0123456789')).toBe(false);
  });
});
