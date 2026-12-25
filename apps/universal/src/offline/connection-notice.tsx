import { useEffect, useRef, type ReactNode } from "react";
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import type { AppLocale } from "@rsvp/i18n";
import { fonts, useThemedStyles, type Palette } from "@rsvp/ui";
import { useLocale, useT } from "../platform/providers";
import { useConnection } from "./offline-context";

const createStyles = (palette: Palette) => StyleSheet.create({
  strip: { backgroundColor: palette.surfaceMuted, borderBottomWidth: 1, borderBottomColor: palette.border, paddingHorizontal: spacing[5], paddingVertical: spacing[2] },
  text: { color: palette.text, fontSize: 14, lineHeight: 20, fontFamily: fonts.sans, fontVariant: ["tabular-nums"] }
});

/**
 * When the data was read, on the clock the person is looking at: it is a moment of this phone, not of the event, so it is the one hour of
 * the app that does not use the celebration's zone. `today` is false for a reading of another day, which carries its date.
 */
export function readingTime(at: number, locale: AppLocale, now: number): { readonly today: boolean; readonly text: string } {
  const today = new Date(at).toDateString() === new Date(now).toDateString();
  const hour: Intl.DateTimeFormatOptions = locale === "en-US" ? { hour: "numeric", minute: "2-digit" } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  return { today, text: new Intl.DateTimeFormat(locale, today ? hour : { day: "numeric", month: "short", ...hour }).format(at) };
}

/**
 * The one place that says DOne cannot be reached and how old what is on screen is. A line of the frame, in the flow: it covers nothing. The
 * container stays mounted empty, so a screen reader announces the line when it appears.
 */
export function ConnectionNotice(): ReactNode {
  const s = useThemedStyles(createStyles);
  const t = useT();
  const locale = useLocale();
  const { problem, dataAt } = useConnection();
  const reading = problem && dataAt !== null ? readingTime(dataAt, locale, Date.now()) : null;
  const text = !problem ? "" : reading ? t(reading.today ? "connection.withTime" : "connection.withDate", { state: t(`connection.${problem}`), time: reading.text }) : t(`connection.${problem}`);
  // iOS has no live regions: it is told when the state changes, not every time the hour does.
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (told.current === problem) return;
    const before = told.current;
    told.current = problem;
    if (Platform.OS === "ios" && (problem || before)) AccessibilityInfo.announceForAccessibility(problem ? text : t("connection.back"));
  }, [problem, text, t]);
  return (
    <View accessibilityLiveRegion="polite" testID="connection-status">
      {problem ? <View style={s.strip} testID={`connection-${problem}`}><Text style={s.text}>{text}</Text></View> : null}
    </View>
  );
}
