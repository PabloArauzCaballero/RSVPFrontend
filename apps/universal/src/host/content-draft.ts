import { LOCATIONS_KEY, MAIN_LOCATION, eventInstant, eventWallClock, legacyLink, readLocations, withLocation, type CelebrationLocation } from "@rsvp/celebration-theme/model";
import type { Celebration } from "@rsvp/query-hooks";
import { eventDateInstant } from "./event-date";

/**
 * Editing helpers. Instants are edited as the wall clock of the celebration (the API returns
 * `localTimes` and accepts YYYY-MM-DDTHH:mm in the celebration zone), and the API stores them as UTC.
 */

export interface WallClock { readonly date: string; readonly time: string }

// Calendar date. Matches "2026-12-19"; rejects "19/12/2026".
// https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24&flags=gm&testString=2026-12-19%0A19%2F12%2F2026
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// 24-hour time. Matches "19:00"; rejects "7pm".
// https://regex101.com/?flavor=javascript&regex=%5E(%5B01%5D%5Cd%7C2%5B0-3%5D)%3A%5B0-5%5D%5Cd%24&flags=gm&testString=19%3A00%0A7pm
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMPTY: WallClock = { date: "", time: "" };

export function wallClockAt(celebration: Pick<Celebration, "localTimes">, path: string): WallClock {
  const local = celebration.localTimes?.[path];
  return local ? { date: local.date, time: local.time } : EMPTY;
}

/** YYYY-MM-DD that exists in the calendar (rejects 2027-13-45 and 2027-02-30). */
export function isCalendarDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

export type WallClockResult = { readonly ok: true; readonly value: string | null } | { readonly ok: false };

/** Both empty → no value; both valid → YYYY-MM-DDTHH:mm; anything else is invalid. */
export function toWallClock({ date, time }: WallClock): WallClockResult {
  if (!date.trim() && !time.trim()) return { ok: true, value: null };
  return isCalendarDate(date.trim()) && TIME.test(time.trim()) ? { ok: true, value: `${date.trim()}T${time.trim()}` } : { ok: false };
}

/** JSON with object keys in alphabetical order: the API stores content with sorted keys, so key order is never a change. */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value ?? null, (_key, item: unknown) => (typeof item === "object" && item !== null && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([first], [second]) => first.localeCompare(second))) : item));
}

/** Top-level keys whose value changed; removed keys map to null (the API deletes them). */
export function contentPatch(original: Readonly<Record<string, unknown>>, draft: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const keys = new Set([...Object.keys(original), ...Object.keys(draft)]);
  return Object.fromEntries([...keys]
    .filter((key) => canonicalJson(original[key]) !== canonicalJson(draft[key]))
    .map((key) => [key, draft[key] === undefined || draft[key] === "" ? null : draft[key]]));
}

type Unknown = Readonly<Record<string, unknown>>;
const isRecord = (value: unknown): value is Unknown => typeof value === "object" && value !== null && !Array.isArray(value);
export const asText = (value: unknown): string => (typeof value === "string" ? value : "");
export const asRecords = (value: unknown): Unknown[] => (Array.isArray(value) ? value.filter(isRecord) : []);
export const asRecord = (value: unknown): Unknown => (isRecord(value) ? value : {});

export interface ScheduleDraft { readonly id: string; readonly title: string; readonly description: string; readonly date: string; readonly time: string; /** `key` of a venue of the list; empty when the item has no place. Kept as the API stores it so editing the programme never drops it. */ readonly venueKey: string }

type SavedSchedule = Pick<Celebration, "content" | "localTimes">;

function savedSchedule(celebration: SavedSchedule): (ScheduleDraft & { readonly startsAt: string })[] {
  const schedule = celebration.content["schedule"];
  if (!Array.isArray(schedule)) return [];
  return schedule.flatMap((item: unknown, index) => isRecord(item) ? [{
    id: asText(item["id"]) || `item-${index}`,
    title: asText(item["title"]),
    description: asText(item["description"]),
    venueKey: asText(item["venueKey"]),
    startsAt: asText(item["startsAt"]),
    ...wallClockAt(celebration, `schedule.${index}.startsAt`)
  }] : []);
}

/** Last day of a multi-day event as the celebration's calendar day ("" for a one-day event). */
export function eventEndDay(celebration: Pick<Celebration, "localTimes">): string {
  return celebration.localTimes?.["eventEndsAt"]?.date ?? "";
}

export function eventEndClock(celebration: Pick<Celebration, "content" | "localTimes" | "timeZone">): WallClock {
  const local = wallClockAt(celebration, "eventEndsAt");
  if (local.date) return local;
  const instant = eventInstant(celebration.content["eventEndsAt"], celebration.timeZone);
  return instant === null ? EMPTY : eventWallClock(celebration.timeZone, instant);
}

/**
 * The programme as typed. In a one-day event an activity on the event's own day carries no date ("" = the event day), so moving the event
 * moves its activities with it.
 */
export function scheduleDraft(celebration: SavedSchedule & Pick<Celebration, "localTimes">): ScheduleDraft[] {
  const eventDay = wallClockAt(celebration, "eventDate").date;
  const oneDay = !eventEndDay(celebration);
  return savedSchedule(celebration).map(({ startsAt: _startsAt, ...item }) => (oneDay && item.date === eventDay ? { ...item, date: "" } : item));
}

export interface EventDays { readonly start: string; readonly end?: string }
type ScheduleResult = { readonly ok: true; readonly value: Unknown[] } | { readonly ok: false; readonly id: string; readonly reason: "format" | "past" | "range" };

/**
 * `days` are the event's first and last calendar days. An activity with no date of its own takes the first day, so a one-day event never asks
 * for dates. A new or changed start must fall inside those days and after now, both read in the celebration's zone.
 */
