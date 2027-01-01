/**
 * How a chosen day and a chosen time read in a field: «18 de diciembre de 2026» and «19:30» in es-BO, «December 18, 2026» and
 * «7:30 PM» in en-US. The values stay the contract's (`YYYY-MM-DD`, 24-hour `HH:MM`): a calendar day and a wall-clock time have
 * no zone of their own, so both are formatted in UTC and never move with the device's zone. The celebration's zone only decides
 * which day is «today» (`todayIn`). A runtime without `Intl` shows the raw value instead of failing.
 */
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function formatDay(value: string | undefined, locale: string): string {
  const match = DAY.exec(value ?? '');
  if (!match) return '';
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)));
  } catch { return value ?? ''; }
}

/** English reads «7:30 PM»; Spanish (also in Bolivia, whose CLDR data says 12-hour) and Portuguese read «19:30». */
const twelveHour = (locale: string): boolean => /^en\b/i.test(locale);

export function formatClock(value: string | undefined, locale: string): string {
  const match = CLOCK.exec(value ?? '');
  if (!match) return '';
  try {
    return new Intl.DateTimeFormat(locale, { hour: twelveHour(locale) ? 'numeric' : '2-digit', minute: '2-digit', hour12: twelveHour(locale), timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, Number(match[1]), Number(match[2]))));
  } catch { return value ?? ''; }
}

const WALL_CLOCK = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/;

/**
 * A wall-clock moment of the celebration (`YYYY-MM-DDTHH:MM`, no zone of its own) as people say it: «10 de diciembre de 2026, 18:00»
 * in es-BO, «December 10, 2026, 6:00 PM» in en-US. The same day and clock as the fields, so a date never reads two ways. A value it
 * cannot read stays as it came, without the «T».
 */
export function formatWallClock(value: string, locale: string): string {
  const match = WALL_CLOCK.exec(value);
  const day = formatDay(match?.[1], locale);
  const clock = formatClock(match?.[2], locale);
  return day && clock ? `${day}, ${clock}` : value.replace('T', ' ');
}

/** Today's calendar day (`YYYY-MM-DD`) in an IANA zone; the device's day when the zone is unknown. */
export function todayIn(timeZone: string | undefined, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const field = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
    return `${field('year')}-${field('month')}-${field('day')}`;
  } catch {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }
}
