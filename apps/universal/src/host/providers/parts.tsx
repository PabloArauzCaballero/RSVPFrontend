import { useState, type ReactNode } from "react";
import { Image, Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { celebrationCityHint, cityBySlug, PROVIDER_CITIES, type Celebration } from "@rsvp/query-hooks";
import { EmptyState, fonts, useColors, useTheme } from "@rsvp/ui";
import { ActionButton } from "../ui";
import { categoryArt, CATEGORY_TILE_SIZE } from "./category-art";

/**
 * P2 · pieces shared by the Inicio section and the providers screens. No movement anywhere: the row scrolls under the finger only, nothing
 * enters, slides, pulses or plays by itself (Operate surface; `rsvp-motion-design` decision recorded in the lane's evidence).
 */

export const MIN_TOUCH = 44;
export const MINOR_PER_UNIT = 100;

/** The city of the celebration the catalogue serves, when its content names one; undefined is «all of Bolivia», never a guess. */
export const celebrationCity = (celebration: Pick<Celebration, "content">): string | undefined => celebrationCityHint(celebration.content, PROVIDER_CITIES);
/** The city's name for a catalogue slug; an unknown slug is shown as it came (never empty). */
export const cityName = (slug: string): string => cityBySlug(slug)?.name ?? slug;

/**
 * The city the screen asks for: `ciudad` in the address wins («bolivia» is the explicit whole country); otherwise the celebration's city.
 * An unknown slug in the address is ignored (the celebration's city, or the country).
 */
export function resolveCity(param: string | undefined, fallback: string | undefined): string | undefined {
  if (param === "bolivia") return undefined;
  if (param && cityBySlug(param)) return param;
  return fallback;
}

/** A calendar day (YYYY-MM-DD) said in words without moving it to another zone: the day is the celebration's own. */
export function dayLabel(day: string, locale: string): string {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return day;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month - 1, date));
}

/** The 3D tile of a category in the scheme on screen; a category without art gets its initial on a quiet square. Decorative: its name is always written next to it. */
export function CategoryTile({ slug, name, size = CATEGORY_TILE_SIZE }: { readonly slug: string; readonly name: string; readonly size?: number }): ReactNode {
  const { scheme, palette } = useTheme();
  const art = categoryArt(slug, scheme);
  const box = { width: size, height: size, borderRadius: radius.lg, overflow: "hidden" as const };
  if (art) return <Image source={art} style={box} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors testID={`host-category-art-${slug}`} />;
  return (
    <View aria-hidden style={[box, { alignItems: "center", justifyContent: "center", backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border }]}>
      <Text style={{ color: palette.text, fontFamily: fonts.display, fontSize: size / 2.6 }}>{Array.from(name.trim())[0]?.toLocaleUpperCase() ?? ""}</Text>
    </View>
  );
}

/** A provider's picture (photo or logo); a missing or broken file shows the initial instead, at the same size, so the list never jumps. */
export function ProviderPicture({ uri, name, width, height, contain = false }: { readonly uri: string | undefined; readonly name: string; readonly width: number | `${number}%`; readonly height?: number; readonly contain?: boolean }): ReactNode {
  const palette = useColors();
  const [failed, setFailed] = useState<string>();
  const box = { width, ...(height ? { height } : { aspectRatio: 4 / 3 }), borderRadius: radius.md, backgroundColor: palette.surfaceMuted, overflow: "hidden" as const };
  if (!uri || failed === uri) {
    return <View aria-hidden style={[box, { alignItems: "center", justifyContent: "center" }]}><Text style={{ color: palette.textMuted, fontFamily: fonts.display, fontSize: 28 }}>{Array.from(name.trim())[0]?.toLocaleUpperCase() ?? ""}</Text></View>;
  }
  return <View style={box}><Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode={contain ? "contain" : "cover"} accessible={false} accessibilityIgnoresInvertColors onError={() => setFailed(uri)} /></View>;
}

/** Static placeholder blocks at the height of what is coming, announced as busy. Nothing pulses. */
export function Placeholder({ label, heights, testID }: { readonly label: string; readonly heights: readonly number[]; readonly testID: string }): ReactNode {
  const palette = useColors();
  return <View role="status" aria-busy accessibilityLabel={label} style={{ gap: spacing[3] }} testID={testID}>{heights.map((height, index) => <View key={index} style={{ height, borderRadius: radius.lg, backgroundColor: palette.surfaceMuted }} />)}</View>;
}

/** An empty or failed state with its one way forward. */
export function StateBlock({ testID, illustration, title, body, action, secondary }: { readonly testID: string; readonly illustration: "offline" | "emptySearch" | "notFound"; readonly title: string; readonly body: string; readonly action?: { readonly label: string; readonly icon: string; readonly onPress: () => void; readonly testID: string }; readonly secondary?: { readonly label: string; readonly icon: string; readonly onPress: () => void; readonly testID: string } }): ReactNode {
  return (
    <View role="status" style={{ gap: spacing[3] }} testID={testID}>
      <EmptyState illustration={illustration} title={title} body={body} />
      {action ? <ActionButton icon={action.icon} label={action.label} onPress={action.onPress} testID={action.testID} /> : null}
      {secondary ? <ActionButton icon={secondary.icon} variant="secondary" label={secondary.label} onPress={secondary.onPress} testID={secondary.testID} /> : null}
    </View>
  );
}
