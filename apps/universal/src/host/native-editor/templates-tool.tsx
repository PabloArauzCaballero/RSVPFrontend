import type { ReactNode } from "react";
import { FlatList, Text, useWindowDimensions, View } from "react-native";
import { applyTemplateDocument, wearsLook } from "@rsvp/design-editor/core";
import type { TemplateChoice } from "@rsvp/design-editor/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { NavIcon, useColors, StatefulPressable } from "@rsvp/ui";
import type { Celebration, TranslatedEventType } from "@rsvp/query-hooks";
import { useT } from "../../platform/providers";
import { useStyles } from "../ui";
import { DesignLivePreview } from "../design-live-preview";
import type { DesignEditorSources } from "../design-editor-data";
import type { DesignSession } from "./use-design-session";
import { chosenStyle, SheetGroup, SheetStatus, smallText, useSourceList } from "./parts";

/** The thumbnail follows the screen: on an iPhone SE the whole card (picture and name) fits the half-height sheet without scrolling. */
const THUMB_SHARE = 0.18;
const THUMB_MIN = 120;
const THUMB_MAX = 232;
/** A phone's proportions (360 × 560 frame), so the cover reads as in the real invitation. */
const THUMB_RATIO = 0.64;
const NAME_LINE = 18;
/**
 * V-E · The narrowest picture: wide enough for the longest word of a template's name («Inauguración», 14 pt semibold) on one line, so
 * no name breaks inside a word («Minimalis-ta» on an iPhone SE). It grows with the system text size, so larger text never breaks it either.
 */
const THUMB_MIN_WIDTH = 116;
export const thumbSize = (windowHeight: number, fontScale = 1): { readonly width: number; readonly height: number } => {
  const height = Math.round(Math.min(THUMB_MAX, Math.max(THUMB_MIN, windowHeight * THUMB_SHARE)));
  return { width: Math.max(Math.round(height * THUMB_RATIO), Math.round(THUMB_MIN_WIDTH * Math.max(1, fontScale))), height };
};

/**
 * The real invitation in a template, small: the public site's renderer with the celebration's own names, date and photos, so the
 * host chooses by looking. It is a picture to choose by: hidden from the screen reader (the card names the template) and untouchable.
 */
function TemplateThumb({ celebration, eventType, template, size }: { readonly celebration: Celebration; readonly eventType: TranslatedEventType | undefined; readonly template: TemplateChoice; readonly size: { readonly width: number; readonly height: number } }): ReactNode {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size.width, height: size.height, overflow: "hidden", borderRadius: radius.md }}>
      <DesignLivePreview celebration={celebration} eventType={eventType} document={template.document} canvas="mobile" height={size.height} decorative />
    </View>
  );
}

/** «Plantillas»: one card per compatible template. A tap applies its look (one undo step); the host's own code is kept. */
export function TemplatesTool({ session, sources }: { readonly session: DesignSession; readonly sources: DesignEditorSources }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const [load, retry] = useSourceList(sources.templates);
  const window = useWindowDimensions();
  const size = thumbSize(window.height, window.fontScale);
  if (load.state !== "ready") return load.state === "loading" ? <SheetStatus busy text={t("designEditor.basic.template.loading")} /> : <SheetStatus text={t("designEditor.basic.template.failed")} retry={retry} retryLabel={t("designEditor.basic.retry")} />;
  if (load.items.length === 0) return <SheetStatus text={t("designEditor.basic.template.none")} />;
  return (
    <SheetGroup>
      <FlatList
        horizontal
        data={load.items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        // Each thumbnail is a page of the site: only the cards near the screen keep one.
        initialNumToRender={3}
        windowSize={2}
        maxToRenderPerBatch={2}
        removeClippedSubviews
        contentContainerStyle={{ gap: spacing[3], paddingVertical: spacing[1] }}
        accessibilityLabel={t("designEditor.basic.template.label")}
        renderItem={({ item }) => {
          const inUse = wearsLook(session.document, item.document);
          return (
            <StatefulPressable accessibilityRole="button" accessibilityState={{ selected: inUse }} aria-selected={inUse}
              accessibilityLabel={inUse ? t("designEditor.looks.templateInUse", { name: item.name }) : t("designEditor.looks.templateUse", { name: item.name })}
              onPress={() => session.edit(applyTemplateDocument(item.document))} testID={`template-card-${item.id}`}
              style={({ pressed }) => [{ width: size.width + 12, padding: 5, gap: spacing[2], borderRadius: radius.lg, opacity: pressed ? 0.85 : 1 }, chosenStyle(inUse, palette)]}>
              <TemplateThumb celebration={sources.celebration} eventType={sources.eventType} template={item} size={size} />
              <View style={{ minHeight: 32, justifyContent: "center", paddingHorizontal: spacing[1] }}>
                {/* Two lines of room for every name, so cards with short and long names line up. */}
                <Text numberOfLines={2} style={[styles.label, { minHeight: 2 * NAME_LINE, lineHeight: NAME_LINE }]}>{item.name}</Text>
                {inUse ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ flexDirection: "row", alignItems: "center", gap: 2 }}><NavIcon name="check" size={14} color={palette.text} /><Text style={[styles.muted, smallText]}>{t("designEditor.looks.inUse")}</Text></View> : null}
              </View>
            </StatefulPressable>
          );
        }}
      />
      {/* Under the cards: on a short screen the cards come first, whole, and the explanation after. */}
      <Text style={styles.muted}>{t("designEditor.native.templates.hint")}</Text>
    </SheetGroup>
  );
}
