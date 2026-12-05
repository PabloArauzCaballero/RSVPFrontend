import { Children, isValidElement, type PropsWithChildren, type ReactNode } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { fonts, NavIcon, PressFeedback, useColors, useThemedStyles, type Palette } from "@rsvp/ui";

/**
 * Grouped settings rows (iOS «inset grouped» list), drawn with the product's own tokens: a short label above a card, rows
 * of at least 52 px split by inset hairlines, a drawn chevron for rows that open a screen. Never colour alone: the danger
 * row is red and says what it does; the chevron is decorative (the row's role says it navigates).
 */

const ROW_HEIGHT = 52;
const CHEVRON = 8;
const ICON = 20;
const fontFamily = fonts.sans;
const ring = (color: string): object => Platform.select({ web: { outlineColor: color, outlineWidth: 2, outlineOffset: -2 }, default: {} }) as object;

const createRowStyles = (palette: Palette) => StyleSheet.create({
  group: { gap: spacing[2] },
  groupTitle: { color: palette.textMuted, fontSize: typography.fontSize.sm, fontWeight: "600", letterSpacing: 0.2, fontFamily, paddingHorizontal: spacing[4] },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, overflow: "hidden" },
  row: { minHeight: ROW_HEIGHT, flexDirection: "row", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[4], paddingVertical: spacing[3] },
  separator: { height: StyleSheet.hairlineWidth || 1, backgroundColor: palette.border, marginLeft: spacing[4] },
  text: { flex: 1, minWidth: 0, gap: 2 },
  label: { color: palette.text, fontSize: typography.fontSize.base, lineHeight: 22, fontWeight: "500", fontFamily },
  hint: { color: palette.textMuted, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, fontFamily },
  danger: { color: palette.danger, fontWeight: "600" },
  block: { paddingHorizontal: spacing[4], paddingVertical: spacing[4], gap: spacing[2] }
});

/** A titled card of rows. The children are rows or blocks; a hairline goes between two of them. */
export function SettingsGroup({ title, testID, children }: PropsWithChildren<{ readonly title?: string; readonly testID?: string }>): ReactNode {
  const s = useThemedStyles(createRowStyles);
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={s.group} testID={testID}>
      {title ? <Text accessibilityRole="header" aria-level={2} style={s.groupTitle}>{title}</Text> : null}
      <View role="list" style={s.card}>
        {items.map((child, index) => (
          <View role="listitem" key={child.key ?? index}>
            {index > 0 ? <View aria-hidden style={s.separator} /> : null}
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * One row. With `onPress` it is a link (or a button with `kind="action"`), 52 px tall, with a chevron when it opens a screen.
 * Without `onPress` it is a disabled-looking line with its hint, never a dead button.
 */
export function SettingsRow({ label, hint, icon, onPress, kind = "link", tone = "default", testID }: { readonly label: string; readonly hint?: string; readonly icon?: string; readonly onPress?: () => void; readonly kind?: "link" | "action"; readonly tone?: "default" | "danger"; readonly testID?: string }): ReactNode {
  const s = useThemedStyles(createRowStyles);
  const palette = useColors();
  const danger = tone === "danger";
  const body = (
    <View style={s.row}>
      {icon ? <NavIcon name={icon} size={ICON} color={danger ? palette.danger : palette.textMuted} /> : null}
      <View style={s.text}>
        <Text style={[s.label, danger && s.danger, !onPress && { color: palette.textMuted }]}>{label}</Text>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
      </View>
      {onPress && kind === "link" ? <View aria-hidden style={{ width: CHEVRON, height: CHEVRON, borderTopWidth: 2, borderRightWidth: 2, borderColor: palette.textMuted, transform: [{ rotate: "45deg" }], marginRight: 2 }} /> : null}
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    // No accessibilityLabel: the name is the row's own visible text (label, then hint), so it can never differ from what is on screen (WCAG 2.5.3,
    // axe label-content-name-mismatch). iOS and Android read the texts of the pressable in order, as the web does.
    <PressFeedback hoverTint accessibilityRole={kind === "link" ? "link" : "button"} onPress={onPress} testID={testID} style={ring(palette.primary)}>
      {body}
    </PressFeedback>
  );
}

/** Free content inside a group (the theme or language choice), padded like a row. */
export function SettingsBlock({ children, testID }: PropsWithChildren<{ readonly testID?: string }>): ReactNode {
  const s = useThemedStyles(createRowStyles);
  return <View style={s.block} testID={testID}>{children}</View>;
}
