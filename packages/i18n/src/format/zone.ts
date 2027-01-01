/**
 * V25 · the zone as people read it, in the language asked for: «hora de Bolivia», «Bolivia Time», «Horário da Bolívia».
 * The single source for every surface (guest RSVP in the app and on the public site, provider portal). Never returns the
 * IANA id on a runtime that can name the zone.
 *
 * `longGeneric` names the zone without picking a season («hora de Europa central», not «hora estándar …»), because a
 * label next to a deadline or an agenda applies all year. Hermes and older engines may reject `longGeneric` with a
 * RangeError; then `long` is used, and the id only when the runtime cannot name the zone at all (unknown id).
 */
const STYLES = ["longGeneric", "long"] as const;

export function timeZoneName(timeZone: string, locale: string): string {
  for (const style of STYLES) {
    try {
      const options = { timeZone, timeZoneName: style } as Intl.DateTimeFormatOptions;
      const name = new Intl.DateTimeFormat(locale, options).formatToParts(new Date()).find((part) => part.type === "timeZoneName")?.value;
      if (name) return name;
    } catch {
      // This style is not supported here (or the zone is unknown): try the next one.
    }
  }
  return timeZone;
}
