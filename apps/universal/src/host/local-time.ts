/**
 * How the host reads the celebration's time zone and its local times (V50, V55): a city and words, never an IANA name or an ISO string.
 * Same convention as the date and time fields (`packages/ui/src/date-format.ts`): Spanish and Portuguese read «19:30», English «7:30 PM».
 * A wall-clock value has no zone of its own, so it is formatted in UTC and never moves with the phone's zone.
 */

/** "America/La_Paz" → "La Paz": the city is what a host recognises. */
export function zoneLabel(zone: string): string {
  return (zone.split("/").pop() ?? zone).replaceAll("_", " ");
}

const twelveHour = (locale: string): boolean => /^en\b/i.test(locale);

/** An hour and minute of the day as the host reads it: «22:00» (es-BO), «10:00 PM» (en-US). */
export function clockLabel(hour: number, minute: number, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { hour: twelveHour(locale) ? "numeric" : "2-digit", minute: "2-digit", hour12: twelveHour(locale), timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
  } catch { return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`; }
}

const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;

/** «2026-12-10T18:00» → «10 de diciembre de 2026, 18:00». A value it cannot read stays as it came, without the «T». */
export function wallClockLabel(value: string, locale: string): string {
  const match = WALL_CLOCK.exec(value);
  if (!match) return value.replace("T", " ");
  const [, year, month, day, hour, minute] = match.map(Number) as [number, number, number, number, number, number];
  try {
    const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
    return `${date}, ${clockLabel(hour, minute, locale)}`;
  } catch { return value.replace("T", " "); }
}
