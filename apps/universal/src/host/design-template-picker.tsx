import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { themeFromTemplate } from "@rsvp/celebration-theme/model";
import { radius, spacing } from "@rsvp/design-tokens";
import { useCompatibleTemplates, type Celebration, type Template, type TranslatedEventType } from "@rsvp/query-hooks";
import { CheckMark, Skeleton, useColors } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { previewView } from "./preview-model";
import { PreviewFrame } from "./preview-stage";
import { LoadFailed } from "./load-failed";
import { asTemplateDocument } from "./template-gallery";
import { ActionButton, EmptyState, Notice, useStyles } from "./ui";

/** Two cards per row on a phone (M6), three from a tablet: each a real thumbnail of the host's invitation in that template. */
const COLUMNS_WIDE_FROM = 600;
/** The thumbnail is a phone screen's worth of the invitation: a little taller than wide. */
const THUMB_RATIO = 1.3;
/** The smallest target a finger hits reliably. */
const MIN_TOUCH = 44;
/** The picker's column is at most this wide (a tablet or a desktop window shows three larger cards, not a stretched row). */
const MAX_WIDTH = 720;

/**
 * First step of the design editor when the celebration has no design yet: pick the template it starts from, see it with the
 * host's own words, and create the design. Without it the host had no way to start (the celebration may have no template).
 *
 * M6 (phone): every template is a card with a real thumbnail of THIS invitation in it (the public site's own renderer, the host's names
 * and date), two per row, so the looks are compared side by side. The chosen card is in the first rows and the action sits in a bar that
 * never scrolls away: the choice and «Usar esta plantilla» are always on the first screen.
 */
export function DesignTemplatePicker({ celebration, eventType, busy, failed, onPick }: { readonly celebration: Celebration; readonly eventType: TranslatedEventType | undefined; readonly busy: boolean; readonly failed: boolean; readonly onPick: (templateId: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const locale = useLocale();
  const { width: screen } = useWindowDimensions();
  const templates = useCompatibleTemplates(client, eventType?.compatibleTemplateTags ?? []);
  const hasTags = Boolean(eventType?.compatibleTemplateTags.length);
  // The template in use comes first: the host sees what she has, then the alternatives.
  const items = [...(templates.data?.items ?? [])].sort((a, b) => Number(b.id === celebration.templateId) - Number(a.id === celebration.templateId));
  const [chosen, setChosen] = useState<string | null>(celebration.templateId);
  const candidate = items.find((template) => template.id === chosen) ?? items[0];
  const columns = screen >= COLUMNS_WIDE_FROM ? 3 : 2;
  const gap = spacing[3];
  // The grid's width is the window's (minus the page's padding), so the thumbnails are sized on the first frame.
  const gridWidth = Math.min(screen, MAX_WIDTH) - spacing[4] * 2;
  const cardWidth = Math.floor((gridWidth - gap * (columns - 1)) / columns);
  const thumbHeight = Math.round((cardWidth - spacing[1] * 2) * THUMB_RATIO);
  const view = previewView(celebration, eventType, locale);
  const header = (
    <View style={{ gap: spacing[1] }}>
      <Text accessibilityRole="header" aria-level={1} style={[styles.title, { fontSize: 22, lineHeight: 28 }]}>{t("designEditor.create.pickTitle")}</Text>
      <Text style={styles.muted}>{t("designEditor.create.pickBody")}</Text>
    </View>
  );
  let body: ReactNode;
  if (templates.isError) body = <LoadFailed title={t("designEditor.create.loadFailed")} error={templates.error} onRetry={() => { void templates.refetch(); }} testID="retry-design-templates" />;
  else if (templates.isPending && hasTags) {
    body = <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>{[0, 1].map((slot) => <View key={slot} style={{ width: cardWidth }}><Skeleton height={thumbHeight} radius={12} /></View>)}</View>;
  } else if (!candidate) body = <EmptyState illustration="published" title={t("designEditor.create.noneTitle")} body={t("designEditor.create.none")} />;
  else {
    const card = (template: Template): ReactNode => {
      const selected = template.id === candidate.id;
      const current = template.id === celebration.templateId;
      const name = current ? `${template.name} · ${t("designEditor.create.current")}` : template.name;
      return (
        <Pressable key={template.id} testID="picker-card" accessibilityRole="radio" aria-checked={selected} aria-disabled={busy} disabled={busy} accessibilityLabel={name} onPress={() => setChosen(template.id)}
          style={({ pressed }) => ({ width: cardWidth, gap: spacing[2], padding: spacing[1], borderRadius: radius.lg + 2, borderWidth: 2, borderColor: selected ? palette.text : "transparent", opacity: pressed ? 0.85 : 1 })}>
          <View pointerEvents="none" style={{ height: thumbHeight }}>
            <PreviewFrame device="mobile" decorative theme={themeFromTemplate(asTemplateDocument(template), eventType?.enabledSections ?? [])} view={view} label={t("host.templates.preview", { name: template.name })} fitHeight={thumbHeight} />
          </View>
          <View style={{ minHeight: MIN_TOUCH - spacing[2], flexDirection: "row", alignItems: "center", gap: spacing[1], paddingHorizontal: spacing[1] }}>
            <Text numberOfLines={2} style={[styles.body, { flex: 1, fontWeight: selected ? "600" : "400" }]}>{name}</Text>
            {selected ? <CheckMark size={18} /> : null}
          </View>
        </Pressable>
      );
    };
    body = (
      <View accessibilityRole="radiogroup" accessibilityLabel={t("designEditor.create.list")} style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
        {items.map(card)}
      </View>
    );
  }
  const action = candidate && !templates.isError ? (
    <View style={{ gap: spacing[2], paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[4], borderTopWidth: 1, borderTopColor: palette.border, backgroundColor: palette.surface }}>
      {failed ? <Notice kind="error">{t("designEditor.create.failed")}</Notice> : null}
      <ActionButton icon="check" label={t("designEditor.create.pickAction")} busy={busy} testID="create-design" onPress={() => onPick(candidate.id)} />
    </View>
  ) : null;
  return (
    <View style={{ flex: 1, backgroundColor: palette.canvas }} testID="design-template-picker">
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing[4], gap: spacing[4], maxWidth: MAX_WIDTH, width: "100%", alignSelf: "center" }}>
        {header}
        {body}
      </ScrollView>
      {action}
    </View>
  );
}
