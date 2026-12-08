import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { LOCATIONS_KEY, MAIN_LOCATION, resolveLocation, pointOf, type CelebrationLocation } from "@rsvp/celebration-theme/model";
import { radius, spacing } from "@rsvp/design-tokens";
import { useEditCelebration, useHostProviderSearch, useMediaAssets, type Celebration, type TranslatedEventType } from "@rsvp/query-hooks";
import { joinList, timeZoneName, type Translate } from "@rsvp/i18n";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { CelebrationScreen, type Loaded, type ScreenProps } from "./gate";
import { asRecord, asRecords, asText, contentPatch, draftLocations, eventEndClock, isCalendarDate, newItemId, prunedLocations, scheduleContent, scheduleDraft, toWallClock, wallClockAt, withPlaceLocation, type ScheduleDraft } from "./content-draft";
import { eventCalendarDay, eventDateInstant } from "./event-date";
import { eventDateErrorKey, scheduleStartError } from "./celebration-errors";
import { EDITOR_SECTIONS, editorPath, editorSectionLabel, withCelebration, type EditorSection } from "./routes";
import { LocationField } from "./location-field";
import { useSaveHeader } from "./save-bar";
import { eventCopy, eventProfile, kindChoices, type ExtraPart } from "./event-profile";
import { EditorProgress, readyCount, SectionRow, sectionStates } from "./editor-sections";
import { previewView } from "./preview-model";
import { PreviewStage } from "./preview-stage";
import { usePreviewTheme } from "./preview-theme";
import { useSingleFlight } from "../platform/single-flight";
import { contentOverLimit, LIMITS, overLimit, overLimitSections, slugProblem } from "./limits";
import { saveProblem } from "./save-problems";
import { Enter, useColors } from "@rsvp/ui";
import { ActionButton, ChoiceGroup, DateInput, Field, FilterSelect, Notice, OverflowMenu, TimeInput, useStyles } from "./ui";
import { celebrationCity } from "./providers/parts";

/** C7–C11 · Hosts, venues, story, schedule and other sections. Saving never loses what was typed. */

const BUILT_IN_FIELDS = ["title", "subtitle", "eventDate", "venueName"];
const PATH_SEPARATOR = ".";
const HOST_PREFIX = "hosts.";
/** Rows are kept as typed while editing (a freshly added row is empty); blank ones are dropped when saving. */
const REQUIRED_ROW_FIELD: Readonly<Record<string, string>> = { venues: "name", faq: "question", recommendations: "name" };

const SCHEDULE_ERROR = { format: "host.editor.schedule.startInvalid", past: "host.editor.schedule.startNotFuture", range: "host.editor.schedule.outOfRange" } as const;

type Draft = Record<string, unknown>;
type Row = Readonly<Record<string, string>>;

/** Required fields of the event type that no dedicated editor covers (e.g. childName for a baptism). */
export function extraFields(eventType: TranslatedEventType | undefined): string[] {
  return (eventType?.requiredFieldsForPublish ?? []).filter((field) => !BUILT_IN_FIELDS.includes(field) && !field.includes(PATH_SEPARATOR));
}

export function fieldLabel(t: Translate, field: string, fallbackKey = "host.editor.general.extraField"): string {
  const key = `host.publish.fields.${field}`;
  const label = t(key);
  return label === key ? t(fallbackKey, { field }) : label;
}

const ROW_KEYS: Readonly<Record<string, readonly string[]>> = { venues: ["key", "kind", "name", "address"], faq: ["question", "answer"], recommendations: ["kind", "name", "description", "listingId"] };
const rows = (value: unknown, keys: readonly string[]): Row[] => asRecords(value).map((item) => Object.fromEntries(keys.map((key) => [key, asText(item[key])])));
const compact = (items: readonly Row[], required: string): Row[] => items.filter((item) => item[required]?.trim()).map((item) => Object.fromEntries(Object.entries(item).filter(([, value]) => value.trim())));

/**
 * V49 · a recommendation links to a DOne provider by choosing it from the providers of the celebration's city, never by typing a «partner code».
 * The link still goes through `/r/{listingId}`. A provider saved before and no longer listed keeps its value and says so.
 * Every provider of the city can be reached: the picker searches by name (above `SEARCH_THRESHOLD` options) among the pages already loaded,
 * and «Cargar más» brings the next page of `useHostProviderSearch` until there are no more. The contract has no text search on `/providers`.
 */
