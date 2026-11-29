import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useArchivedCelebrations, useCelebrationGiftCounts, useCelebrationGuestCounts, useDuplicateCelebration, useEventTypes, useMyCelebrations, useSetArchived, type Celebration } from "@rsvp/query-hooks";
import { useColors } from "@rsvp/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { formatDate } from "@rsvp/celebration-theme/model";
import { useApiClient, useClaims, useLocale, useT } from "../platform/providers";
import { canUseHostWorkspace } from "./gate";
import { asText, isCalendarDate } from "./content-draft";
import { eventCalendarDay, eventDateInstant } from "./event-date";
import { ApiError } from "@rsvp/api-client";
import { eventDateErrorKey, scheduleStartError, CelebrationErrorNotice } from "./celebration-errors";
import { LIMITS, overLimit } from "./limits";
import { HOST_ROUTES, hostNav, withCelebration } from "./routes";
import { EventsSkeleton, EventsTable, type EventRow, type RowActionKind, type RowOperation } from "./celebration-table";
import { ActionButton, ConfirmDialog, DateInput, EmptyState, errorMessage, Field, Notice, Screen, ToggleChip, useStyles } from "./ui";

/** The wall-clock time a duplicate keeps from the original (the new event is the same hour on another day). */
const FALLBACK_TIME = "12:00";

type View_ = "active" | "archived";
interface Undo { readonly kind: "archived" | "unarchived"; readonly id: string; readonly title: string; readonly version: number }
interface Duplicating { readonly row: EventRow }

const asTitle = (celebration: Celebration, untitled: string): string => asText(celebration.content["title"]) || untitled;

