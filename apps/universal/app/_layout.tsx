import '../global.css';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { stackScreenOptions } from '../src/platform/stack-options';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTheme } from '@rsvp/ui';
import { useDocumentLanguage } from '../src/platform/document-language';
import { errorBoundaryFor } from '../src/platform/error-boundary';
import { useBrandFonts } from '../src/platform/fonts';
import { AppProviders, useLocale } from '../src/platform/providers';
import { SafeFrame } from '../src/platform/safe-frame';
import { useAuth } from '../src/auth/auth-context';
import { useOfflineReady } from '../src/offline/offline-context';
import { BootCurtain } from '../src/welcome/boot-curtain';
import { BOOT_CURTAIN_ENABLED } from '../src/welcome/boot-curtain-enabled';
import { hasSeenWelcome } from '../src/welcome/welcome-state';

/** M11: a render error anywhere in the app ends here (unless a group catches it first): a localized retry, and a report to telemetry. */
export const ErrorBoundary = errorBoundaryFor('root');

/** `<html lang>` follows the language on screen (web); nothing on native. */
function DocumentLanguage() { useDocumentLanguage(useLocale()); return null; }

/** Expo's navigators draw a surface of their own, including while a route is suspended. */
function AppNavigation() {
  const { scheme, palette } = useTheme();
  const dark = scheme === 'dark';
  const navigationTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: palette.canvas, card: palette.surface, text: palette.text, border: palette.border, primary: palette.primary }
    };
  }, [dark, palette]);
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <SafeFrame><Stack screenOptions={stackScreenOptions} /></SafeFrame>
    </ThemeProvider>
  );
}

/** Tells the launch curtain when the session is known (the first screen no longer shows "checking") and the phone's copies were read, so it opens on data. */
function SessionKnown({ onKnown }: { readonly onKnown: () => void }) {
  const { state } = useAuth();
  const copiesRead = useOfflineReady();
  const known = state.status !== 'loading' && copiesRead;
  useEffect(() => { if (known) onKnown(); }, [known, onKnown]);
  return null;
}

// The welcome flag is asked for while the splash is still up, so `/` can choose between the welcome and sign-in at once.
if (BOOT_CURTAIN_ENABLED) void hasSeenWelcome();

export default function RootLayout() {
  // Native waits for the bundled brand font so no screen paints once in the system face and then jumps. Meanwhile the launch
  // curtain (M5) holds the splash's ground and mark: no frame of the app is ever blank.
  const fontsReady = useBrandFonts();
  const [sessionKnown, setSessionKnown] = useState(false);
  const markKnown = useMemo(() => () => setSessionKnown(true), []);
  return (
    <SafeAreaProvider>
      {fontsReady ? (
        <AppProviders>
          <DocumentLanguage />
          <SessionKnown onKnown={markKnown} />
          <AppNavigation />
        </AppProviders>
      ) : null}
      <BootCurtain ready={fontsReady && sessionKnown} enabled={BOOT_CURTAIN_ENABLED} />
    </SafeAreaProvider>
  );
}
