import { useEffect, useState, type ReactNode } from "react";
import { Appearance, StyleSheet, useWindowDimensions } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { EASE, Logo, MOTION, useReducedMotion } from "@rsvp/ui";
import { SPLASH_GROUND } from "./splash";

/** Where the D sits in the splash artwork (`assets/splash-icon.png`, 1024 px, drawn with `resizeMode: contain`): 430 px tall. */
const MARK_SHARE = 430 / 1024;

export type CurtainPhase = "hold" | "leaving" | "gone";

export interface BootCurtainProps {
  /** The first screen can be shown: fonts loaded and the session known. Without it the curtain still leaves after `MOTION.bootWaitMs`. */
  readonly ready: boolean;
  /** Off on the web (`boot-curtain-enabled.web.ts`) or in a test that renders a screen alone. */
  readonly enabled?: boolean;
}

/**
 * M5 · the launch curtain. iOS and Android hide the native splash as soon as React draws its first frame; this curtain is that
 * frame: the same ground (the splash colour of the system scheme, as the OS chose it) and the same D in the same place, so the
 * hand-off is invisible and no frame is ever blank, also while the brand font loads (the root layout used to draw nothing then).
 *
 * When the first screen is ready it leaves: the D dips a little, opens and fades while the ground fades and the screen appears
 * beneath. It never waits for data past `MOTION.bootWaitMs`, and leaving takes `MOTION.bootMs` (both under 1.2 s together).
 * With Reduce Motion it is removed in one frame, with no movement.
 *
 * BUG-18 safety: only this overlay moves, the screen below never does, and a timer unmounts the overlay when the animation
 * should have ended. If the UI thread drops the animation, the curtain still goes away on time and nothing stays hidden.
 */
export function BootCurtain({ ready, enabled = true }: BootCurtainProps): ReactNode {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  // The splash follows the system appearance, not the app's stored preference: the curtain starts where the splash ends.
  const [scheme] = useState<keyof typeof SPLASH_GROUND>(() => (Appearance.getColorScheme() === "dark" ? "dark" : "light"));
  const [phase, setPhase] = useState<CurtainPhase>(enabled ? "hold" : "gone");
  const [waited, setWaited] = useState(false);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (phase !== "hold") return undefined;
    const timer = setTimeout(() => setWaited(true), MOTION.bootWaitMs);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "hold" || !(ready || waited)) return undefined;
    if (reduced) { setPhase("gone"); return undefined; }
    setPhase("leaving");
    return undefined;
  }, [phase, ready, waited, reduced]);

  useEffect(() => {
    if (phase !== "leaving") return undefined;
    progress.value = withTiming(1, { duration: MOTION.bootMs, easing: Easing.bezier(...EASE.out) });
    const timer = setTimeout(() => setPhase("gone"), MOTION.bootMs);
    return () => clearTimeout(timer);
  }, [phase, progress]);

  const ground = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.3, 1], [1, 1, 0]) }));
  const mark = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.45, 1], [1, 1, 0]),
    transform: [{ scale: interpolate(progress.value, [0, 0.25, 1], [1, 0.94, 1.14]) }]
  }));

  if (phase === "gone") return null;
  const size = Math.round(Math.min(width, height) * MARK_SHARE);
  return (
    <Animated.View
      testID={`boot-curtain-${phase}`}
      pointerEvents={phase === "leaving" ? "none" : "auto"}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: SPLASH_GROUND[scheme] }, ground]}
    >
      <Animated.View style={mark}>
        <Logo variant="mark" tone={scheme === "dark" ? "onDark" : "ink"} height={size} decorative />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: "center", justifyContent: "center", zIndex: 10 } });
