import { useCallback, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@rsvp/api-client";
import type { DraftGateway, VersionsGateway } from "@rsvp/design-editor/core";
import type { EditableDesign, InvitationIdentity, MediaSource, TemplateSource } from "@rsvp/design-editor/ui";
import { formatDate, readContent } from "@rsvp/celebration-theme/model";
import { designApi, isSavedCopy, loadFailed, queryKeys, templateApi, useCelebration, useCelebrationDesign, useCreateDesign, useEventTypes, type Celebration, type DesignRecord, type TranslatedEventType } from "@rsvp/query-hooks";
import { spacing } from "@rsvp/design-tokens";
import { LoadingContent } from "../platform/loading-content";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { ActionButton, EmptyState, ErrorNotice, Notice } from "./ui";
import { ConnectionNeeded } from "./connection-needed";
import { DesignTemplatePicker } from "./design-template-picker";
import { designMediaSource } from "./design-media";
import { convertCompatibleTemplates } from "./compatible-design-templates";
import { previewView } from "./preview-model";

export const toEditable = (record: DesignRecord): EditableDesign => ({ id: record.id, name: record.name, draftVersion: record.draftVersion, publishedVersion: record.publishedVersion, document: record.document, ...(record.warnings ? { warnings: record.warnings } : {}) });

/** Everything an editor of the invitation needs from the API, the same for the web editor and the phone's native one. */
export interface DesignEditorSources {
  readonly celebration: Celebration;
  readonly eventType: TranslatedEventType | undefined;
  /** The event types loaded (the live preview needs the enabled sections). */
  readonly eventTypesReady: boolean;
  readonly record: DesignRecord;
  readonly gateway: DraftGateway;
  readonly versions: VersionsGateway;
  readonly templates: TemplateSource;
  readonly media: MediaSource;
  readonly identity: InvitationIdentity | undefined;
  readonly tags: readonly string[];
  /** The server's draft after a conflict, or null when it could not be loaded. */
  readonly reload: () => Promise<EditableDesign | null>;
}

/**
 * Loads the celebration, its event type and its design and builds the API gateways an editor saves, publishes and lists with.
 * Until there is a design it draws the steps before one (pick a template, create it), loading and the errors, then hands the
 * ready sources to `children`. Web and native draw the editor differently; what they load and send is this, written once.
 */
export function DesignEditorData({ celebrationId, children, frame = (content) => content }: { readonly celebrationId: string; readonly children: (sources: DesignEditorSources) => ReactNode; /** Wraps the states before the editor (the native editor puts its navigation bar and a scroll around them). */ readonly frame?: (content: ReactNode) => ReactNode }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const celebration = useCelebration(client, celebrationId);
  const queryClient = useQueryClient();
  const eventTypes = useEventTypes(client, locale);
  const found = useCelebrationDesign(client, celebrationId);
  const create = useCreateDesign(client);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const gateway = useMemo<DraftGateway>(() => ({
    saveDraft: async (id, draftVersion, document) => {
      const saved = await designApi(client).saveDraft(id, draftVersion, document);
      return { draftVersion: saved.draftVersion, ...(saved.warnings ? { warnings: saved.warnings } : {}) };
    }
  }), [client]);
  const versions = useMemo<VersionsGateway>(() => {
    const api = designApi(client);
    return {
      list: async (id, before) => {
        const page = await api.versions(id, before === undefined ? {} : { before });
        return { items: page.items, nextBefore: page.nextBefore ?? null };
      },
      publish: async (id, draftVersion, label) => { const done = await api.publish(id, draftVersion, label); return { draftVersion: done.design.draftVersion, version: done.version }; },
      restore: async (id, version, draftVersion) => { const done = await api.restore(id, version, draftVersion); return { draftVersion: done.draftVersion, document: done.document, ...(done.warnings ? { warnings: done.warnings } : {}) }; }
    };
  }, [client]);
  const media = useMemo(() => designMediaSource(client, celebrationId), [client, celebrationId]);
  const eventType = eventTypes.data?.items.find((type) => type.code === celebration.data?.eventTypeCode);
  // The template thumbnails show the host's own names and date (in the celebration's zone), never a sample couple. Memoised: a new
  // object on every render would redraw every thumbnail.
  const identity = useMemo((): InvitationIdentity | undefined => {
    if (!celebration.data) return undefined;
    const content = readContent(previewView(celebration.data, eventType, locale));
    const when = content.eventDate ? formatDate(content.eventDate, celebration.data.timeZone, locale) : content.venueName;
    return { title: content.title, ...(when ? { subtitle: when } : {}) };
  }, [celebration.data, eventType, locale]);
  // Keyed by the tags as text: a refetch of the event types returns new objects with the same tags, and must not reload the templates.
  const tagKey = (eventType?.compatibleTemplateTags ?? []).join(",");
  const tags = useMemo(() => (tagKey === "" ? [] : tagKey.split(",")), [tagKey]);
  const templates = useMemo<TemplateSource>(() => ({
    list: async () => {
      if (tags.length === 0) return [];
      const { items } = await templateApi(client).compatible(tags);
      return convertCompatibleTemplates(items);
    }
  }), [client, tags]);
  // The only way an editor receives a newer draft than the one it opened: the host asked for it after a conflict.
  const { refetch } = found;
  const reload = useCallback(async (): Promise<EditableDesign | null> => {
    const result = await refetch();
    return result.status === "success" && result.data ? toEditable(result.data) : null;
  }, [refetch]);

  // The editor writes over what it opened: it waits for the server's answer, never for the phone's copy. Once open, a passing failure of a
  // re-read is told by the frame and does not close it with the person's changes inside.
  const onCopy = celebration.dataUpdatedAt > 0 && isSavedCopy(queryClient, queryKeys.celebration.detail(celebrationId));
  if (celebration.isPending || found.isPending || (onCopy && celebration.isFetching && !celebration.isError)) return frame(<LoadingContent kind="form" />);
  if (onCopy && !loadFailed(celebration)) return frame(<ConnectionNeeded error={celebration.error} onRetry={() => { void celebration.refetch(); void found.refetch(); }} />);
  if (loadFailed(celebration) || loadFailed(found) || !celebration.data) {
    const forbidden = [celebration.error, found.error].some((error) => error instanceof ApiError && error.status === 403);
    return frame(<View style={{ padding: spacing[6] }}>{forbidden ? <Notice kind="error">{t("designEditor.forbidden")}</Notice> : <ErrorNotice error={celebration.error ?? found.error} onReload={() => { void celebration.refetch(); void found.refetch(); }} />}</View>);
  }
  if (found.data === null || found.data === undefined) {
    // No style chosen yet: the host picks the template the design starts from (T1); otherwise one clear action builds it.
    const current = celebration.data.templateId;
    if (!current) {
      return frame(<DesignTemplatePicker celebration={celebration.data} eventType={eventType} busy={create.isPending} failed={create.isError} onPick={(templateId) => create.mutate({ kind: "CELEBRATION", celebrationId, name: t("designEditor.title"), templateId })} />);
    }
    const start = async (): Promise<void> => {
      setStarting(true);
      setStartFailed(false);
      try {
        await create.mutateAsync({ kind: "CELEBRATION", celebrationId, name: t("designEditor.title"), templateId: current });
      } catch { setStartFailed(true); } finally { setStarting(false); }
    };
    return frame(
      <View style={{ padding: spacing[6], gap: spacing[4], maxWidth: 640 }}>
        <EmptyState illustration="invitation" title={t("designEditor.create.title")} body={t("designEditor.create.body")} />
        {startFailed ? <Notice kind="error">{t("designEditor.create.failed")}</Notice> : null}
        <ActionButton icon="edit" label={t("designEditor.create.action")} busy={starting || create.isPending} testID="create-design" onPress={() => { void start(); }} />
      </View>
    );
  }
  return <>{children({ celebration: celebration.data, eventType, eventTypesReady: eventTypes.data !== undefined, record: found.data, gateway, versions, templates, media, identity, tags, reload })}</>;
}
