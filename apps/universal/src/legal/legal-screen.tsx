import { useRef, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { LEGAL_DOCUMENTS, isDraftLegalVersion, legalBlocks, legalSegments, type LegalDocument } from "@rsvp/i18n";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { Logo, fonts, useColors, useReducedMotion } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { moveFocus } from "../platform/move-focus";
import { TextLink, useAuthFocusRing, useAuthStyles } from "../auth/auth-ui";

export { isDraftLegalVersion };

/** Comfortable reading on a phone: ~16–17 px text with generous leading, never wider than a line of ~70 characters. */
const READING_WIDTH = 680;
const BODY_SIZE = 17;
const BODY_LEADING = 28;

/**
 * B6 / L5 · The privacy policy or the terms inside the app (web, iOS and Android, without the public site). Same copy, order and
 * section anchors as seo-web's /privacidad and /terminos, from `@rsvp/i18n`. The index jumps to each section (scroll plus screen-reader
 * focus on its heading), without animation when the person asked for reduced motion.
 */
export function LegalScreen({ document, onNavigate }: { readonly document: LegalDocument; readonly onNavigate: (href: string) => void }): ReactNode {
  const auth = useAuthStyles();
  const focusRing = useAuthFocusRing();
  const palette = useColors();
  const reduced = useReducedMotion();
  const t = useT();
  const version = t("legal.version");
  const other: LegalDocument = document === "privacy" ? "terms" : "privacy";
  const { sections } = LEGAL_DOCUMENTS[document];

  const scroll = useRef<ScrollView>(null);
  const columnY = useRef(0);
  const offsets = useRef(new Map<string, number>());
  const headings = useRef(new Map<string, Text | null>());

  const jump = (anchor: string): void => {
    const y = offsets.current.get(anchor);
    if (y === undefined) return;
    // The screen scrolls the heading into place itself, so the web's own focus scroll (which centers it) must not compete.
    moveFocus(headings.current.get(anchor) ?? null, { preventScroll: true });
    scroll.current?.scrollTo({ y: Math.max(0, columnY.current + y - spacing[4]), animated: !reduced });
  };
  const measure = (anchor: string) => (event: LayoutChangeEvent): void => { offsets.current.set(anchor, event.nativeEvent.layout.y); };

  const text = { color: palette.text, fontSize: BODY_SIZE, lineHeight: BODY_LEADING, fontFamily: fonts.sans } as const;
  const muted = { color: palette.textMuted, fontFamily: fonts.sans } as const;
  const rich = (value: string): ReactNode => legalSegments(value).map((segment, index) => segment.placeholder
    ? <Text key={index} style={{ backgroundColor: palette.accentMuted, color: palette.text, fontWeight: "600" }}>{segment.text}</Text>
    : segment.text);

  return (
    <ScrollView ref={scroll} style={auth.root} contentContainerStyle={auth.panelContentNarrow}>
      <View onLayout={(event) => { columnY.current = event.nativeEvent.layout.y; }} style={{ width: "100%", maxWidth: READING_WIDTH, gap: spacing[8] }}>
        <View style={{ gap: spacing[4] }}>
          <Logo tone="auto" height={28} />
          {isDraftLegalVersion(version)
            ? <View role="note" testID="legal-draft" style={[styles.draft, { borderColor: palette.border, borderLeftColor: palette.warning, backgroundColor: palette.surfaceMuted }]}><Text style={[auth.bannerText, { fontWeight: "600" }]}>{t("legal.draftBanner")}</Text></View>
            : null}
          <Text accessibilityRole="header" aria-level={1} style={auth.title}>{t(`legal.${document}.title`)}</Text>
          <Text style={[muted, { fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm }]}>{t("legal.updated", { version, date: t("legal.effectiveDate") })}</Text>
          <Text style={[text, { fontSize: 18, lineHeight: 29 }]}>{t(`legal.${document}.lead`)}</Text>
        </View>

        <View onLayout={measure("indice")} role="navigation" aria-label={t("legal.contents")} style={[styles.toc, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text ref={(node) => { headings.current.set("indice", node); }} accessibilityRole="header" aria-level={2} style={[text, { fontWeight: "600", marginBottom: spacing[1] }]}>{t("legal.contents")}</Text>
          <View accessibilityRole="list">
            {sections.map((section, index) => {
              const heading = t(`legal.${document}.sections.${section}.heading`);
              return (
                <View key={section} role="listitem">
                  <Pressable accessibilityRole="link" accessibilityLabel={`${index + 1}. ${heading}`} testID={`legal-toc-${section}`} onPress={() => jump(section)} style={({ pressed }) => [styles.tocItem, focusRing, pressed && { opacity: 0.6 }]}>
                    <Text aria-hidden style={[muted, styles.tocNumber, { fontSize: 15, lineHeight: 22 }]}>{index + 1}.</Text>
                    <Text style={[text, { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 22, textDecorationLine: "underline", textDecorationColor: palette.border }]}>{heading}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>

        {sections.map((section, index) => (
          <View key={section} nativeID={section} onLayout={measure(section)} style={[styles.section, { borderTopColor: palette.border }]}>
            <Text ref={(node) => { headings.current.set(section, node); }} accessibilityRole="header" aria-level={2} style={[text, styles.heading]}>
              <Text aria-hidden style={muted}>{index + 1}. </Text>{t(`legal.${document}.sections.${section}.heading`)}
            </Text>
            {legalBlocks(t(`legal.${document}.sections.${section}.body`)).map((block, blockIndex) => block.kind === "heading"
              ? <Text key={blockIndex} accessibilityRole="header" aria-level={3} style={[text, { fontWeight: "600", marginTop: spacing[2] }]}>{block.text}</Text>
              : block.kind === "paragraph"
                ? <Text key={blockIndex} style={text}>{rich(block.text)}</Text>
                : <View key={blockIndex} accessibilityRole="list" style={{ gap: spacing[2] }}>{block.items.map((item) => (
                    <View key={item} role="listitem" style={{ flexDirection: "row", gap: spacing[3] }}>
                      <Text aria-hidden style={[text, muted]}>•</Text>
                      <Text style={[text, { flex: 1, minWidth: 0 }]}>{rich(item)}</Text>
                    </View>
                  ))}</View>)}
          </View>
        ))}

        <View style={[styles.footer, { borderTopColor: palette.border }]}>
          <TextLink label={t("legal.backToTop")} onPress={() => jump("indice")} />
          <TextLink label={t(`legal.links.${other}`)} onPress={() => onNavigate(LEGAL_DOCUMENTS[other].path)} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  draft: { borderWidth: 1, borderLeftWidth: 4, borderRadius: radius.md, padding: spacing[4] },
  toc: { borderWidth: 1, borderRadius: radius.lg, paddingVertical: spacing[4], paddingHorizontal: spacing[4], gap: spacing[1] },
  tocItem: { flexDirection: "row", gap: spacing[2], minHeight: 44, alignItems: "center", paddingVertical: spacing[1], borderRadius: radius.sm },
  tocNumber: { minWidth: 26, fontVariant: ["tabular-nums"] },
  section: { gap: spacing[3], paddingTop: spacing[6], borderTopWidth: StyleSheet.hairlineWidth },
  heading: { fontSize: 21, lineHeight: 28, fontWeight: "600", letterSpacing: -0.3 },
  footer: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing[6], paddingTop: spacing[6], borderTopWidth: StyleSheet.hairlineWidth }
});
