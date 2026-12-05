import { DIAL_ROWS } from './phone-countries.js';

/**
 * V1–V4 · One rule for every phone and WhatsApp field: the person picks a country (Bolivia first and already chosen) and types the
 * local number; the app saves both together in E.164 (`+59177377232`). These functions are pure so the app, the public site and
 * the tests share them; nothing here validates while the person types (the screens check on leaving the field or on saving).
 */

export type PhoneNameLocale = 'es' | 'en' | 'pt';

export interface DialCountry {
  /** ISO 3166-1 alpha-2. */
  readonly iso: string;
  /** Calling code without the plus, e.g. "591". */
  readonly dial: string;
  /** Prefixes of the national number that belong to this country when its calling code is shared (+1 876… is Jamaica). */
  readonly areas: readonly string[];
  readonly names: Readonly<Record<PhoneNameLocale, string>>;
}

export const DEFAULT_PHONE_COUNTRY = 'BO';

export const DIAL_COUNTRIES: readonly DialCountry[] = DIAL_ROWS.map(([iso, dial, es, en, pt, areas]) => ({ iso, dial, areas: areas ? areas.split(',') : [], names: { es, en, pt } }));

const BY_ISO = new Map(DIAL_COUNTRIES.map((country) => [country.iso, country]));
const BY_DIAL = new Map<string, DialCountry[]>();
for (const country of DIAL_COUNTRIES) BY_DIAL.set(country.dial, [...(BY_DIAL.get(country.dial) ?? []), country]);

/** When several countries share a calling code and nothing else tells them apart, the number is read as the main one's. */
const MAIN_OF_SHARED_CODE: Readonly<Record<string, string>> = { '1': 'US', '7': 'RU', '39': 'IT', '44': 'GB', '47': 'NO', '61': 'AU', '212': 'MA', '262': 'RE', '358': 'FI', '590': 'GP', '599': 'CW' };
/** National numbers of known length; elsewhere only the E.164 limits apply. Bolivia: 8 digits (mobiles 6… and 7…, landlines 2…, 3… and 4…). */
const NATIONAL_LENGTH: Readonly<Record<string, number>> = { BO: 8 };
/** Countries whose numbers keep their leading 0 after the calling code (Italy's landlines, San Marino, Vatican). Elsewhere a typed 0 is the trunk prefix and is dropped. */
const KEEPS_LEADING_ZERO = new Set(['IT', 'SM', 'VA']);
/** What people type between digits: spaces, dots, dashes, parentheses and slashes. Anything else stays and makes the number invalid. */
const SEPARATORS = /[\s().\-/]/g;
const E164 = /^\+[1-9]\d{7,14}$/;

export const dialCountry = (iso: string): DialCountry | undefined => BY_ISO.get(iso.toUpperCase());

export const phoneNameLocale = (locale: string): PhoneNameLocale => (locale.toLowerCase().startsWith('en') ? 'en' : locale.toLowerCase().startsWith('pt') ? 'pt' : 'es');

/**
 * The country's flag as an emoji (two regional indicator letters), no image is shipped. iOS, Android and macOS draw
 * it; Windows does not and shows the two letters («BO»). The name and the code are always written next to it, and
 * the flag is hidden from screen readers, so nothing depends on seeing it.
 */
