import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { themeFromTemplate } from "@rsvp/celebration-theme/model";
import { spacing } from "@rsvp/design-tokens";
import { useCompatibleTemplates, type Celebration, type TranslatedEventType } from "@rsvp/query-hooks";
import { Skeleton, useTheme } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { previewView } from "./preview-model";
import { PreviewFrame } from "./preview-stage";
import { LoadFailed } from "./load-failed";
import { asTemplateDocument } from "./template-gallery";
import { ActionButton, ChoiceGroup, EmptyState, Notice } from "./ui";

/**
 * First step of the design editor when the celebration has no design yet: pick the template it starts from, see it with the
 * host's own words, and create the design. Without it the host had no way to start (the celebration may have no template).
 * Its own words take the theme's `palette.text` / `palette.textMuted`: a bare `<Text>` paints black, unreadable on the dark canvas (V99).
 */
export function DesignTemplatePicker({ celebration, eventType, busy, failed, onPick }: { readonly celebration: Celebration; readonly eventType: TranslatedEventType | undefined; readonly busy: boolean; readonly failed: boolean; readonly onPick: (templateId: string) => void }): ReactNode {
  const t = useT();
  const { palette } = useTheme();
  const client = useApiClient();
  const locale = useLocale();
  const templates = useCompatibleTemplates(client, eventType?.compatibleTemplateTags ?? []);
  const hasTags = Boolean(eventType?.compatibleTemplateTags.length);
  const items = templates.data?.items ?? [];
  const [chosen, setChosen] = useState<string | null>(celebration.templateId);
  const candidate = items.find((template) => template.id === chosen) ?? items[0];
  const header = <Text accessibilityRole="header" aria-level={1} style={{ fontSize: 22, fontWeight: "700", color: palette.text }}>{t("designEditor.create.pickTitle")}</Text>;
  let body: ReactNode;
  if (templates.isError) body = <LoadFailed title={t("designEditor.create.loadFailed")} error={templates.error} onRetry={() => { void templates.refetch(); }} testID="retry-design-templates" />;
  else if (templates.isPending && hasTags) body = <View style={{ gap: spacing[2] }}>{[0, 1, 2].map((slot) => <Skeleton key={slot} height={52} radius={8} />)}</View>;
  else if (!candidate) body = <EmptyState illustration="published" title={t("designEditor.create.noneTitle")} body={t("designEditor.create.none")} />;
  else {
    body = (
      <View style={{ gap: spacing[4] }}>
        <ChoiceGroup label={t("designEditor.create.list")} value={candidate.id} onChange={setChosen} disabled={busy} choices={items.map((template) => ({ value: template.id, label: template.id === celebration.templateId ? `${template.name} · ${t("designEditor.create.current")}` : template.name }))} />
        <View style={{ alignItems: "center" }}>
          <PreviewFrame device="mobile" theme={themeFromTemplate(asTemplateDocument(candidate), eventType?.enabledSections ?? [])} view={previewView(celebration, eventType, locale)} label={t("host.templates.preview", { name: candidate.name })} height={420} />
        </View>
        {failed ? <Notice kind="error">{t("designEditor.create.failed")}</Notice> : null}
        <ActionButton icon="check" label={t("designEditor.create.pickAction")} busy={busy} testID="create-design" onPress={() => onPick(candidate.id)} />
      </View>
    );
  }
  return <View style={{ padding: spacing[6], gap: spacing[4], maxWidth: 640, width: "100%" }}>{header}<Text style={{ color: palette.textMuted }}>{t("designEditor.create.pickBody")}</Text>{body}</View>;
}
