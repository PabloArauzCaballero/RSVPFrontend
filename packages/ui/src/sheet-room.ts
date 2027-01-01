import { useContext } from 'react';
import { Platform } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { spacing } from '@rsvp/design-tokens';

/** A bottom sheet never grows past this share of the window: the rest scrolls inside it, and the scrim above stays tappable to close (V37). */
const SHEET_MAX_HEIGHT_RATIO = 0.8;
/** Smallest cap a sheet keeps on a very short window (a phone on its side), so a few rows always show. */
const SHEET_MIN_HEIGHT = 240;

/** How much room a sheet keeps under its last row: never less than `min`, and `gap` more than the device's bottom safe area. */
export interface SheetBottomOptions {
  readonly min?: number;
  readonly gap?: number;
}

/**
 * Room under a bottom sheet's last row (V37, V39). The phone's home indicator (iPhone) or gesture bar must not sit on the last option:
 * native reads the device's safe area from the app's SafeAreaProvider; the web asks the browser (`env(safe-area-inset-bottom)`), with the
 * same formula on both. The only copy of this calculation: `FilterSelect`, `OverflowMenu`, `SearchableSelect`
 * and the host's "More" sheet use the defaults (24, and 8 over the safe area);
 * only the e-mail invitations sheet passes its own numbers (20, and 12 over the safe area).
 */
export function useSheetBottom({ min = spacing[6], gap = spacing[2] }: SheetBottomOptions = {}): number {
  const insets = useContext(SafeAreaInsetsContext);
  if (Platform.OS === 'web') return `max(${min}px, calc(${gap}px + env(safe-area-inset-bottom)))` as unknown as number;
  return Math.max(min, (insets?.bottom ?? 0) + gap);
}

/** Tallest a bottom sheet may be in a window this tall: a long list scrolls inside it instead of running off the top of the screen (V37). */
export const sheetMaxHeight = (windowHeight: number): number => Math.max(SHEET_MIN_HEIGHT, Math.round(windowHeight * SHEET_MAX_HEIGHT_RATIO));
