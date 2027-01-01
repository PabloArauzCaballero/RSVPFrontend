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
import { ptBR as ptBRCommon } from "../locales/pt-BR/common.js";
import { celebrationPtBR } from "../locales/pt-BR/celebration.js";
import { rsvpPtBR } from "../locales/pt-BR/rsvp.js";
import { giftsPtBR } from "../locales/pt-BR/gifts.js";
import { moderationPtBR } from "../locales/pt-BR/moderation.js";
import { directoryPtBR } from "../locales/pt-BR/directory.js";
import { partnerContactPtBR, partnerDestinationPtBR, partnerRedirectPtBR } from "../locales/pt-BR/partner.js";
import { searchPtBR } from "../locales/pt-BR/search.js";
import { landingChromePtBR, legalLinksPtBR } from "../locales/pt-BR/site-chrome.js";
import { whatsappEnUS } from "../locales/en-US/whatsapp.js";
import { whatsappEsBO } from "../locales/es-BO/whatsapp.js";
import { whatsappPtBR } from "../locales/pt-BR/whatsapp.js";
import { hostMessagesEnUS } from "../locales/en-US/host-messages.js";
import { hostMessagesEsBO } from "../locales/es-BO/host-messages.js";
import { hostMessagesPtBR } from "../locales/pt-BR/host-messages.js";
import { hostCelebrationEnUS } from "../locales/en-US/host-celebration.js";
import { hostCelebrationEsBO } from "../locales/es-BO/host-celebration.js";
import { hostCelebrationPtBR } from "../locales/pt-BR/host-celebration.js";
import { providerMessagesEnUS } from "../locales/en-US/provider-messages.js";
import { providerMessagesEsBO } from "../locales/es-BO/provider-messages.js";
import { providerMessagesPtBR } from "../locales/pt-BR/provider-messages.js";

/**
 * React-free entry (`@rsvp/i18n/server`): resources, locale resolution and a synchronous
 * translator. Safe in Next.js server components, where react-i18next cannot load.
 */

const esBO = { ...esBOCommon, moderation: moderationEsBO, celebration: celebrationEsBO, directory: directoryEsBO, host: hostEsBO, admin: adminEsBO, landing: landingEsBO, partner: partnerEsBO, search: searchEsBO, rsvp: rsvpEsBO, guests: guestsEsBO, gifts: giftsEsBO, ...quoteEsBO, portal: portalEsBO, legal: legalEsBO, account: accountEsBO, designEditor: designEditorEsBO, welcome: welcomeEsBO, whatsapp: whatsappEsBO, hostMessages: hostMessagesEsBO, hostCelebration: hostCelebrationEsBO, providerMessages: providerMessagesEsBO };
const enUS = { ...enUSCommon, moderation: moderationEnUS, celebration: celebrationEnUS, directory: directoryEnUS, host: hostEnUS, admin: adminEnUS, landing: landingEnUS, partner: partnerEnUS, search: searchEnUS, rsvp: rsvpEnUS, guests: guestsEnUS, gifts: giftsEnUS, ...quoteEnUS, portal: portalEnUS, legal: legalEnUS, account: accountEnUS, designEditor: designEditorEnUS, welcome: welcomeEnUS, whatsapp: whatsappEnUS, hostMessages: hostMessagesEnUS, hostCelebration: hostCelebrationEnUS, providerMessages: providerMessagesEnUS };

/**
 * L7 · pt-BR is a GUEST language: everything a guest reads (the public invitation, RSVP, gifts, the guest marketplace, the report
 * form and the shared chrome: `common`, `celebration`, `rsvp`, `gifts` without `host`, `moderation` without `admin`, `directory`)
 * is written in Portuguese and typed key by key against es-BO, so a missing guest key fails `tsc`. The host's screens (host, admin,
 * portal, the gift assistant…) are not offered in Portuguese: the app's own language stays es-BO/en-US (`supportedLocales`), and
 * those namespaces carry the es-BO text in the pt-BR resource only so its shape is complete. The provider's microsite (`partner`, `catalog`,
 * `fulfillment`, `detail`, `agenda`, `quote`) is not offered in Portuguese either: the app renders it whole in its own language (V68), so
 * a pt-BR phone never reads it half in Portuguese and half in Spanish. The public site's frame around a pt-BR
 * invitation (`landing.nav`, `landing.footer`, `legal.links`) is Portuguese too, so `<html lang="pt-BR">` never wraps Spanish chrome.
 */