function ListingPicker({ celebration, value, onChange }: { readonly celebration: Celebration; readonly value: string; readonly onChange: (value: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const client = useApiClient();
  const city = celebrationCity(celebration);
  const search = useHostProviderSearch(client, { eventType: celebration.eventTypeCode, ...(city ? { city } : {}), locale });
  const seen = new Set<string>();
  const options = [{ value: "", label: t("host.editor.extra.listingNone") }];
  for (const card of search.data?.pages.flatMap((page) => page.items) ?? []) {
    if (seen.has(card.listingId)) continue;
    seen.add(card.listingId);
    const business = card.providerName ?? card.name;
    options.push({ value: card.listingId, label: card.name !== business ? `${business} · ${card.name}` : business });
  }
  if (value && !seen.has(value)) options.push({ value, label: t("host.editor.extra.listingSaved") });
  const total = search.data?.pages[0]?.total ?? 0;
  const more = search.hasNextPage === true;
  return (
    <View style={{ gap: spacing[1], alignItems: "flex-start" }}>
      <Text style={styles.label}>{t("host.editor.extra.listingId")}</Text>
      <FilterSelect label={t("host.editor.extra.listingId")} value={value} onChange={onChange} options={options} testID="recommendation-listing" />
      {more ? <Text style={styles.muted}>{t("host.editor.extra.listingShown", { shown: seen.size, total })}</Text> : null}
      {more ? <ActionButton variant="secondary" label={t("host.editor.extra.listingMore")} busy={search.isFetchingNextPage} onPress={() => { if (!search.isFetchingNextPage) void search.fetchNextPage(); }} testID="recommendation-listing-more" /> : null}
      {search.isError ? <Text style={styles.muted}>{t("host.editor.extra.listingFailed")}</Text> : null}
    </View>
  );
}

/** Field error text when the value is over its limit; spread into a Field. */
function limitError(t: Translate, value: string, max: number | undefined): { readonly error?: string } {
  const excess = max === undefined ? null : overLimit(value, max);
  return excess === null || max === undefined ? {} : { error: t("host.limits.tooLong", { count: excess, max }) };
}

function ListEditor({ items, onChange, fields, itemLabel, addLabel, t }: { readonly items: readonly Row[]; readonly onChange: (items: Row[]) => void; readonly fields: readonly { readonly key: string; readonly label: string; readonly multiline?: boolean; readonly max?: number; readonly choices?: readonly { readonly value: string; readonly label: string }[]; /** A field drawn by the caller (it receives the row and how to change one of its values). */ readonly render?: (item: Row, update: (key: string, value: string) => void, index: number) => ReactNode }[]; readonly itemLabel: (n: number) => string; readonly addLabel: string; readonly t: Translate }): ReactNode {
  const styles = useStyles();
  const update = (index: number, key: string, value: string): void => onChange(items.map((item, position) => (position === index ? { ...item, [key]: value } : item)));
  const move = (index: number, delta: number): void => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    onChange(next);
  };
  return (
    <View style={{ gap: 12 }}>
      {items.map((item, index) => (
        <View key={item["id"] ?? `${index}-${fields[0]?.key}`} style={styles.card} accessibilityLabel={itemLabel(index + 1)}>
          <View style={[styles.row, { justifyContent: "space-between", flexWrap: "nowrap" }]}>
            <Text style={styles.label}>{itemLabel(index + 1)}</Text>
            <OverflowMenu label={`${t("ui.moreOptions")}: ${itemLabel(index + 1)}`} items={[
              { key: "up", label: t("host.common.moveUp"), onPress: () => move(index, -1), disabled: !index },
              { key: "down", label: t("host.common.moveDown"), onPress: () => move(index, 1), disabled: index === items.length - 1 },
              { key: "remove", label: t("host.common.remove"), onPress: () => onChange(items.filter((_, position) => position !== index)), destructive: true }
            ]} />
          </View>
          {fields.map((field) => field.render ? <View key={field.key}>{field.render(item, (key, value) => update(index, key, value), index)}</View>
            : field.choices
            ? <ChoiceGroup key={field.key} label={field.label} choices={field.choices} value={item[field.key] ?? null} onChange={(value) => update(index, field.key, value)} />
            : <Field key={field.key} label={field.label} value={item[field.key] ?? ""} multiline={field.multiline} {...limitError(t, item[field.key] ?? "", field.max)} onChange={(value) => update(index, field.key, value)} />)}
        </View>
      ))}
      <ActionButton variant="secondary" label={addLabel} onPress={() => onChange([...items, Object.fromEntries(fields.map((field) => [field.key, field.choices?.[0]?.value ?? ""]))])} />
    </View>
  );
}

type Plan = { readonly ok: false; readonly message: string; readonly scheduleId?: string } | { readonly ok: true; readonly patch: Record<string, unknown>; readonly slugChanged: boolean; readonly content: Draft };

const WIDE = 960;
const LIST_WIDTH = 232;
const PART_MAX_WIDTH = 720;
const SUBHEADING_SIZE = 16;
const PREVIEW_DIALOG_WIDTH = 640;
/** The day reads in full («18 de diciembre de 2026»): on a phone the time goes under the date; on a tablet or a wide screen they share the row. */
const FIELD_BASIS = 220;
const TIME_BASIS = 120;
const DEFAULT_END_TIME = "23:59";

/** A part of the invitation: its name, one line about it and its fields, laid on the page rather than in a card of its own. */
function Part({ name, about, children }: { readonly name: string; readonly about: string; readonly children: ReactNode }): ReactNode {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  return (
    <View style={{ gap: spacing[4], maxWidth: PART_MAX_WIDTH }}>
      <View style={{ gap: spacing[1] }}>
        {/* The row above already names the part when the list is an accordion. */}
        {width >= WIDE ? <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{name}</Text> : null}
        <Text style={styles.muted}>{about}</Text>
      </View>
      {children}
    </View>
  );
}

function SubHeading({ children }: { readonly children: string }): ReactNode {
  const styles = useStyles();
  return <Text accessibilityRole="header" aria-level={3} style={[styles.label, { fontSize: SUBHEADING_SIZE }]}>{children}</Text>;
}

/** The invitation as the guest page would show it right now, including what is typed and not saved yet. */
function DraftPreview({ celebration, eventType, content, slug, onClose }: { readonly celebration: Celebration; readonly eventType: TranslatedEventType | undefined; readonly content: Draft; readonly slug: string; readonly onClose: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const locale = useLocale();
  const media = useMediaAssets(client, celebration.id);
  const theme = usePreviewTheme(celebration, eventType);
  const { eventTiming, ...saved } = celebration;
  const datesChanged = content["eventDate"] !== saved.content["eventDate"] || content["eventEndsAt"] !== saved.content["eventEndsAt"];
  const view = previewView({ ...saved, slug, content, ...(eventTiming && !datesChanged ? { eventTiming } : {}) }, eventType, locale);
  const images = (media.data?.items ?? []).filter((asset) => asset.status === "PROCESSED").map((asset) => ({ id: asset.id, width: asset.width, height: asset.height, isCover: asset.isCover, ...(asset.purpose ? { purpose: asset.purpose } : {}), variants: asset.variants }));
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View accessibilityViewIsModal role="dialog" aria-label={t("host.editor.previewTitle")} style={[styles.dialog, { maxWidth: PREVIEW_DIALOG_WIDTH, maxHeight: "92%" }]}>
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <Text accessibilityRole="header" style={styles.subtitle}>{t("host.editor.previewTitle")}</Text>
            <ActionButton icon="close" variant="secondary" label={t("host.editor.closePreview")} onPress={onClose} testID="close-preview" />
          </View>
          <Text style={styles.muted}>{t("host.editor.previewDraftNote")}</Text>
          <ScrollView>
            <PreviewStage theme={theme} view={view} gallery={images} label={t("host.preview.frame")} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Editor({ loaded, section, saved, onSaved, onNavigate }: { readonly loaded: Loaded; readonly section: EditorSection; readonly saved: boolean; readonly onSaved: (saved: boolean) => void; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const once = useSingleFlight();
  const client = useApiClient();
  const { width } = useWindowDimensions();
  const { celebration, eventType } = loaded;
  const mutation = useEditCelebration(client, celebration.id);
  const [draft, setDraft] = useState<Draft>(() => ({ ...celebration.content }));
  const [eventDate, setEventDate] = useState(() => wallClockAt(celebration, "eventDate"));
  const [schedule, setSchedule] = useState<ScheduleDraft[]>(() => scheduleDraft(celebration));
  const savedEnd = eventEndClock(celebration);
  const savedEndTime = savedEnd.time || DEFAULT_END_TIME;
  const [endDay, setEndDay] = useState(savedEnd.date);
  const [endTime, setEndTime] = useState(savedEndTime);
  const [endOpen, setEndOpen] = useState(Boolean(savedEnd.date));
  const [showScheduleValidation, setShowScheduleValidation] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [slug, setSlug] = useState(celebration.slug);
  const [previewing, setPreviewing] = useState(false);
  const [attempted, setAttempted] = useState(false);
  /** What the form held when it was last sent: a refusal from the server speaks about that, and stops applying once it changes. */
  const [submitted, setSubmitted] = useState<string | null>(null);
  const slugEditable = celebration.status === "DRAFT";
  const slugIssue = slugEditable && slug !== celebration.slug ? slugProblem(slug) : null;
  const text = (key: string): string => asText(draft[key]);
  const set = (key: string, value: unknown): void => setDraft((current) => ({ ...current, [key]: value }));
  const hosts = asRecord(draft["hosts"]);
  const locations = draftLocations(draft[LOCATIONS_KEY]);
  /** The point shown for the main venue: the saved one, or the one an old link carried (marked unverified) so the host can confirm it. */
  const mainLocation: CelebrationLocation | null = resolveLocation({ saved: locations[MAIN_LOCATION], name: text("venueName"), legacy: pointOf(text("venueMapUrl")) }) ?? (locations[MAIN_LOCATION] ?? null);
  const wide = width >= WIDE;
  const date = toWallClock(eventDate);
  const originalDate = wallClockAt(celebration, "eventDate");
  const unchangedDate = originalDate.date === eventDate.date && originalDate.time === eventDate.time;
  const instant = !unchangedDate && date.ok && date.value ? eventDateInstant(date.value, celebration.timeZone) : null;
  const storedInstant = Date.parse(asText(celebration.content["eventDate"]));
  const datePassed = (): boolean => instant !== null && instant !== storedInstant && instant <= Date.now();
  const pastDate = datePassed();
  const endBeforeStart = Boolean(endDay) && isCalendarDate(eventDate.date.trim()) && endDay < eventDate.date.trim();
  const endDateError = endBeforeStart ? t("host.editor.schedule.endBeforeStart") : endDay && !isCalendarDate(endDay.trim()) ? t("host.onboarding.dateInvalid") : undefined;
  const endsOnAnotherDay = endDay.trim() > eventDate.date.trim();
  const effectiveEndTime = endTime.trim() || DEFAULT_END_TIME;
  const endClock = endsOnAnotherDay ? toWallClock({ date: endDay, time: effectiveEndTime }) : null;
  // The day of an activity is asked only when the event lasts more than a day (or an old activity already sits on another day).
  const multiDay = endDay > eventDate.date.trim() || schedule.some((item) => item.date !== "" && item.date !== eventDate.date.trim());
  const serverDateError = eventDateErrorKey(mutation.error);
  const submittedDate = mutation.variables?.patch.content?.["eventDate"];
  const dateMatchesSubmission = submittedDate === undefined ? unchangedDate : date.ok && submittedDate === date.value;
  const currentDateError = dateMatchesSubmission ? serverDateError : null;
  const dateErrorKey = currentDateError ?? (pastDate ? "host.onboarding.dateRejected" : null);
  const formKey = JSON.stringify([draft, eventDate, endDay, endTime, schedule, slug]);
  const refusal = saveProblem(mutation.error);
  const refusalApplies = refusal !== null && submitted === formKey;
  const inlineEndError = refusalApplies && refusal.field === "eventEndsAt";
  const invalidEndTime = endClock?.ok === false ? t("host.errors.save.INVALID_EVENT_END") : undefined;
  const endTimeError = inlineEndError ? t(refusal.key) : invalidEndTime;
  const refusedSection = refusalApplies && refusal.section !== null && refusal.section !== "languages" ? refusal.section : null;
  const tooLongSections = overLimitSections(draft, schedule, extraFields(eventType));
  const states = sectionStates({ draft, eventDate, schedule, eventType, invalidEventDate: !date.ok || Boolean(dateErrorKey), review: [...tooLongSections, ...(refusedSection ? [refusedSection] : [])] });
  const today = eventCalendarDay(celebration.timeZone);
  const setDatePart = (part: "date" | "time", value: string): void => {
    if (serverDateError) mutation.reset();
    if (invalid === t("host.onboarding.dateRejected")) setInvalid(null);
    setEventDate((current) => ({ ...current, [part]: value }));
  };
  const serverScheduleError = scheduleStartError(mutation.error);
  const submittedSchedule = mutation.variables?.patch.content?.["schedule"];
  const submittedScheduleIndex = serverScheduleError?.index ?? null;
  const rejectedScheduleId = submittedScheduleIndex !== null && Array.isArray(submittedSchedule)
    ? asText(asRecord(submittedSchedule[submittedScheduleIndex])["id"])
    : "";
  const changeScheduleTime = (item: Row, update: (key: string, value: string) => void, part: "date" | "time", value: string): void => {
    if (rejectedScheduleId && item["id"] === rejectedScheduleId && item[part] !== value) mutation.reset();
    update(part, value);
  };

  const copy = (key: Parameters<typeof eventCopy>[2]): string => eventCopy(t, celebration.eventTypeCode, key);
  /** The story part reads per type ("Historia" for a wedding, "Sobre el evento" for a corporate one); the rest read the same for all. */
  const partName = (part: EditorSection): string => (part === "historia" ? copy("storyName") : t(editorSectionLabel[part]));
  /** What saving would send, or why it cannot be sent. Also tells whether there is anything unsaved. */
  const plan = (hasPassed: boolean): Plan => {
    if (slugIssue) return { ok: false, message: t(`host.limits.slug${slugIssue === "length" ? "Length" : "Pattern"}`) };
    if (contentOverLimit(draft, schedule, extraFields(eventType)) > 0) return { ok: false, message: t("host.limits.fieldsTooLongIn", { sections: tooLongSections.map((part) => partName(part)).join(", ") }) };
    if (!date.ok) return { ok: false, message: t(isCalendarDate(eventDate.date.trim()) ? "host.onboarding.timeInvalid" : "host.onboarding.dateInvalid") };
    if (hasPassed) return { ok: false, message: t("host.onboarding.dateRejected") };
    if (endDateError) return { ok: false, message: endDateError };
    if (invalidEndTime) return { ok: false, message: invalidEndTime };
    const endsAt = endClock?.ok ? endClock.value : null;
    // Moving the event day moves the activities that follow it, so the programme is checked again then too.
    const unchangedSchedule = unchangedDate && JSON.stringify(scheduleDraft(celebration)) === JSON.stringify(schedule);
    const items = unchangedSchedule ? null : scheduleContent(schedule, celebration, Date.now(), { start: eventDate.date.trim(), ...(endsAt ? { end: endDay.trim() } : {}) });
    if (items && !items.ok) return { ok: false, scheduleId: items.id, message: t(SCHEDULE_ERROR[items.reason]) };
    const compacted = Object.fromEntries(Object.entries(REQUIRED_ROW_FIELD).filter(([key]) => Array.isArray(draft[key])).map(([key, required]) => [key, compact(rows(draft[key], ROW_KEYS[key] ?? []), required)]));
    const next: Draft = { ...prunedLocations({ ...draft, ...compacted }), ...(unchangedDate ? {} : { eventDate: date.value }), ...(items ? { schedule: items.value } : {}) };
    const endChanged = endDay !== savedEnd.date || (endsOnAnotherDay && effectiveEndTime !== savedEndTime) || (!unchangedDate && !endsOnAnotherDay);
    if (endChanged) {
      if (endsAt) next["eventEndsAt"] = endsAt;
      else delete next["eventEndsAt"];
    }
    return { ok: true, patch: contentPatch(celebration.content, next), slugChanged: slugEditable && slug !== celebration.slug, content: next };
  };
  /**
   * What the event type needs to publish and is still empty, by field (`hosts.ROLE` for a host). Saving is refused while
   * any is missing: an invitation is never stored half filled "just because".
   */
  const requiredMissing = (): string[] => {
    const required = eventType?.requiredFieldsForPublish ?? ["title"];
    return [...new Set(["title", ...required])].filter((field) => {
      if (field === "eventDate") return !eventDate.date.trim() || !eventDate.time.trim();
      if (field.startsWith(HOST_PREFIX)) return !asText(hosts[field.slice(HOST_PREFIX.length)]).trim();
      return !text(field).trim();
    });
  };
  const requiredLabel = (field: string): string => (field.startsWith(HOST_PREFIX) ? eventType?.hostRoles.find((role) => role.role === field.slice(HOST_PREFIX.length))?.label ?? field : field === "eventDate" ? `${t("host.onboarding.dateLabel")} / ${t("host.onboarding.timeLabel")}` : field === "title" ? t("host.editor.general.title") : field === "venueName" ? t("host.editor.general.venueName") : fieldLabel(t, field));
  /** Places an activity can be held at: «sin lugar» plus the venues of the list that have a name. */
  const venueChoices = [{ value: "", label: t("host.editor.schedule.noVenue") }, ...asRecords(draft["venues"]).filter((venue) => asText(venue["key"]) && asText(venue["name"]).trim()).map((venue) => ({ value: asText(venue["key"]), label: asText(venue["name"]) }))];
  const lacking = attempted ? requiredMissing() : [];
  const dateFieldError = dateErrorKey ? t(dateErrorKey) : lacking.includes("eventDate") && !eventDate.date.trim() ? t("host.onboarding.dateInvalid") : undefined;
  const need = (field: string): { readonly error?: string } => (lacking.includes(field) ? { error: t("host.onboarding.required") } : {});
  const current = plan(pastDate);
  const scheduleIssue = showScheduleValidation && !current.ok && current.scheduleId
    ? { id: current.scheduleId, message: current.message }
    : serverScheduleError ? { id: rejectedScheduleId, message: t("host.editor.schedule.startNotFuture") } : null;
  const scheduleRowVisible = scheduleIssue && schedule.some((item) => item.id === scheduleIssue.id);
  const dirty = !current.ok || Object.keys(current.patch).length > 0 || current.slugChanged;
  const previewContent = current.ok && !currentDateError
    ? { ...current.content, ...(instant !== null ? { eventDate: new Date(instant).toISOString() } : {}) }
    : draft;

  const save = (): void => {
    setInvalid(null);
    const result = plan(datePassed());
    setShowScheduleValidation(!result.ok && Boolean(result.scheduleId));
    if (!result.ok) { if (!result.scheduleId) setInvalid(result.message); return; }
    const absent = requiredMissing();
    setAttempted(absent.length > 0);
    if (absent.length) { setInvalid(t("host.limits.requiredMissing", { fields: absent.map(requiredLabel).join(", ") })); return; }
    if (!Object.keys(result.patch).length && !result.slugChanged) { onSaved(true); return; }
    onSaved(false);
    setSubmitted(formKey);
    once((release) => { mutation.mutateAsync({ target: celebration, patch: { ...(result.slugChanged ? { slug } : {}), ...(Object.keys(result.patch).length ? { content: result.patch } : {}) } }).then(() => onSaved(true), () => undefined).finally(release); });
  };
  const profile = eventProfile(eventType, celebration.content, EDITOR_SECTIONS);
  const extraNames: Readonly<Record<ExtraPart, string>> = { dressCode: t("host.editor.extra.dressCode"), faq: t("host.editor.extra.faq"), recommendations: t("host.editor.extra.recommendations") };
  const extrasAbout = t("host.editor.about.extras", { list: joinList(profile.extras.map((extra) => extraNames[extra].toLowerCase()), locale) });
  /** A link to a part this type does not use (or a stale one) lands on the basics, never on an empty page. */
  const shown: EditorSection = profile.parts.includes(section) ? section : "general";
  const go = (next: EditorSection): void => onNavigate(withCelebration(editorPath(next), celebration.id));

  const bodies: Readonly<Record<EditorSection, () => ReactNode>> = {
    general: () => (
      <Part name={partName("general")} about={t("host.editor.about.general")}>
        <Field label={t("host.editor.general.title")} value={text("title")} {...need("title")} {...limitError(t, text("title"), LIMITS.title)} onChange={(value) => set("title", value)} testID="field-title" />
        <Field label={t("host.editor.general.subtitle")} value={text("subtitle")} {...limitError(t, text("subtitle"), LIMITS.subtitle)} onChange={(value) => set("subtitle", value)} />
        <View style={[styles.row, { alignItems: "flex-start" }]}>
          <View style={{ flexGrow: 1, flexBasis: FIELD_BASIS }}><DateInput label={t("host.onboarding.dateLabel")} value={eventDate.date} onChange={(value) => setDatePart("date", value)} calendar={{ locale, timeZone: celebration.timeZone }} minimumDate={today} testID="field-event-date"
            {...(dateFieldError ? { error: dateFieldError } : {})} /></View>
          <View style={{ flexGrow: 1, flexBasis: TIME_BASIS }}><TimeInput label={t("host.onboarding.timeLabel")} value={eventDate.time} onChange={(value) => setDatePart("time", value)} testID="field-event-time" {...(lacking.includes("eventDate") && !eventDate.time.trim() ? { error: t("host.onboarding.timeInvalid") } : {})} /></View>
        </View>
        <Text style={styles.muted}>{t("host.editor.schedule.zoneHelp", { timeZone: timeZoneName(celebration.timeZone, locale) })}</Text>
        {endOpen || inlineEndError ? (
          <View style={[styles.row, { alignItems: "flex-start" }]}>
            <View style={{ flexGrow: 1, flexBasis: FIELD_BASIS }}>
              <DateInput label={t("host.editor.general.endDate")} value={endDay} onChange={setEndDay} calendar={{ locale, timeZone: celebration.timeZone }} minimumDate={eventDate.date || today} testID="field-event-end-date"
                {...(endDateError ? { error: endDateError } : {})} />
            </View>
            <View style={{ flexGrow: 1, flexBasis: TIME_BASIS }}>
              <TimeInput label={t("host.editor.general.endTime")} value={endTime} onChange={setEndTime} help={t("host.editor.general.endTimeHelp")} testID="field-event-end-time"
                {...(endTimeError ? { error: endTimeError } : {})} />
            </View>
          </View>
        ) : (
          <Pressable role="button" onPress={() => setEndOpen(true)} testID="event-multi-day" style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={[styles.muted, { textDecorationLine: "underline" }]}>{t("host.editor.general.multiDay")}</Text>
          </Pressable>
        )}
        <LocationField content={draft} referenceHelp={copy("referenceHelp")} referencePlaceholder={copy("referencePlaceholder")} placeholder={copy("venuePlaceholder")} name={text("venueName")} onName={(value) => set("venueName", value)} location={mainLocation} onLocation={(location) => setDraft((current) => withPlaceLocation(current, MAIN_LOCATION, location))} testID="field-venue"
          {...(need("venueName").error ?? limitError(t, text("venueName"), LIMITS.venueName).error ? { nameError: need("venueName").error ?? limitError(t, text("venueName"), LIMITS.venueName).error } : {})} />
        {extraFields(eventType).map((field) => <Field key={field} label={fieldLabel(t, field)} value={text(field)} {...need(field)} {...limitError(t, text(field), LIMITS.extraField)} onChange={(value) => set(field, value)} />)}
        <Field label={t("host.editor.general.slug")} value={slug} onChange={(value) => setSlug(value.toLowerCase())} testID="slug"
          help={slugEditable ? t("host.onboarding.slugHelp", { url: `/c/${slug}` }) : t("host.editor.general.slugLocked")} {...(slugIssue ? { error: t(`host.limits.slug${slugIssue === "length" ? "Length" : "Pattern"}`) } : refusalApplies && refusal.field === "slug" ? { error: t(refusal.key) } : {})} />
      </Part>
    ),
    anfitriones: () => (
      <Part name={partName("anfitriones")} about={t("host.editor.about.anfitriones")}>
        <Text style={styles.muted}>{t("host.editor.hosts.help", { eventType: eventType?.name ?? celebration.eventTypeCode })}</Text>
        {(eventType?.hostRoles ?? []).map((role) => <Field key={role.role} label={role.label} value={asText(hosts[role.role])} {...need(`${HOST_PREFIX}${role.role}`)} {...limitError(t, asText(hosts[role.role]), LIMITS.hostName)} onChange={(value) => set("hosts", { ...hosts, [role.role]: value })} />)}
      </Part>
    ),
    lugares: () => (
      <Part name={partName("lugares")} about={copy("venuesAbout")}>
        <ListEditor t={t} items={rows(draft["venues"], ["key", "kind", "name", "address"])} onChange={(items) => set("venues", items.map((item, index) => ({ ...item, key: item["key"] || newItemId(`venue${index}`) })))}
          itemLabel={(n) => t("host.editor.venues.item", { n })} addLabel={t("host.editor.venues.add")}
          fields={[{ key: "name", label: t("host.editor.venues.name"), max: LIMITS.venueName, render: (item, update, index) => (
            <LocationField content={draft} referenceHelp={copy("referenceHelp")} referencePlaceholder={copy("referencePlaceholder")} name={item["name"] ?? ""} onName={(value) => update("name", value)} nameLabel={t("host.editor.venues.name")} testID={`field-venue-${item["key"] || "new"}`}
              location={item["key"] ? resolveLocation({ saved: locations[item["key"]], name: item["name"] ?? "" }) ?? (locations[item["key"]] ?? null) : null}
              onLocation={(location) => setDraft((current) => {
                // A venue saved before keys existed has none: it gets one now, so its point is never lost.
                const key = asText(asRecords(current["venues"])[index]?.["key"]) || item["key"] || newItemId(`venue${index}`);
                const venues = asRecords(current["venues"]).map((venue, position) => (position === index && !asText(venue["key"]) ? { ...venue, key } : venue));
                return withPlaceLocation({ ...current, venues }, key, location);
              })}
              {...(overLimit(item["name"] ?? "", LIMITS.venueName) === null ? {} : { nameError: t("host.limits.tooLong", { count: overLimit(item["name"] ?? "", LIMITS.venueName) ?? 0, max: LIMITS.venueName }) })} />) }, { key: "address", label: t("host.editor.venues.address"), max: LIMITS.venueAddress }, { key: "kind", label: t("host.editor.venues.kind"), choices: kindChoices(t, celebration.eventTypeCode, "venues", asRecords(draft["venues"]).map((venue) => asText(venue["kind"]))) }]} />
      </Part>
    ),
    historia: () => (
      <Part name={partName("historia")} about={copy("storyAbout")}>
        <Field label={copy("storyLabel")} help={copy("storyHelp")} value={text("story")} {...limitError(t, text("story"), LIMITS.story)} onChange={(value) => set("story", value)} multiline />
      </Part>
    ),
    itinerario: () => (
      <Part name={partName("itinerario")} about={t("host.editor.about.itinerario")}>
        <Text style={styles.muted}>{t("host.editor.schedule.zoneHelp", { timeZone: timeZoneName(celebration.timeZone, locale) })}</Text>
        {scheduleIssue && !scheduleRowVisible ? <Notice kind="error">{scheduleIssue.message}</Notice> : null}
        <ListEditor t={t} items={schedule.map((item) => ({ ...item }))} onChange={(items) => setSchedule(items.map((item) => ({ id: item["id"] || newItemId("s"), title: item["title"] ?? "", description: item["description"] ?? "", venueKey: item["venueKey"] ?? "", date: item["date"] ?? "", time: item["time"] ?? "" })))}
          itemLabel={(n) => t("host.editor.schedule.item", { n })} addLabel={t("host.editor.schedule.add")}
          fields={[
            { key: "title", label: t("host.editor.schedule.title"), max: LIMITS.scheduleTitle },
            ...(multiDay ? [{ key: "date", label: t("host.editor.schedule.day"), render: (item: Row, update: (key: string, value: string) => void) => (
              <DateInput label={t("host.editor.schedule.day")} value={item["date"] ?? ""} calendar={{ locale, timeZone: celebration.timeZone }} minimumDate={eventDate.date || today}
                onChange={(value) => changeScheduleTime(item, update, "date", value)} />
            ) }] : []),
            { key: "time", label: t("host.onboarding.timeLabel"), render: (item, update) => (
              <TimeInput label={t("host.onboarding.timeLabel")} value={item["time"] ?? ""} onChange={(value) => changeScheduleTime(item, update, "time", value)}
                {...(scheduleIssue && scheduleIssue.id === item["id"] ? { error: scheduleIssue.message } : {})} />
            ) },
            { key: "description", label: t("host.editor.schedule.description"), multiline: true, max: LIMITS.scheduleDescription },
            ...(venueChoices.length > 1 ? [{ key: "venueKey", label: t("host.editor.schedule.venue"), choices: venueChoices }] : [])
          ]} />
      </Part>
    ),
    secciones: () => (
      <Part name={partName("secciones")} about={extrasAbout}>
        {profile.extras.includes("dressCode") ? <>
        <SubHeading>{t("host.editor.extra.dressCode")}</SubHeading>
        <Field label={t("host.editor.extra.dressCode")} value={text("dressCode")} {...limitError(t, text("dressCode"), LIMITS.dressCode)} onChange={(value) => set("dressCode", value)} multiline />
        </> : null}
        {profile.extras.includes("faq") ? <>
        <SubHeading>{t("host.editor.extra.faq")}</SubHeading>
        <ListEditor t={t} items={rows(draft["faq"], ["question", "answer"])} onChange={(items) => set("faq", items)} itemLabel={(n) => t("host.editor.extra.item", { n })} addLabel={t("host.editor.extra.addFaq")}
          fields={[{ key: "question", label: t("host.editor.extra.question"), max: LIMITS.faqQuestion }, { key: "answer", label: t("host.editor.extra.answer"), multiline: true, max: LIMITS.faqAnswer }]} />
        </> : null}
        {profile.extras.includes("recommendations") ? <>
        <SubHeading>{t("host.editor.extra.recommendations")}</SubHeading>
        <Text style={styles.muted}>{t("host.editor.extra.listingHelp")}</Text>
        <ListEditor t={t} items={rows(draft["recommendations"], ["kind", "name", "description", "listingId"])} onChange={(items) => set("recommendations", items)} itemLabel={(n) => t("host.editor.extra.item", { n })} addLabel={t("host.editor.extra.addRecommendation")}
          fields={[{ key: "name", label: t("host.editor.extra.recommendationName"), max: LIMITS.recommendationName }, { key: "description", label: t("host.editor.extra.recommendationDescription"), multiline: true, max: LIMITS.recommendationDescription }, { key: "listingId", label: t("host.editor.extra.listingId"), render: (item, update) => <ListingPicker celebration={celebration} value={item["listingId"] ?? ""} onChange={(value) => update("listingId", value)} /> }, { key: "kind", label: t("host.editor.extra.recommendationKind"), choices: kindChoices(t, celebration.eventTypeCode, "recommendations", asRecords(draft["recommendations"]).map((row) => asText(row["kind"]))) }]} />
        </> : null}
      </Part>
    )
  };

  useSaveHeader({ dirty, saved, busy: mutation.isPending,
    invalid: (shown === "general" && (invalid === dateFieldError || invalid === endDateError || invalid === endTimeError) ? null : invalid) ?? (shown !== "itinerario" ? scheduleIssue?.message ?? null : null),
    error: refusal !== null && (!refusalApplies || (inlineEndError && shown === "general")) ? null : serverScheduleError || (serverDateError && (shown === "general" || !currentDateError)) ? null : mutation.error,
    onReload: loaded.refetch, onSave: save, saveTestID: "save-content",
    menu: <OverflowMenu items={[{ key: "preview", label: t("host.editor.viewPreview"), onPress: () => setPreviewing(true), testID: "view-preview" }]} /> });
  /** The part's fields, with what the server refused about it above them when the refusal has no single field of its own. */
  const body = (part: EditorSection): ReactNode => (
    <>
      {refusalApplies && refusedSection === part && refusal.field === null ? <Notice kind="error">{t(refusal.key)}</Notice> : null}
      {bodies[part]()}
    </>
  );
  const list = (
    <View role="navigation" aria-label={t("host.editor.list")} style={{ gap: spacing[1] }}>
      {profile.parts.map((item) => (
        // Phone: the open part and its fields are one bordered block, so it is clear which fields belong to which part (M2).
        <View key={item} {...(!wide && item === shown ? { testID: "editor-open-part" } : {})} style={!wide && item === shown ? { borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, backgroundColor: palette.surface, padding: spacing[1] } : undefined}>
          <SectionRow section={item} name={partName(item)} state={states[item]} current={item === shown} onPress={() => go(item)} />
          {!wide && item === shown ? <Enter from="down" key={item}><View style={{ paddingTop: spacing[4], paddingBottom: spacing[3], paddingHorizontal: spacing[3] }}>{body(item)}</View></Enter> : null}
        </View>
      ))}
    </View>
  );
  return (
    <View style={{ gap: spacing[4] }}>
      <EditorProgress done={readyCount(states, profile.parts)} total={profile.parts.length} />
      {wide ? (
        <View style={{ flexDirection: "row", gap: spacing[8], alignItems: "flex-start" }}>
          <View style={{ width: LIST_WIDTH }}>{list}</View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Enter from="down" key={shown}>{body(shown)}</Enter>
          </View>
        </View>
      ) : list}
      {previewing ? <DraftPreview celebration={celebration} eventType={eventType} content={previewContent} slug={slug} onClose={() => setPreviewing(false)} /> : null}
    </View>
  );
}

export function ContentEditorScreen({ celebrationId, onNavigate, onChooseCelebration, section }: ScreenProps & { readonly section: EditorSection }): ReactNode {
  const t = useT();
  const [saved, setSaved] = useState(false);
  return (
    <CelebrationScreen celebrationId={celebrationId} onNavigate={onNavigate} {...(onChooseCelebration ? { onChooseCelebration } : {})} current="editor" editable title={t("host.editor.title")} intro={t("host.editor.intro")}>
      {(loaded) => (
        // Keyed by version only: moving between parts keeps what was typed; after a save or a reload the form restarts from the stored content.
        <Editor key={loaded.celebration.version} loaded={loaded} section={section} saved={saved} onSaved={setSaved} onNavigate={onNavigate} />
      )}
    </CelebrationScreen>
  );
}

export type { Celebration };
