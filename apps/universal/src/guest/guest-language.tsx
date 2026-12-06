import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { createI18n, guestLocales, resolveGuestLocale, supportedLocales, type AppLocale, type GuestLocale } from "@rsvp/i18n";
import { deviceLanguages } from "../platform/device-languages";
import { useLocale, useLocalePreference } from "../platform/providers";

/**
 * L7 · the guest's screens (invitation, RSVP, gifts, marketplace) speak the guest languages, pt-BR included, while the rest of the app keeps
 * its own two (es-BO, en-US). A phone whose first offered language is Portuguese reads them in Portuguese; any other phone reads them in the
 * app's language (the person's own choice in Preferences, else the device's). The invitation's CONTENT language is still negotiated with the
 * server, which answers in this language when the celebration offers it and in its main language otherwise.
 * Known, accepted limit: a Brazilian whose phone is set to English first reads the frame in English around a pt-BR invitation; only the
 * FIRST offered device language decides, so a phone never mixes languages because of a secondary one.
 *
 * V26 · the guest's own choice in the footer switch (ES · EN · PT) wins over both. It lives while the guest screens are open; choosing
 * Spanish or English also becomes the app's language (and is kept), Portuguese is a guest language only and is not stored.
 */
export function guestLocaleFor(appLocale: AppLocale, device: readonly string[], chosen: GuestLocale | null = null): GuestLocale {
  if (chosen) return chosen;
  return resolveGuestLocale(null, device) === "pt-BR" ? "pt-BR" : appLocale;
}

const GuestLocaleContext = createContext<GuestLocale | null>(null);

/** The language switch of the guest screens: what is shown, the three guest languages and how to choose. */
export interface GuestLanguageControl { readonly locale: GuestLocale; readonly options: readonly GuestLocale[]; readonly choose: (locale: GuestLocale) => void }
const GuestLanguageControlContext = createContext<GuestLanguageControl | null>(null);
const isAppLocale = (locale: GuestLocale): locale is AppLocale => (supportedLocales as readonly string[]).includes(locale);

export function GuestLanguage({ children, device }: PropsWithChildren<{ /** Tests pass the device languages; the app reads them. */ readonly device?: readonly string[] }>): ReactNode {
  const app = useLocale();
  const { setLocale } = useLocalePreference();
  const [chosen, setChosen] = useState<GuestLocale | null>(null);
  const locale = guestLocaleFor(app, device ?? deviceLanguages(), chosen);
  const choose = useCallback((next: GuestLocale) => { setChosen(next); if (isAppLocale(next)) setLocale(next); }, [setLocale]);
  const control = useMemo<GuestLanguageControl>(() => ({ locale, options: guestLocales, choose }), [locale, choose]);
  // Only a language the app itself does not speak needs its own instance; otherwise the app's instance (and its live changes) is kept.
  const i18n = useMemo(() => (locale === app ? null : createI18n(locale)), [locale, app]);
  const body = <GuestLanguageControlContext.Provider value={control}><GuestLocaleContext.Provider value={locale}>{children}</GuestLocaleContext.Provider></GuestLanguageControlContext.Provider>;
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
  // The guest's control (ES · EN · PT) is cut off too: the switch below falls back to the app's two languages and sets the app's language.
  return (
    <I18nextProvider i18n={i18n}>
      <GuestLanguageControlContext.Provider value={null}><GuestLocaleContext.Provider value={app}>{children}</GuestLocaleContext.Provider></GuestLanguageControlContext.Provider>
    </I18nextProvider>
  );
}

/** The language of the guest's screens: dates, list joins and the `locale` an RSVP sends follow it. Outside <GuestLanguage>, the app's. */
export function useGuestLocale(): GuestLocale {
  const own = useContext(GuestLocaleContext);
  const app = useLocale();
  return own ?? app;
}

/** The guest screens' language switch, or null outside <GuestLanguage> (sign-in and the rest of the app keep their two languages). */
export function useGuestLanguageControl(): GuestLanguageControl | null {
  return useContext(GuestLanguageControlContext);
}
