import { headers } from "next/headers";
import { createTranslator, defaultLocale, type AppLocale, type Translate } from "@rsvp/i18n/server";
import { isGuestPageLocale, isSupported, SITE_LOCALE_HEADER, SITE_PATH_HEADER, type GuestPageLocale } from "./locale-negotiation";

/** Interface language and translator of the current request (server components, metadata). */
export async function siteI18n(): Promise<{ readonly locale: AppLocale; readonly t: Translate }> {
  const value = (await headers()).get(SITE_LOCALE_HEADER);
  const locale: AppLocale = isSupported(value) ? value : defaultLocale;
  return { locale, t: createTranslator(locale) };
}

/**
 * The language of the document and its frame (`<html lang>`, header, footer). It is the interface language, except around a guest page,
 * where it can be pt-BR (L7): a Portuguese invitation must not sit in a document that declares Spanish (review of #266).
 */
export async function siteDocument(): Promise<{ readonly lang: GuestPageLocale; readonly t: Translate }> {
  const value = (await headers()).get(SITE_LOCALE_HEADER);
  const lang: GuestPageLocale = isGuestPageLocale(value) ? value : defaultLocale;
  return { lang, t: createTranslator(lang) };
}

/** Path and query of the request without `?lang=`, so the language switcher keeps filters and pagination. Always starts with "/". */
export async function siteRequestPath(): Promise<string> {
  const value = (await headers()).get(SITE_PATH_HEADER) ?? "/";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}
