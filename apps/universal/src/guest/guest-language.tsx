import { createContext, useContext, useMemo, type PropsWithChildren, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { createI18n, resolveGuestLocale, type AppLocale, type GuestLocale } from "@rsvp/i18n";
import { deviceLanguages } from "../platform/device-languages";
import { useLocale } from "../platform/providers";

/**
 * L7 · the guest's screens (invitation, RSVP, gifts, marketplace) speak the guest languages, pt-BR included, while the rest of the app keeps
 * its own two (es-BO, en-US). A phone whose first offered language is Portuguese reads them in Portuguese; any other phone reads them in the
 * app's language (the person's own choice in Preferences, else the device's). The invitation's CONTENT language is still negotiated with the
 * server, which answers in this language when the celebration offers it and in its main language otherwise.
 * Known, accepted limit: a Brazilian whose phone is set to English first reads the frame in English around a pt-BR invitation; only the
 * FIRST offered device language decides, so a phone never mixes languages because of a secondary one.
 */
export function guestLocaleFor(appLocale: AppLocale, device: readonly string[]): GuestLocale {
  return resolveGuestLocale(null, device) === "pt-BR" ? "pt-BR" : appLocale;
}

const GuestLocaleContext = createContext<GuestLocale | null>(null);

export function GuestLanguage({ children, device }: PropsWithChildren<{ /** Tests pass the device languages; the app reads them. */ readonly device?: readonly string[] }>): ReactNode {
  const app = useLocale();
  const locale = guestLocaleFor(app, device ?? deviceLanguages());
  // Only a language the app itself does not speak needs its own instance; otherwise the app's instance (and its live changes) is kept.
  const i18n = useMemo(() => (locale === app ? null : createI18n(locale)), [locale, app]);
  const body = <GuestLocaleContext.Provider value={locale}>{children}</GuestLocaleContext.Provider>;
  return i18n ? <I18nextProvider i18n={i18n}>{body}</I18nextProvider> : body;
}

/**
 * V68 × V26 · a screen inside the guest area that is offered only in the app's languages (the provider's microsite, `/p/**`, L7): from here
 * down the text, `useGuestLocale()` and the language switch are the app's, so a Portuguese phone never sees PT marked over a Spanish page.
 */
export function AppLanguageOnly({ children }: PropsWithChildren): ReactNode {
  const app = useLocale();
  // Its own instance: the one above may be the guest's (pt-BR). A change of the app's language makes a new one.
  const i18n = useMemo(() => createI18n(app), [app]);
  return <I18nextProvider i18n={i18n}><GuestLocaleContext.Provider value={app}>{children}</GuestLocaleContext.Provider></I18nextProvider>;
}

/** The language of the guest's screens: dates, list joins and the `locale` an RSVP sends follow it. Outside <GuestLanguage>, the app's. */
export function useGuestLocale(): GuestLocale {
  const own = useContext(GuestLocaleContext);
  const app = useLocale();
  return own ?? app;
}
