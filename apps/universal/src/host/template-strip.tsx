import { useRef, type ReactNode } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { themeFromTemplate } from "@rsvp/celebration-theme/model";
import { radius, spacing } from "@rsvp/design-tokens";
import type { Template } from "@rsvp/query-hooks";
import { fonts, NavIcon, StatefulPressable, useColors } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { asTemplateDocument } from "./template-document";
import { useStyles } from "./ui";

/**
 * AN-10 · the styles in sight on a phone: one row to slide, above the preview. Each miniature is drawn from the style's own colours and
 * letter with the celebration's name; it loads nothing (no page of the site per card), so the row is there at once and also without a
 * connection. The real invitation in the chosen style is the preview right below.
 */

const CARD_WIDTH = 104;
const DRAWING_HEIGHT = 92;
const NAME_LINE = 18;
const GAP = spacing[3];

/** The style's letter where the platform has it: the web takes the stack, a phone its own serif or DOne's sans. */
function headingFont(stack: string): string | undefined {
  if (Platform.OS === "web") return stack;
  const serif = /serif/iu.test(stack) && !/sans-serif/iu.test(stack);
  return serif ? (Platform.OS === "ios" ? "Georgia" : "serif") : fonts.sans;
}

function Drawing({ template, title }: { readonly template: Template; readonly title: string }): ReactNode {
  const { palette, typography } = themeFromTemplate(asTemplateDocument(template), []);
  const font = headingFont(typography.heading);
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: DRAWING_HEIGHT, borderRadius: radius.md, overflow: "hidden", backgroundColor: palette.canvas, alignItems: "center", justifyContent: "center", gap: spacing[2], paddingHorizontal: spacing[2] }}>
      <View style={{ width: 24, height: 2, backgroundColor: palette.accent }} />
      {/* A picture of a title, not text to read: it keeps its size with large system text, and the card's name grows instead. */}
      <Text allowFontScaling={false} numberOfLines={2} style={{ color: palette.text, ...(font ? { fontFamily: font } : {}), fontSize: 14, lineHeight: 17, textAlign: "center" }}>{title}</Text>
      <View style={{ width: 44, height: 3, borderRadius: 2, backgroundColor: palette.muted, opacity: 0.6 }} />
      <View style={{ width: 52, height: 10, borderRadius: 5, backgroundColor: palette.accent }} />
    </View>
  );
}

export function TemplateStrip({ templates, value, current, title, onChange }: { readonly templates: readonly Template[]; readonly value: string | null; /** The style the invitation uses now. */ readonly current: string | null; readonly title: string; readonly onChange: (id: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const scroller = useRef<ScrollView>(null);
  const placed = useRef(false);
  /** Opens with the style in use in sight, once: later the row stays where the person left it. */
  const place = (): void => {
    if (placed.current) return;
    placed.current = true;
    const index = templates.findIndex((template) => template.id === value);
    if (index > 1) scroller.current?.scrollTo({ x: index * (CARD_WIDTH + GAP) - CARD_WIDTH / 2, y: 0, animated: false });
  };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t("host.templates.list")} testID="template-strip">
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={place} contentContainerStyle={{ gap: GAP, paddingVertical: spacing[1], paddingHorizontal: 2 }}>
        {templates.map((template) => {
          const selected = template.id === value;
          const inUse = template.id === current;
          return (
            <StatefulPressable key={template.id} accessibilityRole="radio" aria-checked={selected} accessibilityLabel={inUse ? `${template.name} · ${t("host.templates.current")}` : template.name} onPress={() => onChange(template.id)} testID={`style-${template.id}`}
              style={({ pressed }) => ({ width: CARD_WIDTH, padding: 4, gap: spacing[1], borderRadius: radius.lg, borderWidth: 2, borderColor: selected ? palette.primary : palette.border, backgroundColor: palette.surface, opacity: pressed ? 0.85 : 1 })}>
              <Drawing template={template} title={title} />
              <View style={{ minHeight: 2 * NAME_LINE, paddingHorizontal: 2 }}>
                <Text numberOfLines={inUse ? 1 : 2} style={[styles.body, { fontSize: 14, lineHeight: NAME_LINE, fontWeight: selected ? "600" : "400" }]}>{template.name}</Text>
                {inUse ? <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}><NavIcon name="check" size={14} color={palette.text} /><Text style={[styles.muted, { fontSize: 13, lineHeight: NAME_LINE }]}>{t("host.templates.current")}</Text></View> : null}
              </View>
            </StatefulPressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
