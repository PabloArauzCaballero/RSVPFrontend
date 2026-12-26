import { BALANCE_BANDS, type BalanceBandId } from "@rsvp/query-hooks";
import type { AppLocale, Translate } from "@rsvp/i18n";

const PLAIN = /^(\d+)(?:[.,](\d{1,2}))?$/;
/** «1.500», «1.500,50», «1,500.50»: groups of three after the first, always with the same mark, and the other mark for the decimals. */
const GROUPED = /^([1-9]\d{0,2}(?:([.,])\d{3})(?:\2\d{3})*)(?:(?!\2)[.,](\d{1,2}))?$/;
/** How people write each currency before an amount, besides its code («$us» is the usual way in Bolivia). «$» alone is never bolivianos. */
const SYMBOLS: Readonly<Record<string, readonly string[]>> = {
  BOB: ["BS"], USD: ["US$", "$US", "$"], EUR: ["€"], ARS: ["$"], BRL: ["R$"], CLP: ["$"], PEN: ["S/"], PYG: ["₲", "GS"], MXN: ["MX$", "$"]
};
const MARK = /^([a-z$€₲/]+)\.?\s*(?=\d)/i;
const marksOf = (currency: string): readonly string[] => [currency, ...(SYMBOLS[currency] ?? [])];
/** An amount written with the mark of another currency («US$ 100» where the price is in bolivianos): it is told, never read as this one. */
export function isOtherCurrency(input: string, currency: string): boolean {
  const mark = MARK.exec(input.trim())?.[1]?.toUpperCase();
  return mark !== undefined && !marksOf(currency).includes(mark) && Object.keys(SYMBOLS).some((code) => marksOf(code).includes(mark));
}
/**
 * An amount as people write it, to integer minor units: "150.50", "150,50", "1.500" and "Bs 1.500,50" (the way the app itself shows it) are all read; null when it
 * is not a non-negative amount with at most two decimals, or when it carries the mark of a currency that is not `currency` (nothing is converted here). Three digits after a mark are thousands, never decimals: no currency here has three.
 */
export function parseMinor(input: string, currency = "BOB"): number | null {
  const written = input.trim();
  const mark = MARK.exec(written);
  if (mark?.[1] && !marksOf(currency).includes(mark[1].toUpperCase())) return null;
  const text = mark ? written.slice(mark[0].length) : written;
  const plain = PLAIN.exec(text);
  const grouped = plain ? null : GROUPED.exec(text);
  if (!plain && !grouped) return null;
  const [whole, cents] = plain ? [plain[1], plain[2]] : [grouped?.[1]?.replace(/[.,]/g, ""), grouped?.[3]];
  const minor = Number(whole) * 100 + Number((cents ?? "").padEnd(2, "0"));
  return minor > MAX_MINOR ? null : minor;
}
/** The contract only requires a non-negative integer; the list stays readable and safe below 100 million Bs. */
export const MAX_MINOR = 9_999_999_999;
/** Minor units as the host would type them: 15050 is "150.50", 15000 is "150". */
export const typedAmount = (amountMinor: number): string => (amountMinor % 100 === 0 ? String(amountMinor / 100) : (amountMinor / 100).toFixed(2));
/** GiftItem.title is 1..200 characters and its note and category 1..1000 and 1..60 (gift-list contract). */
export const TITLE_MAX = 200;
export const NOTE_MAX = 1000;
export const CATEGORY_MAX = 60;
const HTTP_URL = /^https?:\/\/[^\s/$.?#][^\s]*$/i;
export const isHttpUrl = (value: string): boolean => HTTP_URL.test(value.trim()) && value.trim().length <= 2048;
/** «tienda.com/olla» is what people paste: the scheme is added for them. */
export const withScheme = (value: string): string => { const text = value.trim(); return text === "" || /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`; };

/** Bolivianos: «Bs 150» when the amount is whole (ranges and prices read better without «,00») and two decimals when it is not. */
export function formatBs(amountMinor: number, locale: AppLocale, currency = "BOB"): string {
  const digits = amountMinor % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amountMinor / 100);
}

/** A price range as a phrase: «Hasta Bs 200», «De Bs 200 a Bs 500», «Más de Bs 1.000». */
export function bandText(t: Translate, locale: AppLocale, band: BalanceBandId): string {
  const found = BALANCE_BANDS.find((item) => item.id === band) ?? BALANCE_BANDS[0];
  const min = formatBs(found.minMinor === 0 ? 0 : found.minMinor - 1, locale);
  const max = Number.isFinite(found.maxMinor) ? formatBs(found.maxMinor, locale) : "";
  return t(`gifts.host.free.balance.${band}`, { min, max });
}
