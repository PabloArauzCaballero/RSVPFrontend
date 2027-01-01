import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { AccessibilityInfo, AppState, findNodeHandle, Platform, ScrollView, Text, View } from "react-native";
import { loadFailed, useArchivedCelebrations, useCelebrationGiftCounts, useCelebrationGuestCounts, useDuplicateCelebration, useEventTypes, useMyCelebrations, useSetArchived, type Celebration } from "@rsvp/query-hooks";
import { useColors } from "@rsvp/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { eventInstantsOf, eventPhaseAt, formatDate } from "@rsvp/celebration-theme/model";
import { useEventClock } from "@rsvp/celebration-theme/event-clock";
import { useApiClient, useClaims, useLocale, useT } from "../platform/providers";
import { canUseHostWorkspace } from "./gate";
import { useActiveCelebration } from "./active-celebration";
import { asText, isCalendarDate } from "./content-draft";
import { eventCalendarDay, eventDateInstant } from "./event-date";
import { ApiError } from "@rsvp/api-client";
import { eventDateErrorKey, scheduleStartError } from "./celebration-errors";
import { LIMITS, overLimit } from "./limits";
import { HOST_ROUTES, hostNav, withCelebration } from "./routes";
import { OrganizerProviderCard } from "./organizer-provider-card";
import { EventsSkeleton, EventsTable, type EventRow, type RowActionKind, type RowOperation } from "./celebration-table";
import { ActionButton, ConfirmDialog, DateInput, EmptyState, errorMessage, Field, Notice, Screen, ToggleChip, useStyles } from "./ui";

/** The wall-clock time a duplicate keeps from the original (the new event is the same hour on another day). */
const FALLBACK_TIME = "12:00";

type View_ = "active" | "archived";
interface Undo { readonly kind: "archived" | "unarchived"; readonly id: string; readonly title: string; readonly version: number }
interface Duplicating { readonly row: EventRow }

