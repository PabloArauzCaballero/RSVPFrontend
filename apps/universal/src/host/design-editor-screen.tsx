import { useCallback, useMemo, useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { EditorShell, type EditableDesign, type InvitationIdentity } from "@rsvp/design-editor/ui";
import { formatDate, readContent } from "@rsvp/celebration-theme/model";
import { designApi, templateApi, useCelebration, useEventTypes, useCelebrationDesign, useCreateDesign, type DesignRecord } from "@rsvp/query-hooks";
import { spacing } from "@rsvp/design-tokens";
import { loginHref } from "../auth/routes";
import { LoadingContent } from "../platform/loading-content";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { ActionButton, EmptyState, ErrorNotice, Notice } from "./ui";
import { DesignTemplatePicker } from "./design-template-picker";
import type { ScreenProps } from "./gate";
import { HOST_ROUTES, withCelebration } from "./routes";
import { EDITOR_MESSAGES } from "./embedded-editor-model";
import { isEmbedded, postToApp } from "../platform/embedded-session";
import { designMediaSource } from "./design-media";
import { convertCompatibleTemplates } from "./compatible-design-templates";
import { DesignLivePreview } from "./design-live-preview";
import { previewView } from "./preview-model";

const toEditable = (record: DesignRecord): EditableDesign => ({ id: record.id, name: record.name, draftVersion: record.draftVersion, publishedVersion: record.publishedVersion, document: record.document, ...(record.warnings ? { warnings: record.warnings } : {}) });

/**
 * The invitation editor (plantillas F5), web. On iOS and Android the app opens this same screen in a web view, already signed in
 * (`design-editor-screen.native.tsx`, decision 10). Full-bleed: it does not use the host frame
 * because it needs the whole viewport for the canvas.
 */
export function DesignEditorScreen({ celebrationId, onNavigate }: ScreenProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const celebration = useCelebration(client, celebrationId ?? "");
  const eventTypes = useEventTypes(client, locale);
  const found = useCelebrationDesign(client, celebrationId);
  // Inside the app's web view the app asks before leaving with edits that are not saved yet; outside it this does nothing.
  const reportUnsaved = useCallback((dirty: boolean) => postToApp({ type: EDITOR_MESSAGES.dirty, dirty }), []);
  const create = useCreateDesign(client);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const gateway = useMemo(() => ({
    saveDraft: async (id: string, draftVersion: number, document: DesignRecord["document"]) => {
      const saved = await designApi(client).saveDraft(id, draftVersion, document);
      return { draftVersion: saved.draftVersion, ...(saved.warnings ? { warnings: saved.warnings } : {}) };
    }
  }), [client]);
  const versions = useMemo(() => {
    const api = designApi(client);
    return {
      list: async (id: string, before?: number) => {
        const page = await api.versions(id, before === undefined ? {} : { before });
        return { items: page.items, nextBefore: page.nextBefore ?? null };
      },
      publish: async (id: string, draftVersion: number, label: string) => { const done = await api.publish(id, draftVersion, label); return { draftVersion: done.design.draftVersion, version: done.version }; },
      restore: async (id: string, version: number, draftVersion: number) => { const done = await api.restore(id, version, draftVersion); return { draftVersion: done.draftVersion, document: done.document, ...(done.warnings ? { warnings: done.warnings } : {}) }; }
    };
  }, [client]);
  const media = useMemo(() => designMediaSource(client, celebrationId ?? ""), [client, celebrationId]);
  // The template thumbnails show the host's own names and date (in the celebration's zone), never a sample couple. Memoised: a new
  // object on every render would redraw every thumbnail.
  const identity = useMemo((): InvitationIdentity | undefined => {
    if (!celebration.data) return undefined;
    const type = eventTypes.data?.items.find((item) => item.code === celebration.data.eventTypeCode);
    const content = readContent(previewView(celebration.data, type, locale));
    const when = content.eventDate ? formatDate(content.eventDate, celebration.data.timeZone, locale) : content.venueName;
    return { title: content.title, ...(when ? { subtitle: when } : {}) };
  }, [celebration.data, eventTypes.data, locale]);
  const tags = eventTypes.data?.items.find((type) => type.code === celebration.data?.eventTypeCode)?.compatibleTemplateTags ?? [];
  const tagKey = tags.join(",");
  const templates = useMemo(() => ({
    list: async () => {
      if (tags.length === 0) return [];
      const { items } = await templateApi(client).compatible(tags);
      return convertCompatibleTemplates(items);
    }
  }), [client, tagKey]);
  // The only way the editor receives a newer draft than the one it opened: the host asked for it after a conflict.
  const { refetch } = found;
  const reload = useCallback(async (): Promise<EditableDesign | null> => {
    const result = await refetch();
    return result.status === "success" && result.data ? toEditable(result.data) : null;
  }, [refetch]);
  // The login is a real link that opens in another tab: navigating this one would unmount the editor and drop the edits not yet
  // saved, and a link (unlike window.open) cannot be turned into a same-tab navigation by a popup blocker. The session renews
  // through the refresh cookie, so "Ya entré, reintentar" saves from the tab that still holds the edits.
  const signInHref = loginHref(withCelebration(HOST_ROUTES.design, celebrationId));

  if (!celebrationId) return <View style={{ padding: spacing[6] }}><EmptyState illustration="invitation" title={t("designEditor.title")} body={t("designEditor.noCelebration")} /></View>;
  if (celebration.isPending || found.isPending) return <LoadingContent kind="form" />;
  if (celebration.isError || found.isError) {
    const forbidden = [celebration.error, found.error].some((error) => error instanceof ApiError && error.status === 403);
    return <View style={{ padding: spacing[6] }}>{forbidden ? <Notice kind="error">{t("designEditor.forbidden")}</Notice> : <ErrorNotice error={celebration.error ?? found.error} onReload={() => { void celebration.refetch(); void found.refetch(); }} />}</View>;
  }
  if (found.data === null || found.data === undefined) {
    // No style chosen yet: the host picks the template the design starts from (T1); otherwise one clear action builds it.
    const current = celebration.data.templateId;
    if (!current) {
      return <DesignTemplatePicker celebration={celebration.data} eventType={eventTypes.data?.items.find((type) => type.code === celebration.data.eventTypeCode)} busy={create.isPending} failed={create.isError} onPick={(templateId) => create.mutate({ kind: "CELEBRATION", celebrationId, name: t("designEditor.title"), templateId })} />;
    }
    const start = async (): Promise<void> => {
      setStarting(true);
      setStartFailed(false);
      try {
        await create.mutateAsync({ kind: "CELEBRATION", celebrationId, name: t("designEditor.title"), templateId: current });
      } catch { setStartFailed(true); } finally { setStarting(false); }
    };
    return (
      <View style={{ padding: spacing[6], gap: spacing[4], maxWidth: 640 }}>
        <EmptyState illustration="invitation" title={t("designEditor.create.title")} body={t("designEditor.create.body")} />
        {startFailed ? <Notice kind="error">{t("designEditor.create.failed")}</Notice> : null}
        <ActionButton icon="edit" label={t("designEditor.create.action")} busy={starting || create.isPending} testID="create-design" onPress={() => { void start(); }} />
      </View>
    );
  }
  const record = found.data;
  const eventType = eventTypes.data?.items.find((type) => type.code === celebration.data.eventTypeCode);
  const livePreview = (input: { readonly document: DesignRecord["document"]; readonly canvas: "mobile" | "desktop"; readonly height?: number }): ReactNode => <DesignLivePreview celebration={celebration.data} eventType={eventType} document={input.document} canvas={input.canvas} {...(input.height === undefined ? {} : { height: input.height })} />;
  // Keyed by the design alone: a refetch of the record (another tab saved) must not remount the editor and drop the open history.
  // The web app's page does not scroll (the body is fixed to the viewport): the editor scrolls inside its own ScrollView, or its
  // panel, below the stage on a phone, could not be reached.
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} testID="design-editor-scroll" accessibilityLabel={t("designEditor.title")} tabIndex={0}>
      {/* «Volver» lives in the editor's own bar so the editor can take the whole screen. Inside the app's web view the app has its own «Volver»: no second one here. */}
      <EditorShell key={record.id} design={toEditable(record)} gateway={gateway} versions={versions} templates={templates} media={media} timeZone={celebration.data.timeZone} locale={locale} t={t} onReload={reload} signInHref={signInHref} onUnsavedChange={reportUnsaved} {...(isEmbedded() ? {} : { onBack: () => onNavigate(withCelebration(HOST_ROUTES.templates, celebrationId)), backLabel: t("designEditor.back") })} {...(eventTypes.data ? { preview: livePreview } : {})} eventTags={tags} {...(identity ? { identity } : {})} />
    </ScrollView>
  );
}
