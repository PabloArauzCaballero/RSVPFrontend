import { useState, type ReactNode } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { themeFromTemplate } from "@rsvp/celebration-theme/model";
import { spacing } from "@rsvp/design-tokens";
import { useCompatibleTemplates, useSelectTemplate, type Celebration, type TranslatedEventType } from "@rsvp/query-hooks";
import { Enter, SkeletonList, Skeleton } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { previewView } from "./preview-model";
import { PreviewFrame } from "./preview-stage";
import { CelebrationErrorNotice } from "./celebration-errors";
import { LoadFailed } from "./load-failed";
import { useScreenHeader } from "./gate";
import { useCustomize } from "./customize";
import { asTemplateDocument } from "./template-document";
import { TemplateStrip } from "./template-strip";
import { ActionButton, ChoiceGroup, EmptyState, Notice, OverflowMenu, SuccessNote, useStyles } from "./ui";

const WIDE = 960;
const LIST_WIDTH = 320;
const PREVIEW_WIDTH = 360;
const PREVIEW_HEIGHT = 560;
const PREVIEW_HEIGHT_NARROW = 420;

export { asTemplateDocument };

/**
 * Pick a style and see the invitation in it at once, with the host's own words and date. Only templates compatible with
 * the event type are offered; switching keeps every byte of content (REQ-F12-01/02).
 */
export function TemplateGallery({ celebration, eventType, onApplied, onSeeFull, onNavigate }: { readonly celebration: Celebration; readonly eventType: TranslatedEventType | undefined; readonly onApplied?: () => void; readonly onSeeFull?: () => void; readonly onNavigate?: (href: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const locale = useLocale();
  const { width } = useWindowDimensions();
  const templates = useCompatibleTemplates(client, eventType?.compatibleTemplateTags ?? []);
  const select = useSelectTemplate(client, celebration.id);
  const customize = useCustomize(celebration, eventType?.compatibleTemplateTags ?? [], onNavigate ?? (() => undefined));
  const items = templates.data?.items ?? [];
  const [focused, setFocused] = useState<string | null>(celebration.templateId);
  const [applied, setApplied] = useState<string | null>(null);
  const candidate = items.find((template) => template.id === (focused ?? items[0]?.id));
  const wide = width >= WIDE;
  const canApply = Boolean(candidate && candidate.id !== celebration.templateId);
  // «Personalizar» opens the full editor on the style in view: it adopts that style first when it is not the one in use.
  const personalize = (): void => {
    if (!candidate) return;
    if (candidate.id === celebration.templateId) { void customize.open(candidate.id); return; }
    if (select.isPending || customize.busy) return;
    select.mutate({ target: celebration, templateId: candidate.id }, { onSuccess: () => { onApplied?.(); void customize.open(candidate.id); } });
  };
  // «Aplicar este estilo» is the screen's one action (top right; a fixed bar on a phone); the full preview is a secondary one.
  useScreenHeader({
    actions: !canApply && candidate && onNavigate ? <ActionButton icon="edit" label={t("host.customize.action")} busy={customize.busy} testID="customize-current" onPress={personalize} /> : canApply && candidate ? <ActionButton icon="check" label={t("host.templates.apply")} busy={select.isPending} testID="apply-template" onPress={() => select.mutate({ target: celebration, templateId: candidate.id }, { onSuccess: () => { setApplied(candidate.name); onApplied?.(); } })} /> : null,
    menu: onSeeFull ? <OverflowMenu items={[{ key: "full", label: t("host.templates.seeFull"), onPress: onSeeFull }]} /> : null
  });
  if (templates.isPending && eventType) {
    return (
      <SkeletonList label={t("host.common.loading")}>
        <View style={{ flexDirection: wide ? "row" : "column", gap: spacing[6] }}>
          <View style={{ gap: spacing[2], width: wide ? LIST_WIDTH : "100%" }}>{[0, 1, 2, 3].map((slot) => <Skeleton key={slot} height={52} radius={8} />)}</View>
          <View style={{ width: wide ? PREVIEW_WIDTH : "100%", alignItems: "center" }}><Skeleton width={wide ? PREVIEW_WIDTH : "100%"} height={wide ? PREVIEW_HEIGHT : PREVIEW_HEIGHT_NARROW} radius={12} /></View>
        </View>
      </SkeletonList>
    );
  }
  if (templates.isError) return <LoadFailed title={t("host.templates.loadFailedTitle")} error={templates.error} onRetry={() => { void templates.refetch(); }} testID="retry-templates" />;
  if (templates.isSuccess && !items.length) return <EmptyState illustration="published" title={t("host.templates.emptyTitle")} body={t("host.templates.emptyBody")} />;

  const choices = items.map((template) => ({ value: template.id, label: template.id === celebration.templateId ? `${template.name} · ${t("host.templates.current")}` : template.name, description: template.description }));
  const note = applied ? <Enter from="up" key={applied}><SuccessNote message={t("host.templates.applied", { name: applied })} /></Enter> : null;
  const pick = (id: string): void => { setFocused(id); setApplied(null); };
  const title = celebration.content["title"];
  const picker = wide ? (
    <View style={{ gap: spacing[3], width: LIST_WIDTH }}>
      <ChoiceGroup label={t("host.templates.list")} value={candidate?.id ?? null} onChange={pick} choices={choices} />
      <CelebrationErrorNotice error={select.error} />
      {note}
    </View>
  ) : (
    <View style={{ gap: spacing[2] }}>
      <TemplateStrip templates={items} value={candidate?.id ?? null} current={celebration.templateId} title={typeof title === "string" && title.trim() ? title : celebration.slug} onChange={pick} />
      {candidate?.description ? <Text style={styles.muted}>{candidate.description}</Text> : null}
    </View>
  );
  const stage = candidate ? (
    <View style={{ gap: spacing[3], width: wide ? PREVIEW_WIDTH : "100%" }}>
      <PreviewFrame device="mobile" theme={themeFromTemplate(asTemplateDocument(candidate), eventType?.enabledSections ?? [])} view={previewView(celebration, eventType, locale)} label={t("host.templates.preview", { name: candidate.name })} height={wide ? PREVIEW_HEIGHT : PREVIEW_HEIGHT_NARROW} />
      {onNavigate && canApply ? <ActionButton icon="edit" variant="secondary" label={t("host.customize.applyAndOpen")} busy={customize.busy || select.isPending} testID="customize-style" onPress={personalize} /> : null}
      <CelebrationErrorNotice error={select.error} />
      {customize.failed ? <Notice kind="error">{t("host.customize.failed")}</Notice> : null}
    </View>
  ) : null;
  return (
    <View style={{ gap: spacing[4] }}>
      {wide ? <Text style={styles.muted}>{t("host.templates.preserved")}</Text> : null}
      {/* AN-10 · narrow screens: the row of styles first and the invitation right under it, so choosing and seeing share the screen. */}
      {wide ? <View style={{ flexDirection: "row", gap: spacing[8], alignItems: "flex-start" }}>{picker}{stage}</View> : <>{picker}{note}{stage}</>}
      {wide ? null : <Text style={styles.muted}>{t("host.templates.preserved")}</Text>}
    </View>
  );
}