/** One Idempotency-Key per (celebration, name, date): closing and reopening the dialog with the same data, or retrying after a lost answer, replays the same copy; another name or date is another attempt. Forgotten once the copy exists. */
const attemptKeys = new Map<string, string>();
const keyFor = (id: string, title: string, eventDate: string): string => {
  const scope = `${id}|${title}|${eventDate}`;
  const known = attemptKeys.get(scope);
  if (known) return known;
  const key = `duplicate:${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
  attemptKeys.set(scope, key);
  return key;
};
const forgetKey = (id: string, title: string, eventDate: string): void => { attemptKeys.delete(`${id}|${title}|${eventDate}`); };
const LIST_LIMIT = 100;

/** Puts the focus on a stable target (web: the element; phones: the screen reader's cursor). Called after the thing that held it is gone. */
function focusSoon(ref: RefObject<View | null>): void {
  setTimeout(() => {
    const node = ref.current;
    if (!node) return;
    if (Platform.OS === "web") node.focus();
    else { const handle = findNodeHandle(node); if (handle) AccessibilityInfo.setAccessibilityFocus(handle); }
  }, 0);
}

/** Gives the focus back to the button of the row that opened a dialog (its «Más» trigger in the narrow table); with no such row any more, or on a phone, to «Crear otra celebración». */
function focusRow(id: string, kinds: readonly string[], fallback: RefObject<View | null>): void {
  setTimeout(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      for (const key of [...kinds.map((kind) => `${kind}-${id}`), `more-${id}`]) {
        const node = document.querySelector<HTMLElement>(`[data-testid="${key}"]`);
        if (node) { node.focus(); return; }
      }
    }
    focusSoon(fallback);
  }, 0);
}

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
  const bannerRef = useRef<View>(null);
  const createRef = useRef<View>(null);
  const bannerKey = undo ? `${undo.kind}:${undo.id}` : null;
  // The dialog that held the focus is gone and the row may leave the list: the focus moves to the notice that says what happened.
  useEffect(() => { if (bannerKey) focusSoon(bannerRef); }, [bannerKey]);
  const active = useMyCelebrations(client);
  // The frame around the list keeps the celebration the person is working on: its tabs lead back to it, never to «Elige una celebración».
  const working = useActiveCelebration().celebrationId;
  const archivedList = useArchivedCelebrations(client, { enabled: view === "archived" });
  const query = view === "archived" ? archivedList : active;
  const types = useEventTypes(client, locale);
  const setArchived = useSetArchived(client);
  const archivedView = view === "archived";
  // The server may or may not leave archived ones out of the plain list: this view never shows them.
  const celebrations = useMemo(() => (query.data?.items ?? []).filter((celebration) => (archivedView ? celebration.status === "ARCHIVED" : celebration.status !== "ARCHIVED")), [query.data, archivedView]);
  const dated = useMemo(() => celebrations.map((celebration) => ({ celebration, instants: eventInstantsOf(celebration) })), [celebrations]);
  const [now, refreshClock] = useEventClock(dated.map(({ celebration, instants }) => celebration.status === "PUBLISHED" ? instants.endsAt : null));
  useEffect(() => {
    if (Platform.OS === "web") return;
    const subscription = AppState.addEventListener("change", (state) => { if (state === "active") refreshClock(); });
    return () => subscription.remove();
  }, [refreshClock]);
  const ids = celebrations.map((celebration) => celebration.id);
  const guestCounts = useCelebrationGuestCounts(client, ids);
  const giftCounts = useCelebrationGiftCounts(client, ids);
  // A celebration the answer leaves out has no guests or gifts yet (0); a failed call is unknown (null), never a made-up zero.
  const confirmedById = useMemo(() => (guestCounts.data ? new Map(guestCounts.data.map((row) => [row.celebrationId, row.confirmedPeople] as const)) : null), [guestCounts.data]);
  const giftsById = useMemo(() => (giftCounts.data ? new Map(giftCounts.data.map((row) => [row.celebrationId, row.itemCount] as const)) : null), [giftCounts.data]);
  // The previous totals stay on screen while new ones load; an id they do not know yet is unknown, not zero.
  const countOf = (map: ReadonlyMap<string, number> | null, placeholder: boolean, id: string): number | null => (map === null ? null : (map.get(id) ?? (placeholder ? null : 0)));
  const typeNames = useMemo(() => new Map((types.data?.items ?? []).map((type) => [type.code, type.name] as const)), [types.data]);
  const rows: readonly EventRow[] = dated.map(({ celebration, instants }) => {
    const eventDate = instants.startsAt === null ? null : new Date(instants.startsAt);
    return {
      celebration,
      displayStatus: celebration.status === "PUBLISHED" && eventPhaseAt(instants, now) === "FINISHED" ? "FINISHED" : celebration.status,
      title: asTitle(celebration, t("host.picker.untitled")),
      typeName: typeNames.get(celebration.eventTypeCode) ?? celebration.eventTypeCode ?? t("host.picker.unknownType"),
      dateText: eventDate ? formatDate(eventDate.toISOString(), celebration.timeZone, locale) : t("host.picker.noDate"),
      dateShort: eventDate ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: celebration.timeZone }).format(eventDate) : t("host.picker.noDate"),
      confirmed: countOf(confirmedById, guestCounts.isPlaceholderData, celebration.id),
      gifts: countOf(giftsById, giftCounts.isPlaceholderData, celebration.id)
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
      onSuccess: () => { setOperation(id, undefined); setUndo(null); focusRow(id, [archived ? "unarchive" : "archive"], createRef); },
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
  const create = <ActionButton buttonRef={createRef} icon="plus" label={hasActive || active.isPending ? t("host.picker.createAnother") : t("host.picker.create")} onPress={() => onNavigate(`${HOST_ROUTES.onboarding}/1`)} testID="create-celebration" />;
  const empty = query.isSuccess && !celebrations.length;
  return (
    <Screen title={t("host.picker.title")} intro={t("host.picker.intro")} nav={hostNav(t, working)} current="celebrations" onNavigate={onNavigate} animate={false}>
      {/* P1: first, so an organizer sees it without scrolling on a 375 x 667 phone. */}
      <OrganizerProviderCard onNavigate={onNavigate} />
      <View style={{ gap: spacing[3] }}>
        {create}
        <View role="group" aria-label={t("host.picker.view.label")} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
          <ToggleChip label={t("host.picker.view.active")} on={!archivedView} onPress={() => { setView("active"); }} testID="view-active" />
          <ToggleChip label={t("host.picker.view.archived")} on={archivedView} onPress={() => { setView("archived"); }} testID="view-archived" />
        </View>
      </View>
      {undo ? (
        <View ref={bannerRef} tabIndex={-1} role="status" testID="undo-banner" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3], padding: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface }}>
          <Text style={[styles.body, { flexGrow: 1, flexShrink: 1, flexBasis: 160 }]}>{t(undo.kind === "archived" ? "host.picker.undo.archived" : "host.picker.undo.unarchived", { title: undo.title })}</Text>
          <ActionButton variant="secondary" icon="back" label={t("host.picker.undo.action")} busy={operations[undo.id]?.state === "pending"} onPress={undoLast} testID="undo-archive" />
          <ActionButton variant="secondary" icon="close" label={t("host.picker.undo.close")} onPress={() => { const closing = undo; setUndo(null); focusRow(closing.id, [closing.kind === "archived" ? "unarchive" : "archive"], createRef); }} testID="undo-close" />
        </View>
      ) : null}
      {undo && operations[undo.id]?.state === "error" ? <Problem>{`${t(`host.picker.failed.${operations[undo.id]?.kind ?? "archive"}`)} ${operations[undo.id]?.error instanceof ApiError && (operations[undo.id]?.error as ApiError).status < 500 ? errorMessage(operations[undo.id]?.error, t) : ""}`.trim()}</Problem> : null}
      {query.isPending ? <EventsSkeleton label={t("host.common.loading")} /> : null}
      {(archivedView ? query.isError : loadFailed(query)) ? <View style={{ gap: spacing[3] }}><Problem>{t("host.picker.listError")}</Problem><ActionButton icon="refresh" variant="secondary" label={t("host.common.retry")} onPress={() => { void query.refetch(); }} testID="retry-list" /></View> : null}
      {empty ? (archivedView
        ? <EmptyState illustration="emptySearch" title={t("host.picker.archivedEmptyTitle")} body={t("host.picker.archivedEmptyBody")} />
        : <EmptyState illustration="welcomeHost" title={t("host.picker.emptyTitle")} body={t("host.picker.emptyBody")} />) : null}
      {rows.length && (loadFailed(guestCounts) || loadFailed(giftCounts)) ? (
        // Same strip as the undo banner: one bordered box holds the words and the retry (beside them when there is room, under them on a phone), instead of a loose sentence over a loose button (M2).
        <View role="status" testID="totals-error" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3], padding: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface }}>
          <Text style={[styles.muted, { flexGrow: 1, flexShrink: 1, flexBasis: 160 }]}>{t("host.picker.totalsError")}</Text>
          <ActionButton icon="refresh" variant="secondary" label={t("host.picker.totalsRetry")} onPress={() => { void guestCounts.refetch(); void giftCounts.refetch(); }} testID="retry-totals" />
        </View>
      ) : null}
      {rows.length ? <EventsTable rows={rows} archivedView={archivedView} operations={operations} onAction={onAction} /> : null}
      {(query.data?.items.length ?? 0) >= LIST_LIMIT ? <Text style={styles.muted} testID="list-limit">{t("host.picker.limitNote", { count: LIST_LIMIT })}</Text> : null}
      {archiving ? (
        <ConfirmDialog still visible title={t("host.picker.archive.title", { title: archiving.title })} body={t(archiving.celebration.status === "PUBLISHED" ? "host.picker.archive.bodyPublished" : "host.picker.archive.bodyDraft")} confirmLabel={t("host.picker.archive.confirm")} confirmTestID="archive-confirm" cancelTestID="archive-cancel"
          onConfirm={() => { const row = archiving; setArchiving(null); focusSoon(createRef); archive(row, true); }} onCancel={() => { const row = archiving; setArchiving(null); focusRow(row.celebration.id, ["archive"], createRef); }} />
      ) : null}
      {duplicating ? <DuplicateDialog row={duplicating.row} onClose={() => { setOperation(duplicating.row.celebration.id, undefined); setDuplicating(null); focusRow(duplicating.row.celebration.id, ["duplicate"], createRef); }} onCreated={(id) => { setDuplicating(null); onNavigate(withCelebration(HOST_ROUTES.summary, id)); }} setOperation={setOperation} /> : null}
    </Screen>
  );
}

/** A failure in words: the notice look without the entrance motion (nothing moves on the phone). */
function Problem({ children }: { readonly children: string }): ReactNode {
  const styles = useStyles();
  return <View role="alert" style={[styles.notice, styles.noticeError]}><Text style={styles.body}>{children}</Text></View>;
}

const DIALOG_FIELDS_MAX_HEIGHT = 380;

/** Duplicate: only the new name and date. The server copies content, places, programme and template, and leaves guests and reservations out. */
function DuplicateDialog({ row, onClose, onCreated, setOperation }: { readonly row: EventRow; readonly onClose: () => void; readonly onCreated: (id: string) => void; readonly setOperation: (id: string, operation: RowOperation | undefined) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const locale = useLocale();
  const duplicate = useDuplicateCelebration(client);
  const source = row.celebration;
  // «Copia de …» as a starting point the person edits; an untitled original starts empty and asks for a name.
  const [name, setName] = useState(row.title === t("host.picker.untitled") ? "" : t("host.picker.duplicate.copyOf", { title: row.title }).slice(0, LIMITS.title));
  const [date, setDate] = useState("");
  const [tried, setTried] = useState(false);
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
    duplicate.mutate({ id: source.id, input: { title: name.trim(), eventDate: `${date.trim()}T${time}` }, idempotencyKey: keyFor(source.id, name.trim(), `${date.trim()}T${time}`) }, {
      onSuccess: (created) => { forgetKey(source.id, name.trim(), `${date.trim()}T${time}`); setOperation(source.id, undefined); onCreated(created.id); },
      onError: (error) => setOperation(source.id, { kind: "duplicate", state: "error", error })
    });
  };
  return (
    <ConfirmDialog still visible title={t("host.picker.duplicate.title")} body={t("host.picker.duplicate.body")} confirmLabel={t("host.picker.duplicate.confirm")} confirmTestID="duplicate-confirm" cancelTestID="duplicate-cancel" busy={duplicate.isPending} onConfirm={submit} onCancel={onClose}>
      <ScrollView style={{ maxHeight: DIALOG_FIELDS_MAX_HEIGHT }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing[3] }}>
        <Field label={t("host.picker.duplicate.name")} value={name} onChange={(value) => { if (serverNameError) duplicate.reset(); setName(value); }} testID="duplicate-name" onSubmit={submit} {...(nameError ? { error: nameError } : {})} />
        <DateInput label={t("host.picker.duplicate.date")} value={date} onChange={(value) => { if (serverDateError) duplicate.reset(); setDate(value); }} minimumDate={eventCalendarDay(source.timeZone)} calendar={{ locale, timeZone: source.timeZone }} testID="duplicate-date" {...(dateError ? { error: dateError } : {})} />
        {duplicate.isError && !serverDateError && !serverNameError ? <Text role="alert" style={[styles.body, { color: palette.danger }]}>{schedulePast ? t("host.picker.duplicate.schedulePast") : `${t("host.picker.failed.duplicate")} ${errorMessage(duplicate.error, t)}`}</Text> : null}
      </ScrollView>
    </ConfirmDialog>
  );
}