export const flagOf = (iso: string): string => String.fromCodePoint(...[...iso.toUpperCase()].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

/** The picker's order: Bolivia first, then every other country alphabetically in the reader's language. */
export function phoneCountries(locale: string): DialCountry[] {
  const lang = phoneNameLocale(locale);
  const first = BY_ISO.get(DEFAULT_PHONE_COUNTRY);
  const rest = DIAL_COUNTRIES.filter((country) => country.iso !== DEFAULT_PHONE_COUNTRY).sort((a, b) => a.names[lang].localeCompare(b.names[lang], locale));
  return first ? [first, ...rest] : rest;
}

export interface PhoneParts {
  /** ISO code of the chosen country. */
  readonly country: string;
  /** The number as typed, without the calling code. */
  readonly local: string;
}

/** Digits after a typed international prefix (`+…` or `00…`), or null when the text is a local number. */
function internationalDigits(compact: string): string | null {
  if (compact.startsWith('+')) return compact.slice(1);
  if (compact.startsWith('00')) return compact.slice(2);
  return null;
}

/** A local number of `country`, unless the person already typed that country's code in front of a number of known length (59177377232 with Bolivia). */
function nationalOf(country: DialCountry, compact: string): string {
  const length = NATIONAL_LENGTH[country.iso];
  if (length !== undefined && compact.length === country.dial.length + length && compact.startsWith(country.dial)) return compact.slice(country.dial.length);
  return KEEPS_LEADING_ZERO.has(country.iso) ? compact : compact.replace(/^0+(?=.)/, '');
}

const matchesArea = (country: DialCountry, national: string): boolean => country.areas.some((area) => national.startsWith(area));

function pickCountry(candidates: readonly DialCountry[], national: string, preferred: string | undefined): DialCountry {
  // An area code names its country (+1 876 is Jamaica even with the United States chosen); otherwise the chosen country wins.
  return candidates.find((country) => matchesArea(country, national))
    ?? candidates.find((country) => country.iso === preferred && country.areas.length === 0)
    ?? candidates.find((country) => country.iso === MAIN_OF_SHARED_CODE[country.dial])
    ?? candidates[0] as DialCountry;
}

/**
 * The value to save: `+` calling code and national number, or "" when nothing was typed. A number typed with its own `+` or `00`
 * keeps that code whatever country is chosen (a pasted or auto-filled +54…). It does not validate: see `isValidPhone`.
 */
export function toE164({ country, local }: PhoneParts): string {
  const compact = local.replace(SEPARATORS, '');
  if (!compact) return '';
  const typed = internationalDigits(compact);
  if (typed !== null) return `+${typed}`;
  const chosen = dialCountry(country) ?? (BY_ISO.get(DEFAULT_PHONE_COUNTRY) as DialCountry);
  return `+${chosen.dial}${nationalOf(chosen, compact)}`;
}

/**
 * A saved number split back into country and local number, to show it in the field. `preferred` breaks ties between countries
 * that share a code (+1 is the United States unless Canada was chosen). A saved number without `+` (older data) is read as a
 * local number of `preferred` or Bolivia. An unknown code keeps the whole text in the number, so nothing the person saved is lost.
 */
export function parsePhone(value: string | null | undefined, preferred?: string): PhoneParts {
  const fallback = preferred && BY_ISO.has(preferred) ? preferred : DEFAULT_PHONE_COUNTRY;
  const compact = (value ?? '').replace(SEPARATORS, '');
  if (!compact) return { country: fallback, local: '' };
  const digits = internationalDigits(compact);
  if (digits === null) {
    const country = BY_ISO.get(fallback) as DialCountry;
    return { country: country.iso, local: nationalOf(country, compact) };
  }
  for (let size = 3; size >= 1; size -= 1) {
    const candidates = BY_DIAL.get(digits.slice(0, size));
    if (candidates && /^\d+$/.test(digits.slice(0, size))) {
      const national = digits.slice(size);
      return { country: pickCountry(candidates, national, preferred).iso, local: national };
    }
  }
  return { country: fallback, local: compact };
}

/** A saved number in the form the field saves (older `70000000` or `+591 7000 0000` → `+59170000000`). Display and draft only: it never writes data by itself. */
export const normalizePhone = (value: string | null | undefined, preferred?: string): string => toE164(parsePhone(value, preferred));

/**
 * True for a complete E.164 number (`+`, 8 to 15 digits, which every service accepts) whose national part has the right length
 * when the country's is known (Bolivia: 8). "" is not a phone: optional fields check emptiness first.
 */
export function isValidPhone(value: string): boolean {
  if (!E164.test(value)) return false;
  const { country, local } = parsePhone(value);
  const length = NATIONAL_LENGTH[country];
  return length === undefined || local.length === length;
}
