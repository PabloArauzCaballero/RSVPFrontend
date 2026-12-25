import type { ReactNode } from "react";
import { Platform, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { chips, radius, spacing } from "@rsvp/design-tokens";
import { fonts, useColors, useTheme } from "@rsvp/ui";
import type { GuestGroupSummary, RsvpStatus } from "@rsvp/query-hooks";
import { useT } from "../../platform/providers";
import { FilterSelect, useStyles } from "../ui";

export type StatusFilterValue = RsvpStatus | "ALL";
const NARROW = 480;
const SEARCH_MAX = 100;
const PAIRS: readonly (readonly StatusFilterValue[])[] = [["ALL", "CONFIRMED"], ["PENDING", "DECLINED"]];
const GAP = 6;
/** From this size of text on, the two boxes of a pair may not fit side by side on the narrowest phone. */
const LARGE_TEXT = 1.5;
const DOT = { CONFIRMED: "yes", PENDING: "wait", DECLINED: "no" } as const;

/**
 * AN-1 · the totals ARE the filter: «75 confirmaron» is pressed to see those 75. One row on a 360 px phone. Every box is as wide as its own words
 * and never narrower, so with large text the pairs go one under the other (and, larger still, box by box) instead of the words leaving their box.
 * A pair only wraps when the text is that large: on iOS and Android a row that may wrap inside another one is given the height of two lines even
 * when it needs one, and left an empty stretch over the list. A browser does not tell its text size and measures it right.
 * The chosen one has a thicker border and heavier words, never only a colour.
 */
export function StatusTotals({ counts, value, onChange }: { readonly counts: Readonly<Record<StatusFilterValue, number>>; readonly value: StatusFilterValue; readonly onChange: (value: StatusFilterValue) => void }): ReactNode {
  const t = useT();
  const palette = useColors();
  const { scheme } = useTheme();
  const { fontScale } = useWindowDimensions();
  const pairWrap = Platform.OS === "web" || fontScale >= LARGE_TEXT ? "wrap" : "nowrap";
  return (
    <View role="radiogroup" accessibilityLabel={t("guests.list.filterLabel")} testID="guest-totals" style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
      {PAIRS.map((pair) => (
        <View key={pair[0]} style={{ flexDirection: "row", flexWrap: pairWrap, gap: GAP, flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
          {pair.map((status) => {
            const on = status === value;
            const words = t(`guests.list.tally.${status}`, { count: counts[status] });
            return (
              <Pressable key={status} role="radio" aria-checked={on} accessibilityLabel={`${counts[status]} ${words}`} onPress={() => onChange(status)} testID={`status-${status}`}
                style={{ flexGrow: 1, flexShrink: 0, maxWidth: "100%", minHeight: 52, alignItems: "center", justifyContent: "center", paddingVertical: spacing[1], paddingHorizontal: 4, borderRadius: radius.md, borderWidth: on ? 2 : 1, margin: on ? 0 : 1, borderColor: on ? palette.primary : palette.border, backgroundColor: on ? palette.primaryMuted : palette.surface }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  {status === "ALL" ? null : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: chips[scheme][DOT[status]].dot }} />}
                  <Text style={{ color: palette.text, fontSize: 18, lineHeight: 22, fontWeight: "600", fontFamily: fonts.sans, fontVariant: ["tabular-nums"] }}>{counts[status]}</Text>
                </View>
                <Text style={{ color: on ? palette.text : palette.textMuted, fontSize: 12, lineHeight: 16, fontWeight: on ? "600" : "500", fontFamily: fonts.sans, textAlign: "center" }}>{words}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** The search and, when the host has groups, the group filter beside it: one row, so the list starts higher. */
export function GuestSearch({ groups, search, onSearch, onTyping, group, onGroup }: { readonly groups: readonly GuestGroupSummary[]; readonly search: string; readonly onSearch: (value: string) => void; /** The keyboard of the search opened or closed. */ readonly onTyping: (typing: boolean) => void; readonly group: string; readonly onGroup: (value: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const narrow = useWindowDimensions().width < NARROW;
  return (
    <View accessibilityRole="search" testID="guest-filters" style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <TextInput accessibilityLabel={t("guests.list.search")} placeholder={t(narrow ? "guests.list.searchShort" : "guests.list.search")} placeholderTextColor={palette.textMuted} value={search} onChangeText={onSearch} onFocus={() => onTyping(true)} onBlur={() => onTyping(false)} autoCapitalize="none" autoCorrect={false} returnKeyType="search" maxLength={SEARCH_MAX} style={styles.input} testID="guest-search" />
      </View>
      {groups.length === 0 && group === "" ? null : (
        <View style={{ maxWidth: narrow ? "34%" : 240, flexShrink: 0, minWidth: 0 }}>
          <FilterSelect testID="group-filter" label={t("guests.list.groupFilter")} value={group} onChange={onGroup} options={[{ value: "", label: t(narrow ? "guests.list.groupShort" : "guests.list.allGroups") }, ...groups.map((item) => ({ value: item.id, label: item.name, count: item.memberCount }))]} />
        </View>
      )}
    </View>
  );
}
