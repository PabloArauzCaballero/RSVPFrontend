/*
 * Platform-neutral motion tokens. They live in a file WITHOUT a `.native`/`.web` variant on purpose: `motion.native.ts`
 * re-exporting from './motion' made Metro resolve './motion' to `motion.native.ts` itself on iOS/Android (platform
 * extensions win), an import of itself that overflowed the stack at startup. Both `motion.ts` and `motion.native.ts`
 * re-export from here.
 */
/**
 * Motion tokens of DOne (minimalist system, brief `minimalista-brief.md`): motion is nearly invisible. Entrances rise 12 px while
 * fading in over ~500 ms with `cubic-bezier(0.16, 1, 0.3, 1)`; lists cascade 70 ms per row; a press scales to 0.98.
 * Durations in milliseconds, distances in px, scales as ratios. Only `transform` and `opacity` are ever animated.
 * The check (`checkMs`) is the single celebratory gesture; the rest is functional motion.
 */
export const MOTION = {
  /** The check of the D draws itself (the one celebratory animation). */
  checkMs: 360,
  popMs: 260,
  /** Press feedback: instant on press-in, slightly slower release (animate-expo, emil-design-eng: 100-160 ms). */
  pressInMs: 90,
  pressOutMs: 160,
  pressScale: 0.98,
  /** With Reduce Motion the scale is replaced by this opacity so the press stays legible without movement. */
  pressReducedOpacity: 0.72,
  /** Entrances (lists, cards, the next step on Inicio): 400-600 ms, soft ease-out; exits are faster than entrances. Overlays use `overlayMs`. */
  enterMs: 500,
  exitMs: 160,
  enterDistance: 12,
  /** Sheets, dialogs and menus open quickly: they answer a tap. */
  overlayMs: 240,
  /** Steps of the 3-step flow: a direction-aware slide, the only place that moves sideways. */
  stepMs: 420,
  stepDistance: 16,
  /** Screen changes: a fade; a short rise only when the destination changes (peers never slide). */
  screenMs: 360,
  sectionMs: 220,
  screenDistance: 6,
  /** A loading skeleton appears only when the wait outlasts this; a faster load never flashes it (cached chunks, cached queries). */
  loadingDelayMs: 150,
  /** Lists: 70 ms between rows, at most 8 rows animate (560 ms of delay in total); the rest appear in place. */
  staggerMs: 70,
  staggerMax: 8,
  /** Loading skeleton: one slow opacity pulse on the whole group (the only loop, only while loading). */
  skeletonMs: 1400,
  skeletonLow: 0.6,
  /**
   * Launch (M5): the curtain that continues the native splash waits at most `bootWaitMs` for the session, then leaves in `bootMs`
   * (the mark dips, opens and fades with the ground). Both together stay under 1.2 s; with data ready it leaves at once.
   */
  bootWaitMs: 500,
  bootMs: 560,
  /** Welcome pages: the drawing of the page lags `pageShift` px behind the swipe and settles at 1 (`pageScale` at the edges). */
  pageShift: 48,
  pageScale: 0.94
} as const;

/** Minimum touch target in px (WCAG 2.2 AA 2.5.8 with margin; the product rule is 44). */
export const MIN_TARGET = 44;

/** Curves as cubic-bezier control points. `out` is the strong ease-out for entering/exiting; `inOut` for movement on screen. */
export const EASE = {
  out: [0.16, 1, 0.3, 1],
  inOut: [0.77, 0, 0.175, 1]
} as const;

export type EaseName = keyof typeof EASE;
export const cssEase = (name: EaseName = 'out'): string => `cubic-bezier(${EASE[name].join(', ')})`;

/** Where the element comes from: `down` rises from below, `up` descends from above, `left`/`right` slide in sideways. */
export type MotionDirection = 'up' | 'down' | 'left' | 'right' | 'none';

export function offsetFor(direction: MotionDirection, distance: number): { x: number; y: number } {
  switch (direction) {
    case 'down': return { x: 0, y: distance };
    case 'up': return { x: 0, y: -distance };
    case 'left': return { x: -distance, y: 0 };
    case 'right': return { x: distance, y: 0 };
    default: return { x: 0, y: 0 };
  }
}

/** Delay of the row at `index` (ms), or `undefined` when it is past the cap and should appear without animating. */
export function staggerDelay(index: number, max: number = MOTION.staggerMax, stepMs: number = MOTION.staggerMs): number | undefined {
  return index >= 0 && index < max ? index * stepMs : undefined;
}