const ptBR = {
  ...esBO, ...ptBRCommon, celebration: celebrationPtBR, rsvp: rsvpPtBR, directory: directoryPtBR,
  // V68 · the proximity filter is part of the public directory a guest reads in Portuguese.
  search: searchPtBR,
  gifts: { ...giftsPtBR, host: giftsEsBO.host }, moderation: { ...moderationPtBR, admin: moderationEsBO.admin },
  // V35 · the error page of the partner redirector (`/r/{id}`) is reached by guests: `partner.redirect` is Portuguese, the microsite stays es-BO.
  // W5-3/W5-6: so are the contact buttons and the message choice a guest uses from the gift list.
  partner: { ...partnerEsBO, redirect: partnerRedirectPtBR, destination: partnerDestinationPtBR, contactMessage: partnerContactPtBR },
  // The site's frame around a pt-BR invitation (header, footer, legal links): the page around it must not read Spanish (review of #266).
  landing: { ...landingEsBO, ...landingChromePtBR }, legal: { ...legalEsBO, links: legalLinksPtBR },
  // W1-6: choosing and opening a WhatsApp message is read by guests too (W5, W6): real Portuguese, typed against es-BO.
  whatsapp: whatsappPtBR,
  // W6: the guest writes to the host on WhatsApp (guestToHost), so the namespace is real Portuguese, typed against es-BO.
  hostMessages: hostMessagesPtBR,
  // The host's active celebration (switcher and in-place choice): written in Portuguese too, typed against es-BO, ready if the app ever
  // offers pt-BR; today the app's own language stays es-BO/en-US, so a host does not read it.
  hostCelebration: hostCelebrationPtBR,
  // W4: the provider's messages carry the texts its clients read (pt-BR templates, the reply on WhatsApp): real Portuguese, typed against es-BO.
  providerMessages: providerMessagesPtBR
};

/** Every resource, by locale; tests compare their key sets. */
export const resources = { "es-BO": esBO, "en-US": enUS, "pt-BR": ptBR } as const;
export const i18nextResources = { "es-BO": { translation: esBO }, "en-US": { translation: enUS }, "pt-BR": { translation: ptBR } } as const;

export { formatMinor } from "./format/money.js";
export * from "./landing-content.js";
export * from "./legal-content.js";
/** The app's own language (host screens, preferences): es-BO and en-US. */
export type AppLocale = "es-BO" | "en-US";
export const supportedLocales: readonly AppLocale[] = ["es-BO", "en-US"];
export const defaultLocale: AppLocale = "es-BO";
/** L7 · the languages an invitation can be read in (Celebration 1.15.0 offers exactly these; another one is 422 UNSUPPORTED_LOCALE). */
export type GuestLocale = AppLocale | "pt-BR";
export const guestLocales: readonly GuestLocale[] = ["es-BO", "en-US", "pt-BR"];
export const isGuestLocale = (value: unknown): value is GuestLocale => typeof value === "string" && (guestLocales as readonly string[]).includes(value);

function firstMatch<TLocale extends string>(offered: readonly TLocale[], explicit: string | null | undefined, system: readonly string[] | undefined): TLocale | null {
  const candidates = [explicit, ...(system ?? [])].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    if ((offered as readonly string[]).includes(candidate)) return candidate as TLocale;
    const language = candidate.split("-")[0];
    const matching = offered.find((locale) => locale.startsWith(`${language}-`));
    if (matching) return matching;
  }
  return null;
}

export function resolveLocale(explicit?: string | null, system?: readonly string[]): AppLocale {
  return firstMatch(supportedLocales, explicit, system) ?? defaultLocale;
}

/** The same rule over the guest languages: pt-* → pt-BR as well. */
export function resolveGuestLocale(explicit?: string | null, system?: readonly string[]): GuestLocale {
  return firstMatch(guestLocales, explicit, system) ?? defaultLocale;
}

export type Translate = (key: string, values?: Readonly<Record<string, string | number>>) => string;

const translators = new Map<GuestLocale, Translate>();

/** A synchronous `t`. Instances are cached per locale; resources are bundled, so nothing loads at runtime. */
export function createTranslator(locale: GuestLocale): Translate {
  const cached = translators.get(locale);
  if (cached) return cached;
  const instance = i18n.createInstance();
  void instance.init({ lng: locale, fallbackLng: defaultLocale, resources: i18nextResources, interpolation: { escapeValue: false }, returnNull: false, initAsync: false });
  const translate: Translate = (key, values) => instance.t(key, values ?? {});
  translators.set(locale, translate);
  return translate;
}

/** Dotted paths, from the es-BO resource, of every value that is a list of strings (`portal.agenda.weekday`). */
type ListPaths<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends readonly string[] ? `${Prefix}${K}` : T[K] extends object ? ListPaths<T[K], `${Prefix}${K}.`> : never
}[keyof T & string];
export type TranslationListKey = ListPaths<typeof esBO>;

function listAt(root: unknown, key: string): readonly string[] | undefined {
  let node: unknown = root;
  for (const part of key.split(".")) {
    if (!node || typeof node !== "object" || Array.isArray(node)) return undefined;
    node = Reflect.get(node, part);
  }
  return Array.isArray(node) && node.every((item): item is string => typeof item === "string") ? node : undefined;
}

/**
 * A list kept in the resources (the short days of the week, Sunday first), in `locale`, falling back to es-BO like `t`.
 * The only way to read one: `t(key, { returnObjects: true })` returns a string in our `Translate` type, so each screen had to cast it.
 * The key is typed: a path that is not a list of strings fails `tsc`.
 */
export function translationList(locale: GuestLocale, key: TranslationListKey): readonly string[] {
  return listAt(resources[locale], key) ?? listAt(resources[defaultLocale], key) ?? [];
}
