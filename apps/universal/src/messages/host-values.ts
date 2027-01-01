import type { MessageLocale, MessageValues } from "@rsvp/forms/whatsapp";
import { joinList } from "@rsvp/i18n";

/**
 * The values of a HOST_* message (invite, remind, thank a guest) for the picker's local preview, built from the celebration the screen
 * already has. They mirror guest-rsvp's `hostMessageValues` (`apps/guest-rsvp-service/src/domain/policy/whatsapp-invitation.ts`), so the
 * text the host reads before the server confirms it is the same text, not «Te invito a. Confirma tu asistencia aquí:» (build 38 passed
 * only `{nombre}`). Every variable that has a value is filled; one without a value is left out and the shared core drops the words that
 * only introduced it («el {fecha}», «en {lugar}», «({hora})»).
 *
 * `{enlace}` is the guest's personal link with its credential shown as `•••`, exactly as the server's preview shows it: the credential
 * does not exist until WhatsApp opens. PF-1: nothing here carries a phone, an e-mail or a token, and nothing is logged.
 */
export const MASKED_CREDENTIAL = "•••";

export interface CelebrationForMessage {
  readonly slug: string;
  readonly timeZone: string;
  readonly content: Readonly<Record<string, unknown>>;
  readonly settings?: { readonly rsvpDeadline: string | null } | undefined;
}

const WALL_CLOCK = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/u;

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined);

/** `content.eventDate` in the celebration's zone: a wall clock (no offset) already is local time; an instant is converted to the zone. */
export function eventDateParts(eventDate: string | undefined, timeZone: string | undefined, locale: MessageLocale): { readonly fecha?: string; readonly hora?: string } {
  if (!eventDate) return {};
  const wall = WALL_CLOCK.exec(eventDate);
  const at = wall ? Date.parse(`${eventDate}Z`) : Date.parse(eventDate);
  const zone = wall ? "UTC" : timeZone;
  if (!Number.isFinite(at) || !zone) return {};
  try {
    const fecha = new Intl.DateTimeFormat(locale, { timeZone: zone, day: "numeric", month: "long", year: "numeric" }).format(at);
    const hora = new Intl.DateTimeFormat(locale, { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: locale === "en-US" ? "h12" : "h23" }).format(at);
    return { fecha, hora };
  } catch { return {}; }
}

/** The RSVP deadline (an instant) as a day in the celebration's zone. */
function deadlineText(deadline: string | null | undefined, timeZone: string, locale: MessageLocale): string | undefined {
  if (!deadline) return undefined;
  const at = Date.parse(deadline);
  if (!Number.isFinite(at)) return undefined;
  try { return new Intl.DateTimeFormat(locale, { timeZone, day: "numeric", month: "long", year: "numeric" }).format(at); } catch { return undefined; }
}

/** The hosts as written in `content.hosts` (role → name, in order), joined in the guest's language. Hermes-safe (`joinList`). */
function hostNames(hosts: unknown, locale: MessageLocale): string | undefined {
  if (!hosts || typeof hosts !== "object" || Array.isArray(hosts)) return undefined;
  const names = Object.values(hosts as Record<string, unknown>).flatMap((name) => { const value = text(name); return value ? [value] : []; }).slice(0, 10);
  return names.length ? joinList(names, locale) : undefined;
}

/** The personal link as the preview shows it, or the bare marker when the public origin is unknown (never an empty `{enlace}`). */
export function maskedPersonalLink(origin: string | null, slug: string): string {
  return origin && slug ? `${origin}/c/${encodeURIComponent(slug)}/rsvp/${MASKED_CREDENTIAL}` : MASKED_CREDENTIAL;
}

export function hostMessageValues(celebration: CelebrationForMessage | undefined, locale: MessageLocale, guestName: string | undefined, origin: string | null): MessageValues {
  const enlace = maskedPersonalLink(origin, celebration?.slug ?? "");
  if (!celebration) return { ...(text(guestName) ? { nombre: text(guestName) } : {}), enlace };
  const content = celebration.content;
  const { fecha, hora } = eventDateParts(text(content["eventDate"]), celebration.timeZone, locale);
  const values: Record<string, string | undefined> = {
    nombre: text(guestName), anfitrion: hostNames(content["hosts"], locale), celebracion: text(content["title"]), lugar: text(content["venueName"]),
    fecha, hora, fechaLimite: deadlineText(celebration.settings?.rsvpDeadline, celebration.timeZone, locale), enlace
  };
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as MessageValues;
}