/** C2 · The table of the host's celebrations: open, customize, duplicate (reuse as a base) and archive, with «Crear otra celebración» always on top. */
export function CelebrationsScreen({ onNavigate }: { readonly onNavigate: (href: string) => void }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const claims = useClaims();
  const [view, setView] = useState<View_>("active");
  const [operations, setOperations] = useState<Readonly<Record<string, RowOperation | undefined>>>({});
  const [undo, setUndo] = useState<Undo | null>(null);
  const [archiving, setArchiving] = useState<EventRow | null>(null);
  const [duplicating, setDuplicating] = useState<Duplicating | null>(null);
  const active = useMyCelebrations(client);
  const archivedList = useArchivedCelebrations(client, { enabled: view === "archived" });
  const query = view === "archived" ? archivedList : active;
  const types = useEventTypes(client, locale);
  const setArchived = useSetArchived(client);
  const archivedView = view === "archived";
  // The server may or may not leave archived ones out of the plain list: this view never shows them.
  const celebrations = useMemo(() => (query.data?.items ?? []).filter((celebration) => (archivedView ? celebration.status === "ARCHIVED" : celebration.status !== "ARCHIVED")), [query.data, archivedView]);
  const ids = celebrations.map((celebration) => celebration.id);
  const guestCounts = useCelebrationGuestCounts(client, ids);
  const giftCounts = useCelebrationGiftCounts(client, ids);
  // A celebration the answer leaves out has no guests or gifts yet (0); a failed call is unknown (null), never a made-up zero.
  const confirmedById = useMemo(() => (guestCounts.data ? new Map(guestCounts.data.map((row) => [row.celebrationId, row.confirmedPeople] as const)) : null), [guestCounts.data]);
  const giftsById = useMemo(() => (giftCounts.data ? new Map(giftCounts.data.map((row) => [row.celebrationId, row.itemCount] as const)) : null), [giftCounts.data]);
  const typeNames = useMemo(() => new Map((types.data?.items ?? []).map((type) => [type.code, type.name] as const)), [types.data]);
  const rows: readonly EventRow[] = celebrations.map((celebration) => {
    const eventDate = asText(celebration.content["eventDate"]);
    return {
      celebration,
      title: asTitle(celebration, t("host.picker.untitled")),
      typeName: typeNames.get(celebration.eventTypeCode) ?? celebration.eventTypeCode ?? t("host.picker.unknownType"),
      dateText: eventDate ? formatDate(eventDate, celebration.timeZone, locale) : t("host.picker.noDate"),
      dateShort: eventDate ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: celebration.timeZone }).format(new Date(eventDate)) : t("host.picker.noDate"),
      confirmed: confirmedById ? (confirmedById.get(celebration.id) ?? 0) : null,
      gifts: giftsById ? (giftsById.get(celebration.id) ?? 0) : null
    };
  });
  if (!canUseHostWorkspace(claims)) return <Screen title={t("host.picker.title")} animate={false}><Notice kind="error">{t("host.common.accessDenied")}</Notice></Screen>;

  const setOperation = (id: string, operation: RowOperation | undefined): void => setOperations((current) => ({ ...current, [id]: operation }));
  const archive = (row: EventRow, archived: boolean): void => {
    const id = row.celebration.id;
    const kind = archived ? "archive" : "unarchive";
    setOperation(id, { kind, state: "pending" });
    setArchived.mutate({ target: { id, version: row.celebration.version }, archived }, {
      onSuccess: (celebration) => { setOperation(id, undefined); setUndo({ kind: archived ? "archived" : "unarchived", id, title: row.title, version: celebration.version }); },
      onError: (error) => setOperation(id, { kind, state: "error", error })
    });
  };
  const undoLast = (): void => {
    if (!undo) return;
    const { id, version, kind } = undo;
    const archived = kind === "unarchived";
    const operationKind = archived ? "archive" : "unarchive";
    setOperation(id, { kind: operationKind, state: "pending" });
    setArchived.mutate({ target: { id, version }, archived }, {
      onSuccess: () => { setOperation(id, undefined); setUndo(null); },
      onError: (error) => setOperation(id, { kind: operationKind, state: "error", error })
    });
  };
  const onAction = (kind: RowActionKind, row: EventRow): void => {
    const id = row.celebration.id;
    if (kind === "open") onNavigate(withCelebration(HOST_ROUTES.summary, id));
    else if (kind === "customize") onNavigate(withCelebration(HOST_ROUTES.design, id));
    else if (kind === "duplicate") { setOperation(id, undefined); setDuplicating({ row }); }
    else if (kind === "archive") { setOperation(id, undefined); setArchiving(row); }
    else archive(row, false);
  };

  const hasActive = (active.data?.items ?? []).some((celebration) => celebration.status !== "ARCHIVED");
  const create = <ActionButton icon="plus" label={hasActive || active.isPending ? t("host.picker.createAnother") : t("host.picker.create")} onPress={() => onNavigate(`${HOST_ROUTES.onboarding}/1`)} testID="create-celebration" />;
  const empty = query.isSuccess && !celebrations.length;
  return (
    <Screen title={t("host.picker.title")} intro={t("host.picker.intro")} nav={hostNav(t, undefined)} current="celebrations" onNavigate={onNavigate} animate={false}>
      <View style={{ gap: spacing[3] }}>
        {create}
        <View role="group" aria-label={t("host.picker.view.label")} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
          <ToggleChip label={t("host.picker.view.active")} on={!archivedView} onPress={() => { setView("active"); }} testID="view-active" />
          <ToggleChip label={t("host.picker.view.archived")} on={archivedView} onPress={() => { setView("archived"); }} testID="view-archived" />
        </View>
      </View>
      {undo ? (
        <View role="status" testID="undo-banner" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3], padding: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface }}>
          <Text style={[styles.body, { flexGrow: 1, flexShrink: 1, flexBasis: 160 }]}>{t(undo.kind === "archived" ? "host.picker.undo.archived" : "host.picker.undo.unarchived", { title: undo.title })}</Text>
          <ActionButton variant="secondary" icon="back" label={t("host.picker.undo.action")} busy={operations[undo.id]?.state === "pending"} onPress={undoLast} testID="undo-archive" />
          <ActionButton variant="secondary" icon="close" label={t("host.picker.undo.close")} onPress={() => setUndo(null)} testID="undo-close" />
        </View>
      ) : null}
      {undo && operations[undo.id]?.state === "error" ? <Notice kind="error">{`${t(`host.picker.failed.${operations[undo.id]?.kind ?? "archive"}`)} ${errorMessage(operations[undo.id]?.error, t)}`}</Notice> : null}
      {query.isPending ? <EventsSkeleton label={t("host.common.loading")} /> : null}
      {query.isError ? <View style={{ gap: spacing[3] }}><CelebrationErrorNotice error={query.error} /><ActionButton icon="refresh" variant="secondary" label={t("host.common.retry")} onPress={() => { void query.refetch(); }} testID="retry-list" /></View> : null}
      {empty ? (archivedView
        ? <EmptyState illustration="emptySearch" title={t("host.picker.archivedEmptyTitle")} body={t("host.picker.archivedEmptyBody")} />
        : <EmptyState illustration="welcomeHost" title={t("host.picker.emptyTitle")} body={t("host.picker.emptyBody")} />) : null}
      {rows.length ? <EventsTable rows={rows} archivedView={archivedView} operations={operations} onAction={onAction} /> : null}
      {archiving ? (
        <ConfirmDialog still visible title={t("host.picker.archive.title", { title: archiving.title })} body={t("host.picker.archive.body")} confirmLabel={t("host.picker.archive.confirm")} confirmTestID="archive-confirm" cancelTestID="archive-cancel"
          onConfirm={() => { const row = archiving; setArchiving(null); archive(row, true); }} onCancel={() => setArchiving(null)} />
      ) : null}
      {duplicating ? <DuplicateDialog row={duplicating.row} onClose={() => { setOperation(duplicating.row.celebration.id, undefined); setDuplicating(null); }} onCreated={(id) => { setDuplicating(null); onNavigate(withCelebration(HOST_ROUTES.summary, id)); }} setOperation={setOperation} /> : null}
    </Screen>
  );
}

