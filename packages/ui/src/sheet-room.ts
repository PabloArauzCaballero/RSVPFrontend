import { useContext } from 'react';
import { Platform } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { spacing } from '@rsvp/design-tokens';

/** A bottom sheet never grows past this share of the window: the rest scrolls inside it, and the scrim above stays tappable to close (V37). */
const SHEET_MAX_HEIGHT_RATIO = 0.8;
/** Smallest cap a sheet keeps on a very short window (a phone on its side), so a few rows always show. */
const SHEET_MIN_HEIGHT = 240;

/**
 * Room under a bottom sheet's last row (V37). The phone's home indicator (iPhone) or gesture bar must not sit on the last option:
 * native reads the device's safe area from the app's SafeAreaProvider; the web asks the browser (`env(safe-area-inset-bottom)`).
 * Never less than the old fixed margin (24). The only copy: the sheets of `FilterSelect`, `OverflowMenu` and `SearchableSelect` use it.
 */
export function useSheetBottom(): number {
  const insets = useContext(SafeAreaInsetsContext);
  if (Platform.OS === 'web') return `max(${spacing[6]}px, env(safe-area-inset-bottom))` as unknown as number;
  return Math.max(spacing[6], (insets?.bottom ?? 0) + spacing[2]);
}

/** Tallest a bottom sheet may be in a window this tall: a long list scrolls inside it instead of running off the top of the screen (V37). */
export const sheetMaxHeight = (windowHeight: number): number => Math.max(SHEET_MIN_HEIGHT, Math.round(windowHeight * SHEET_MAX_HEIGHT_RATIO));
