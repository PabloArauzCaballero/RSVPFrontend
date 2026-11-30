import type { ReactNode } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { applyTemplateDocument, wearsLook } from "@rsvp/design-editor/core";
import type { TemplateChoice } from "@rsvp/design-editor/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { NavIcon, useColors } from "@rsvp/ui";
import type { Celebration, TranslatedEventType } from "@rsvp/query-hooks";
import { useT } from "../../platform/providers";
import { useStyles } from "../ui";
import { DesignLivePreview } from "../design-live-preview";
import type { DesignEditorSources } from "../design-editor-data";
import type { DesignSession } from "./use-design-session";
import { chosenStyle, SheetGroup, SheetStatus, smallText, useSourceList } from "./parts";

const CARD_WIDTH = 148;
const THUMB_HEIGHT = 232;

/**
 * The real invitation in a template, small: the public site's renderer with the celebration's own names, date and photos, so the
 * host chooses by looking. It is a picture to choose by: hidden from the screen reader (the card names the template) and untouchable.
 */
function TemplateThumb({ celebration, eventType, template }: { readonly celebration: Celebration; readonly eventType: TranslatedEventType | undefined; readonly template: TemplateChoice }): ReactNode {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: CARD_WIDTH, height: THUMB_HEIGHT, overflow: "hidden", borderRadius: radius.md }}>
      <DesignLivePreview celebration={celebration} eventType={eventType} document={template.document} canvas="mobile" height={THUMB_HEIGHT} />
    </View>
  );
}

/** «Plantillas»: one card per compatible template. A tap applies its look (one undo step); the host's own code is kept. */
export function TemplatesTool({ session, sources }: { readonly session: DesignSession; readonly sources: DesignEditorSources }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const [load, retry] = useSourceList(sources.templates);
  if (load.state !== "ready") return load.state === "loading" ? <SheetStatus busy text={t("designEditor.basic.template.loading")} /> : <SheetStatus text={t("designEditor.basic.template.failed")} retry={retry} retryLabel={t("designEditor.basic.retry")} />;
  if (load.items.length === 0) return <SheetStatus text={t("designEditor.basic.template.none")} />;
  return (
    <SheetGroup hint={t("designEditor.native.templates.hint")}>
      <FlatList
        horizontal
        data={load.items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        // Each thumbnail is a page of the site: only the cards near the screen keep one.
        initialNumToRender={3}
        windowSize={3}
        removeClippedSubviews
        contentContainerStyle={{ gap: spacing[3], paddingVertical: spacing[1] }}
        accessibilityLabel={t("designEditor.basic.template.label")}
        renderItem={({ item }) => {
          const inUse = wearsLook(session.document, item.document);
          return (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: inUse }} aria-selected={inUse}
              accessibilityLabel={inUse ? t("designEditor.looks.templateInUse", { name: item.name }) : t("designEditor.looks.templateUse", { name: item.name })}
              onPress={() => session.edit(applyTemplateDocument(item.document))} testID={`template-card-${item.id}`}
              style={({ pressed }) => [{ width: CARD_WIDTH + 12, padding: 5, gap: spacing[2], borderRadius: radius.lg, opacity: pressed ? 0.85 : 1 }, chosenStyle(inUse, palette)]}>
              <TemplateThumb celebration={sources.celebration} eventType={sources.eventType} template={item} />
              <View style={{ minHeight: 36, flexDirection: "row", alignItems: "center", gap: spacing[1], paddingHorizontal: spacing[1] }}>
                <Text numberOfLines={2} style={[styles.label, { flex: 1 }]}>{item.name}</Text>
                {inUse ? <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}><NavIcon name="check" size={16} color={palette.text} /><Text style={[styles.muted, smallText]}>{t("designEditor.looks.inUse")}</Text></View> : null}
              </View>
            </Pressable>
          );
        }}
      />
    </SheetGroup>
  );
}
