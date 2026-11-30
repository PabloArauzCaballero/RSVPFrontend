import i18n from "i18next";
import { enUS as enUSCommon } from "../locales/en-US/common.js";
import { esBO as esBOCommon } from "../locales/es-BO/common.js";
import { celebrationEnUS } from "../locales/en-US/celebration.js";
import { celebrationEsBO } from "../locales/es-BO/celebration.js";
import { directoryEnUS } from "../locales/en-US/directory.js";
import { directoryEsBO } from "../locales/es-BO/directory.js";
import { hostEnUS } from "../locales/en-US/host.js";
import { hostEsBO } from "../locales/es-BO/host.js";
import { landingEnUS } from "../locales/en-US/landing.js";
import { landingEsBO } from "../locales/es-BO/landing.js";
import { rsvpEnUS } from "../locales/en-US/rsvp.js";
import { rsvpEsBO } from "../locales/es-BO/rsvp.js";
import { guestsEnUS } from "../locales/en-US/guests.js";
import { guestsEsBO } from "../locales/es-BO/guests.js";
import { partnerEnUS } from "../locales/en-US/partner.js";
import { partnerEsBO } from "../locales/es-BO/partner.js";
import { searchEnUS } from "../locales/en-US/search.js";
import { searchEsBO } from "../locales/es-BO/search.js";
import { giftsEnUS } from "../locales/en-US/gifts.js";
import { giftsEsBO } from "../locales/es-BO/gifts.js";
import { quoteEnUS } from "../locales/en-US/quote.js";
import { quoteEsBO } from "../locales/es-BO/quote.js";
import { portalEnUS } from "../locales/en-US/portal.js";
import { portalEsBO } from "../locales/es-BO/portal.js";
import { adminEnUS } from "../locales/en-US/admin.js";
import { adminEsBO } from "../locales/es-BO/admin.js";
import { accountEnUS } from "../locales/en-US/account.js";
import { accountEsBO } from "../locales/es-BO/account.js";
import { designEditorEnUS } from "../locales/en-US/design-editor.js";
import { designEditorEsBO } from "../locales/es-BO/design-editor.js";
import { legalEnUS } from "../locales/en-US/legal.js";
import { moderationEnUS } from "../locales/en-US/moderation.js";
import { moderationEsBO } from "../locales/es-BO/moderation.js";
import { legalEsBO } from "../locales/es-BO/legal.js";
import { welcomeEnUS } from "../locales/en-US/welcome.js";
import { welcomeEsBO } from "../locales/es-BO/welcome.js";

/**
 * React-free entry (`@rsvp/i18n/server`): resources, locale resolution and a synchronous
 * translator. Safe in Next.js server components, where react-i18next cannot load.
 */

const esBO = { ...esBOCommon, moderation: moderationEsBO, celebration: celebrationEsBO, directory: directoryEsBO, host: hostEsBO, admin: adminEsBO, landing: landingEsBO, partner: partnerEsBO, search: searchEsBO, rsvp: rsvpEsBO, guests: guestsEsBO, gifts: giftsEsBO, ...quoteEsBO, portal: portalEsBO, legal: legalEsBO, account: accountEsBO, designEditor: designEditorEsBO, welcome: welcomeEsBO };
const enUS = { ...enUSCommon, moderation: moderationEnUS, celebration: celebrationEnUS, directory: directoryEnUS, host: hostEnUS, admin: adminEnUS, landing: landingEnUS, partner: partnerEnUS, search: searchEnUS, rsvp: rsvpEnUS, guests: guestsEnUS, gifts: giftsEnUS, ...quoteEnUS, portal: portalEnUS, legal: legalEnUS, account: accountEnUS, designEditor: designEditorEnUS, welcome: welcomeEnUS };

/** Every resource, by locale; tests compare their key sets. */
export const resources = { "es-BO": esBO, "en-US": enUS } as const;
export const i18nextResources = { "es-BO": { translation: esBO }, "en-US": { translation: enUS } } as const;

export { formatMinor } from "./format/money.js";
export * from "./landing-content.js";
export * from "./legal-content.js";
export type AppLocale = "es-BO" | "en-US";
export const supportedLocales: readonly AppLocale[] = ["es-BO", "en-US"];
export const defaultLocale: AppLocale = "es-BO";

export function resolveLocale(explicit?: string | null, system?: readonly string[]): AppLocale {
  const candidates = [explicit, ...(system ?? [])].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    if (supportedLocales.includes(candidate as AppLocale)) return candidate as AppLocale;
    const language = candidate.split("-")[0];
    const matching = supportedLocales.find((locale) => locale.startsWith(`${language}-`));
    if (matching) return matching;
  }
  return defaultLocale;
}

export type Translate = (key: string, values?: Readonly<Record<string, string | number>>) => string;

const translators = new Map<AppLocale, Translate>();

/** A synchronous `t`. Instances are cached per locale; resources are bundled, so nothing loads at runtime. */
export function createTranslator(locale: AppLocale): Translate {
  const cached = translators.get(locale);
  if (cached) return cached;
  const instance = i18n.createInstance();
  void instance.init({ lng: locale, fallbackLng: defaultLocale, resources: i18nextResources, interpolation: { escapeValue: false }, returnNull: false, initAsync: false });
  const translate: Translate = (key, values) => instance.t(key, values ?? {});
  translators.set(locale, translate);
  return translate;
}