export function scheduleContent(items: readonly ScheduleDraft[], celebration: SavedSchedule & Pick<Celebration, "timeZone">, now = Date.now(), days?: EventDays): ScheduleResult {
  const originals = new Map(savedSchedule(celebration).map((item) => [item.id, item]));
  const value: Unknown[] = [];
  for (const item of items) {
    const title = item.title.trim();
    if (!title) continue;
    const original = originals.get(item.id);
    // The visible time has minute precision. Preserve the stored instant for unchanged fields.
    const day = item.date || days?.start || "";
    // An activity saved with no local time to show (an old one) keeps its stored instant while the host leaves it alone.
    const untouched = original !== undefined && !original.date && !original.time && !item.date && !item.time;
    let startsAt = untouched || (original?.date === day && original.time === item.time) ? original?.startsAt ?? "" : "";
    if (!startsAt) {
      const clock = toWallClock({ date: day, time: item.time });
      if (!clock.ok || !clock.value) return { ok: false, id: item.id, reason: "format" };
      if (days && (day < days.start || day > (days.end || days.start))) return { ok: false, id: item.id, reason: "range" };
      if (eventDateInstant(clock.value, celebration.timeZone) <= now) return { ok: false, id: item.id, reason: "past" };
      startsAt = clock.value;
    }
    const description = item.description.trim();
    value.push({ id: item.id, title, ...(description ? { description } : {}), ...(item.venueKey ? { venueKey: item.venueKey } : {}), startsAt });
  }
  return { ok: true, value };
}

let counter = 0;
/** Locally unique id for new list items (schedule entries are matched to their translations by it). */
export function newItemId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

const SLUG_SEPARATOR = "-";
// Runs of characters that are not lowercase letters or digits. "Ana & Luis 2026" → "ana-luis-2026".
// https://regex101.com/?flavor=javascript&regex=%5B%5Ea-z0-9%5D%2B&flags=g&testString=ana%20%26%20luis%202026
const NOT_SLUG = /[^a-z0-9]+/g;
const MAX_SLUG = 60;
// Combining accents left by NFKD. "Quinceañera" (decomposed) → "Quinceanera".
// https://regex101.com/?flavor=javascript&regex=%5Cp%7BDiacritic%7D&flags=gu&testString=Quincen%CC%83era
const DIACRITICS = /\p{Diacritic}/gu;
// Hyphens at either end. "-ana-luis-" → "ana-luis"; "ana-luis" is unchanged.
// https://regex101.com/?flavor=javascript&regex=%5E-%2B%7C-%2B%24&flags=g&testString=-ana-luis-
const EDGE_HYPHENS = /^-+|-+$/g;

/** Proposes a slug from the celebration name: "Ana & Luis" → "ana-luis". */
export function slugify(title: string): string {
  return title.normalize("NFKD").replace(DIACRITICS, "").toLowerCase().replace(NOT_SLUG, SLUG_SEPARATOR).replace(EDGE_HYPHENS, "").slice(0, MAX_SLUG);
}

/** Keys of the venues of a draft (`content.venues[].key`): the only places, besides the main one, that may hold a point. */
export function venueKeys(draft: Readonly<Record<string, unknown>>): string[] {
  return asRecords(draft["venues"]).map((venue) => asText(venue["key"])).filter(Boolean);
}

function withDraftReferences(locations: Readonly<Record<string, CelebrationLocation>>, raw: Unknown): Record<string, CelebrationLocation> {
  return Object.fromEntries(Object.entries(locations).map(([key, point]) => {
    const reference = asRecord(raw[key])["reference"];
    return [key, typeof reference === "string" ? { ...point, reference } : point];
  }));
}

export function draftLocations(value: unknown): Readonly<Record<string, CelebrationLocation>> {
  return withDraftReferences(readLocations(value), asRecord(value));
}

/**
 * The draft with one place's point set or removed (`content.locations[key]`, a top-level key so apps that do not know it keep it
 * when they save something else). The main venue also mirrors its point as an OpenStreetMap link in `venueMapUrl`, so apps that
 * only know the old field keep a pin until they update; removing the point removes the mirror. Never writes a Google link.
 */
export function withPlaceLocation(draft: Readonly<Record<string, unknown>>, key: string, location: CelebrationLocation | null): Record<string, unknown> {
  const locations = withLocation(draft[LOCATIONS_KEY], key, location, venueKeys(draft));
  const next: Record<string, unknown> = { ...draft };
  if (locations) next[LOCATIONS_KEY] = withDraftReferences(locations, { ...asRecord(draft[LOCATIONS_KEY]), [key]: location });
  else delete next[LOCATIONS_KEY];
  if (key === MAIN_LOCATION) { if (location) next["venueMapUrl"] = legacyLink(location); else delete next["venueMapUrl"]; }
  return next;
}

/** Locations ready to save, with normalized references and points of deleted venues removed. */
export function prunedLocations(draft: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const raw = draft[LOCATIONS_KEY];
  if (!isRecord(raw)) return { ...draft };
  const allowed = new Set([MAIN_LOCATION, ...venueKeys(draft)]);
  const kept = Object.fromEntries(Object.entries(raw).filter(([key]) => allowed.has(key)).map(([key, point]) => {
    if (!isRecord(point) || typeof point["reference"] !== "string") return [key, point];
    const { reference, ...rest } = point;
    const trimmed = asText(reference).trim();
    return [key, trimmed ? { ...rest, reference: trimmed } : rest];
  }));
  const next: Record<string, unknown> = { ...draft };
  if (Object.keys(kept).length) next[LOCATIONS_KEY] = kept; else delete next[LOCATIONS_KEY];
  return next;
}