const DIALOG_FIELDS_MAX_HEIGHT = 380;
const newAttemptKey = (): string => `duplicate:${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;

/** Duplicate: only the new name and date. The server copies content, places, programme and template, and leaves guests and reservations out. */
function DuplicateDialog({ row, onClose, onCreated, setOperation }: { readonly row: EventRow; readonly onClose: () => void; readonly onCreated: (id: string) => void; readonly setOperation: (id: string, operation: RowOperation | undefined) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const locale = useLocale();
  const duplicate = useDuplicateCelebration(client);
  const source = row.celebration;
  const [name, setName] = useState(row.title === t("host.picker.untitled") ? "" : row.title);
  const [date, setDate] = useState("");
  const [tried, setTried] = useState(false);
  // One key per attempt: a retry after a lost answer replays the same copy; changing the name or the date is a new attempt.
  const [attempt, setAttempt] = useState(newAttemptKey);
  const time = source.localTimes?.["eventDate"]?.time ?? FALLBACK_TIME;
  const instant = isCalendarDate(date.trim()) ? eventDateInstant(`${date.trim()}T${time}`, source.timeZone) : null;
  const nameLength = overLimit(name, LIMITS.title);
  const serverDateError = eventDateErrorKey(duplicate.error);
  const serverNameError = duplicate.error instanceof ApiError && duplicate.error.problem?.code === "INVALID_TITLE";
  const schedulePast = scheduleStartError(duplicate.error) !== null;
  const nameError = serverNameError ? t("host.picker.duplicate.nameRejected") : tried && !name.trim() ? t("host.picker.duplicate.nameRequired") : nameLength !== null ? t("host.limits.tooLong", { count: nameLength, max: LIMITS.title }) : undefined;
  const dateError = serverDateError ? t("host.picker.duplicate.dateRejected") : tried && instant === null ? t("host.picker.duplicate.dateInvalid") : instant !== null && instant <= Date.now() ? t("host.picker.duplicate.datePast") : undefined;
  const submit = (): void => {
    setTried(true);
    if (!name.trim() || nameLength !== null || instant === null || instant <= Date.now() || duplicate.isPending) return;
    setOperation(source.id, { kind: "duplicate", state: "pending" });
    duplicate.mutate({ id: source.id, input: { title: name.trim(), eventDate: `${date.trim()}T${time}` }, idempotencyKey: attempt }, {
      onSuccess: (created) => { setOperation(source.id, undefined); onCreated(created.id); },
      onError: (error) => setOperation(source.id, { kind: "duplicate", state: "error", error })
    });
  };
  return (
    <ConfirmDialog still visible title={t("host.picker.duplicate.title")} body={t("host.picker.duplicate.body")} confirmLabel={t("host.picker.duplicate.confirm")} confirmTestID="duplicate-confirm" cancelTestID="duplicate-cancel" busy={duplicate.isPending} onConfirm={submit} onCancel={onClose}>
      <ScrollView style={{ maxHeight: DIALOG_FIELDS_MAX_HEIGHT }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing[3] }}>
        <Field label={t("host.picker.duplicate.name")} value={name} onChange={(value) => { if (serverNameError) duplicate.reset(); setAttempt(newAttemptKey()); setName(value); }} testID="duplicate-name" onSubmit={submit} {...(nameError ? { error: nameError } : {})} />
        <DateInput label={t("host.picker.duplicate.date")} value={date} onChange={(value) => { if (serverDateError) duplicate.reset(); setAttempt(newAttemptKey()); setDate(value); }} minimumDate={eventCalendarDay(source.timeZone)} calendar={{ locale, timeZone: source.timeZone }} testID="duplicate-date" {...(dateError ? { error: dateError } : {})} />
        {duplicate.isError && !serverDateError && !serverNameError ? <Text role="alert" style={[styles.body, { color: palette.danger }]}>{schedulePast ? t("host.picker.duplicate.schedulePast") : `${t("host.picker.failed.duplicate")} ${errorMessage(duplicate.error, t)}`}</Text> : null}
      </ScrollView>
    </ConfirmDialog>
  );
}
