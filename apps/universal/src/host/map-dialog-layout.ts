import { spacing } from "@rsvp/design-tokens";

/** The map dialog (web and native) is this wide at most. */
const DIALOG_WIDTH = 720;
const DIALOG_MAX_HEIGHT = 820;
/** Below this the search, the map and the actions do not fit one above the other (a landscape phone): the middle scrolls. */
const SHORT_BELOW = 560;
const MAP_MIN = 220;
const MAP_MIN_SHORT = 200;

export interface MapDialogLayout {
  readonly width: number;
  readonly height: number;
  /** No room for search, map and actions one above the other: the middle scrolls and the map keeps `mapMin`. */
  readonly short: boolean;
  readonly mapMin: number;
}

/**
 * V14 · The map dialog's box for the height the screen gives it (both platforms). The height is fixed, so the map takes what the search
 * and its results leave and is never pushed out of sight; the overlay's padding is taken off first.
 */
export function mapDialogLayout(available: number): MapDialogLayout {
  const room = Math.max(0, available - 2 * spacing[4]);
  const short = room < SHORT_BELOW;
  return { width: DIALOG_WIDTH, height: short ? room : Math.min(room, DIALOG_MAX_HEIGHT), short, mapMin: short ? MAP_MIN_SHORT : MAP_MIN };
}
