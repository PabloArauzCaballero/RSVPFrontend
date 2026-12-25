import { DEFAULT_PHONE_COUNTRY, RSVP_LIMITS, guestEmailProblem, isValidPhone, toE164 } from "@rsvp/forms";
import { parseCsvRecords } from "./csv-emails";

/**
 * AN-5 · «Pega tu lista»: one person per line, name and phone (or e-mail) in any order, as people keep it in a note, a chat or a
 * spreadsheet. A number without a country code is Bolivian (+591), the same rule as the phone field. Nothing is guessed in silence:
 * what a line does not say clearly comes back as a problem the host fixes in the review, and nothing is saved before that review.
 */

export type PasteProblem = "name" | "nameTooLong" | "contact" | "phone" | "manyPhones" | "email" | "manyEmails";

export interface PastedGuest {
  /** Line in the pasted text (1 = first), also the row's identity while it is reviewed. */
  readonly line: number;
  /** The line as pasted (or as corrected in the review). */
  readonly raw: string;
  readonly name: string;
  /** E.164 or "". */
  readonly phone: string;
  readonly email: string;
  readonly problem: PasteProblem | null;
}

/** Invisible marks that come along when a contact is copied from WhatsApp or a web page (direction marks, zero-width spaces, BOM). */
const INVISIBLE = /[\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu;
/** «- », «• », «1. », «2) »: list marks, never part of the name. A number needs its dot or parenthesis, so a phone is never taken for one. */
const LIST_MARK = /^\s*(?:[-*•·–—]\s*|\d{1,4}[.)]\s+)/u;
const EMAIL = /[^\s,;:<>()"|]+@[^\s,;:<>()"|]+/gu;
/** Digits with what people type between them. Commas, semicolons and tabs split one number from the next; a parenthesis only counts when it wraps a code («(591) 712…»). */
const NUMBER = /(?:\+ ?)?(?:\(\+?\d{1,4}\)|\d)(?:(?:[\d .\-/]|\(\d{1,4}\))*\d)?/gu;
/** Shorter runs («mesa 4», «Ana 2») belong to the name. */
const MIN_PHONE_DIGITS = 6;
const EDGES = /^[\s,;:|/<>"'\-–—]+|[\s,;:|/<>"'\-–—]+$/gu;
/** Where a number or an e-mail was, so the word that announced it («cel. 712…») goes with it and the name around it closes up. */
const TAKEN = "\uE000";
const ANNOUNCED = /(?:(?<![A-Za-zÀ-ÿ\d])(?:tel[eé]fono|tel|celular|cell|cel|m[oó]vil|mobile|phone|whatsapp|wsp|wpp|correo|e-?mail)[.:]*\s*)?\uE000/giu;
/** A Bolivian number typed without its country code: mobiles start with 6 or 7, landlines with 2, 3 or 4. Anything else (a date, an ID) is asked, not saved. */
const BOLIVIAN = /^\+591[23467]\d{7}$/;

const digitsOf = (text: string): number => text.replace(/\D/g, "").length;

function cleanName(text: string): string {
  const name = text.replace(ANNOUNCED, " ").replace(/\(\s*\)|<\s*>|"\s*"/gu, " ").replace(/\s+/gu, " ").replace(/ (?=,)/gu, "").replace(/,{2,}/gu, ",").replace(EDGES, "");
  // «(tía)» keeps its pair; a parenthesis whose partner went away with the number does not stay alone.
  return name.split("(").length === name.split(")").length ? name : name.replace(/[()]/gu, "").trim();
}

function phoneProblem(typed: string, phone: string): boolean {
  if (!isValidPhone(phone)) return true;
  return !/^\s*(?:\+|00)/u.test(typed) && !BOLIVIAN.test(phone);
}

/** Reads one line. The first problem found is the one to tell; the values read so far are kept. */
export function readGuestLine(raw: string, line: number): PastedGuest {
  let rest = raw.replace(INVISIBLE, "").replace(/\u00A0|\u202F/gu, " ").replace(/(\d)[\u2010-\u2015](?=\d)/gu, "$1-").replace(LIST_MARK, "");
  const emails = rest.match(EMAIL) ?? [];
  rest = rest.replace(EMAIL, TAKEN);
  const numbers: string[] = [];
  rest = rest.replace(NUMBER, (match) => { if (digitsOf(match) < MIN_PHONE_DIGITS) return match; numbers.push(match); return TAKEN; });
  const name = cleanName(rest);
  const phone = numbers[0] ? toE164({ country: DEFAULT_PHONE_COUNTRY, local: numbers[0] }) : "";
  const email = emails[0] ?? "";
  const problem: PasteProblem | null =
    numbers.length > 1 ? "manyPhones"
      : numbers[0] && phoneProblem(numbers[0], phone) ? "phone"
        : emails.length > 1 ? "manyEmails"
          : guestEmailProblem(email) ? "email"
            : !name ? "name"
              : name.length > RSVP_LIMITS.name ? "nameTooLong"
                : !phone && !email ? "contact" : null;
  return { line, raw: raw.trim(), name, phone, email, problem };
}

/** Every person of the pasted text; blank lines are skipped and keep the numbering of the rest. */
export function readGuestList(text: string): PastedGuest[] {
  return text.split(/\r\n|\r|\n/u).flatMap((raw, index) => (raw.replace(INVISIBLE, "").trim() ? [readGuestLine(raw, index + 1)] : []));
}

/** The text is the CSV of the other way in (its technical first row), so it is not read line by line as names. */
export function looksLikeCsv(text: string): boolean {
  const header = parseCsvRecords(text.slice(0, 500))[0]?.cells.map((cell) => cell.trim().toLowerCase()) ?? [];
  return header.includes("name") && (header.includes("phone") || header.includes("email"));
}

export type Repeated = { readonly kind: "list"; readonly line: number } | { readonly kind: "saved"; readonly name: string };

/** People whose phone or e-mail is already in the guest list or in an earlier line. Almost always a slip, so they are left out unless the host says otherwise. */
export function repeatedGuests(guests: readonly PastedGuest[], saved: readonly { readonly name: string; readonly phone: string | null; readonly email: string | null }[]): ReadonlyMap<number, Repeated> {
  const seen = new Map<string, Repeated>();
  for (const guest of saved) for (const key of [guest.phone, guest.email?.toLowerCase()]) if (key) seen.set(key, { kind: "saved", name: guest.name });
  const repeated = new Map<number, Repeated>();
  for (const guest of guests) {
    if (guest.problem) continue;
    const keys = [guest.phone, guest.email.toLowerCase()].filter(Boolean);
    const earlier = keys.map((key) => seen.get(key)).find(Boolean);
    if (earlier) { repeated.set(guest.line, earlier); continue; }
    for (const key of keys) seen.set(key, { kind: "list", line: guest.line });
  }
  return repeated;
}

const cell = (value: string): string => (/[",\n\r]/u.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** The import's own format. Language and companions stay empty: the server fills in the celebration's. Row `n` of `guests` is line `n + 2`. */
export function guestListCsv(guests: readonly Pick<PastedGuest, "name" | "phone" | "email">[]): string {
  return ["name,email,phone,locale,allowedCompanions", ...guests.map((guest) => [cell(guest.name), cell(guest.email), guest.phone, "", ""].join(","))].join("\n");
}
