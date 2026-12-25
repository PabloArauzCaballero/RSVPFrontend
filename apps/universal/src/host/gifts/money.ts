import { BALANCE_BANDS, type BalanceBandId } from "@rsvp/query-hooks";
import type { AppLocale, Translate } from "@rsvp/i18n";

/** "150.50" or "150,50" (Bs.) to integer minor units (15050); null when it is not a non-negative amount with at most two decimals. */
export function parseMinor(input: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const minor = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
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
