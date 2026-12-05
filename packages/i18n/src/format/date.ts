import type { GuestLocale } from "../index.js";

export interface CelebrationFormatContext { locale: GuestLocale; timeZone: string; }
function date(value: string | Date): Date { return value instanceof Date ? value : new Date(value); }

export function formatCelebrationDate(value: string | Date, context: CelebrationFormatContext, options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" }): string {
  return new Intl.DateTimeFormat(context.locale, { ...options, timeZone: context.timeZone }).format(date(value));
}
export function formatCelebrationTime(value: string | Date, context: CelebrationFormatContext): string {
  return new Intl.DateTimeFormat(context.locale, { hour: "2-digit", minute: "2-digit", timeZone: context.timeZone }).format(date(value));
}

const MONTH = /^(\d{4})-(\d{2})$/;
/**
 * A month (`YYYY-MM`) as it reads inside a sentence («febrero de 2027», «February 2027»): what Intl gives, untouched.
 * A value that is not `YYYY-MM` is returned as it came.
 */
export function monthPhrase(value: string, locale: string): string {
  const match = MONTH.exec(value);
  if (!match) return value;
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)));
}
/**
 * The title of a month («Noviembre de 2026», «November 2026»): only the first letter raised, never each word
 * (CSS `capitalize` gave «Noviembre De 2026», V74-b). Inside a sentence use `monthPhrase`.
 */
export function monthLabel(value: string, locale: string): string {
  const phrase = monthPhrase(value, locale);
  return phrase.charAt(0).toLocaleUpperCase(locale) + phrase.slice(1);
}
