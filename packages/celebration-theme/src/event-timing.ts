const DAY_MS = 86_400_000;
const SECOND_MS = 1_000;
const MINUTE_MS = 60_000;

function zoneClock(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  });
}

function clockParts(clock: Intl.DateTimeFormat, instant: number): Record<string, string> {
  return Object.fromEntries(clock.formatToParts(instant).map(({ type, value }) => [type, value]));
}

export function eventWallClock(timeZone: string, instant: number): { readonly date: string; readonly time: string } {
  const { year, month, day, hour, minute } = clockParts(zoneClock(timeZone), instant);
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}

export function eventCalendarDay(timeZone: string, now = Date.now()): string {
  return eventWallClock(timeZone, now).date;
}

/** Resolve a validated wall-clock value without interpreting it in the device's zone. */
export function eventDateInstant(localDateTime: string, timeZone: string): number {
  const clock = zoneClock(timeZone);
  const wallAsUtc = Date.parse(`${localDateTime}Z`);
  const offset = (instant: number): number => {
    const { year, month, day, hour, minute, second } = clockParts(clock, instant);
    const zonedAsUtc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
    const wholeSecond = Math.floor(instant / SECOND_MS) * SECOND_MS;
    return Math.round((zonedAsUtc - wholeSecond) / MINUTE_MS) * MINUTE_MS;
  };
  const before = offset(wallAsUtc - DAY_MS);
  const candidates = [before, offset(wallAsUtc), offset(wallAsUtc + DAY_MS)]
    .map((zoneOffset) => wallAsUtc - zoneOffset)
    .filter((instant) => instant + offset(instant) === wallAsUtc);
  // Celebration API resolves overlaps to the first occurrence and advances nonexistent hours by the gap.
  return candidates.length ? Math.min(...candidates) : wallAsUtc - before;
}

// Date-time from Celebration, with an explicit offset or in the celebration's wall clock.
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})?$/;

export type EventPhase = "UNSCHEDULED" | "UPCOMING" | "IN_PROGRESS" | "FINISHED";

export interface EventTiming {
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly phase: EventPhase;
}

export interface EventInstants {
  readonly startsAt: number | null;
  readonly endsAt: number | null;
}

export function eventInstant(value: unknown, timeZone: string): number | null {
  if (typeof value !== "string") return null;
  const dateTime = DATE_TIME.exec(value);
  if (!dateTime) return null;
  const wall = value.slice(0, value[16] === ":" ? 19 : 16);
  const calendar = new Date(wall + "Z");
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0, wall.length) !== wall) return null;
  try {
    const instant = dateTime[1] ? Date.parse(value) : eventDateInstant(value, timeZone);
    return Number.isFinite(instant) ? instant : null;
  } catch {
    return null;
  }
}

/** The API's instants remain valid when a response is cached. Older responses carry them in content. */
export function eventInstantsOf({ eventTiming, content, timeZone }: {
  readonly eventTiming?: EventTiming;
  readonly content: Readonly<Record<string, unknown>>;
  readonly timeZone: string;
}): EventInstants {
  if (eventTiming) return { startsAt: eventInstant(eventTiming.startsAt, timeZone), endsAt: eventInstant(eventTiming.endsAt, timeZone) };
  const startsAt = eventInstant(content["eventDate"], timeZone);
  if (startsAt === null) return { startsAt: null, endsAt: null };
  const end = eventInstant(content["eventEndsAt"], timeZone);
  return { startsAt, endsAt: end !== null && end >= startsAt ? end : startsAt };
}

export function eventPhaseAt({ startsAt, endsAt }: EventInstants, now: number): EventPhase {
  if (startsAt === null || endsAt === null) return "UNSCHEDULED";
  if (now >= endsAt) return "FINISHED";
  return now >= startsAt ? "IN_PROGRESS" : "UPCOMING";
}
