import { RSVP_LIMITS, guestEmailProblem } from "@rsvp/forms";
import { parseCsvRecords } from "./csv-emails";
import { completeGuestPhone } from "./guest-phone";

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
/**
 * «- », «• », «1. », «2) », «3- »: list marks, never part of the name. A number needs its dot, parenthesis or dash, and a dash only counts
 * before a name or a whole mobile number, so the first digits of a phone («2- 212 3456») are never taken for one.
 */
const LIST_MARK = /^\s*(?:[-*•·–—]\s*|\d{1,4}\s?[.)]\s+|\d{1,4}\s?[-–—.)]\s*(?=\p{L})|\d{1,4}\s?[-–—]\s+(?=\+|[67]\d{7}(?!\d)))/u;
const EMAIL = /[^\s,;:<>()"|]+@[^\s,;:<>()"|]+/gu;
/** Digits with what people type between them. Commas, semicolons and tabs split one number from the next; a parenthesis only counts when it wraps a code («(591) 712…»). */
const NUMBER = /(?:\+ ?)?(?:\(\+?\d{1,4}\)|\d)(?:(?:[\d .\-/]|\(\d{1,4}\))*\d)?/gu;
/** A single digit, a space and a whole Bolivian mobile number. */
const COUNT_BEFORE = /^\d\s+(?=[67]\d{3}[ -]?\d{4}$)/u;
/** Shorter runs («mesa 4», «Ana 2») belong to the name. */
const MIN_PHONE_DIGITS = 6;
const EDGES = /^[\s,;:|/<>"'\-–—]+|[\s,;:|/<>"'\-–—]+$/gu;
/** Where a number or an e-mail was, so the word that announced it («cel. 712…») goes with it and the name around it closes up. */
const TAKEN = "\uE000";
const ANNOUNCED = /(?:(?<![A-Za-zÀ-ÿ\d])(?:tel[eé]fono|tel|celular|cell|cel|m[oó]vil|mobile|phone|whatsapp|wsp|wpp|correo|e-?mail)[.:]*\s*)?\uE000/giu;

const digitsOf = (text: string): number => text.replace(/\D/g, "").length;

function cleanName(text: string): string {
  const name = text.replace(ANNOUNCED, " ").replace(/\(\s*\)|<\s*>|"\s*"/gu, " ").replace(/\s+/gu, " ").replace(/ (?=,)/gu, "").replace(/,{2,}/gu, ",").replace(EDGES, "");
  // «(tía)» keeps its pair; a parenthesis whose partner went away with the number does not stay alone.
  return name.split("(").length === name.split(")").length ? name : name.replace(/[()]/gu, "").trim();
}

/** Reads one line. The first problem found is the one to tell; the values read so far are kept. */
export function readGuestLine(raw: string, line: number): PastedGuest {
  let rest = raw.replace(INVISIBLE, "").replace(/\u00A0|\u202F/gu, " ").replace(/(\d)[\u2010-\u2015](?=\d)/gu, "$1-").replace(LIST_MARK, "");
  const emails = rest.match(EMAIL) ?? [];
  rest = rest.replace(EMAIL, TAKEN);
  const numbers: string[] = [];
  rest = rest.replace(NUMBER, (match: string, offset: number, whole: string) => {
    if (digitsOf(match) < MIN_PHONE_DIGITS) return match;
    // «71111111 / 72222222» is two numbers, not one with too many digits.
    const both = match.split("/").filter((part) => digitsOf(part) >= MIN_PHONE_DIGITS);
    if (both.length > 1) { numbers.push(...both); return TAKEN; }
    // «Familia Pérez x4 73334444», «mesa 4 73334444»: the count belongs to the name, and only when what follows is a whole mobile number.
    const count = completeGuestPhone(match) === null && /\p{L}\s*$/u.test(whole.slice(0, offset)) ? COUNT_BEFORE.exec(match)?.[0] : undefined;
    numbers.push(count ? match.slice(count.length) : match);
    return `${count ?? ""}${TAKEN}`;
  });
  const name = cleanName(rest);
  const phone = numbers[0] ? completeGuestPhone(numbers[0]) ?? "" : "";
  const email = emails[0] ?? "";
  const problem: PasteProblem | null =
    numbers.length > 1 ? "manyPhones"
      : numbers[0] && !phone ? "phone"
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

/** A person of the guest list, as far as telling who is who needs. */
export interface SavedContact { readonly name: string; readonly phone: string | null; readonly email: string | null }

export type Repeated = { readonly kind: "list"; readonly line: number } | { readonly kind: "saved"; readonly name: string };

/** People whose phone or e-mail is already in the guest list or in an earlier line. Almost always a slip, so they are left out unless the host says otherwise. */
export function repeatedGuests(guests: readonly PastedGuest[], saved: readonly SavedContact[]): ReadonlyMap<number, Repeated> {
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

const identity = (person: { readonly name: string; readonly phone: string | null; readonly email: string | null }): string => JSON.stringify([person.name.trim(), person.phone || "", (person.email ?? "").toLowerCase()]);

/**
 * PF-4 · after an answer that never came: the lines of `guests` that entered the list between two readings of it. It compares how many times
 * each person (name and contact) is there now and was there before, so someone who already had a namesake in the list is not taken for saved.
 */
export function savedSince(guests: readonly PastedGuest[], before: readonly SavedContact[], now: readonly SavedContact[]): ReadonlySet<number> {
  const arrived = new Map<string, number>();
  for (const person of now) arrived.set(identity(person), (arrived.get(identity(person)) ?? 0) + 1);
  for (const person of before) arrived.set(identity(person), (arrived.get(identity(person)) ?? 0) - 1);
  const lines = new Set<number>();
  for (const guest of guests) {
    const left = arrived.get(identity(guest)) ?? 0;
    if (left > 0) { lines.add(guest.line); arrived.set(identity(guest), left - 1); }
  }
  return lines;
}

const cell = (value: string): string => (/[",\n\r]/u.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** The import's own format. Language and companions stay empty: the server fills in the celebration's. Row `n` of `guests` is line `n + 2`. */
export function guestListCsv(guests: readonly Pick<PastedGuest, "name" | "phone" | "email">[]): string {
  return ["name,email,phone,locale,allowedCompanions", ...guests.map((guest) => [cell(guest.name), cell(guest.email), guest.phone, "", ""].join(","))].join("\n");
}
