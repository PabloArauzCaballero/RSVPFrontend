import { isGuestLocale, resolveGuestLocale, type GuestLocale } from "@rsvp/i18n/server";

/** `?lang=` (from the language switcher) wins over the browser's Accept-Language. Any language an invitation can offer (es-BO, en-US, pt-BR) is accepted. */
export function requestedLanguage(lang: string | string[] | undefined, acceptLanguage: string | null): string {
  const explicit = Array.isArray(lang) ? lang[0] : lang;
  return isGuestLocale(explicit) ? explicit : acceptLanguage ?? "";
}

/** The interface copy of a guest page follows the language the API served (L7: es-BO, en-US and pt-BR). */
export function uiLocale(contentLocale: string): GuestLocale {
  return resolveGuestLocale(contentLocale, []);
}
