import type { GuestListItem, GuestReadList, RsvpStatus } from "./types.js";

/**
 * AN-2 · the whole guest list on the phone, in alphabetical order and searchable by any part of a name. The service lists by identifier and
 * matches whole words («Mar» did not find Marta), and without internet it answers nothing at all; the list of a celebration is a few hundred
 * people, so the app reads it whole and does both by itself, the same with and without connection.
 */

/** The largest page of `GET …/guest-list` (guest-rsvp contract). */
export const GUEST_LIST_PAGE = 100;
/** Pages asked at once after the first one says how many there are. */
const TOGETHER = 4;

type ReadPage = (query: { readonly limit: number; readonly offset: number }) => Promise<GuestReadList>;

async function readPages(read: ReadPage): Promise<{ readonly list: GuestReadList; readonly moved: boolean }> {
  const first = await read({ limit: GUEST_LIST_PAGE, offset: 0 });
  const offsets = Array.from({ length: Math.max(0, Math.ceil(first.total / GUEST_LIST_PAGE) - 1) }, (_unused, index) => (index + 1) * GUEST_LIST_PAGE);
  const pages: GuestReadList[] = [first];
  for (let at = 0; at < offsets.length; at += TOGETHER) pages.push(...await Promise.all(offsets.slice(at, at + TOGETHER).map((offset) => read({ limit: GUEST_LIST_PAGE, offset }))));
  // Each person once, even if somebody was added between two pages.
  const items = [...new Map(pages.flatMap((page) => page.items).map((guest) => [guest.guestId, guest])).values()];
  const last = pages.at(-1) ?? first;
  return { list: { ...last, items, total: items.length, limit: GUEST_LIST_PAGE, offset: 0 }, moved: pages.some((page) => page.total !== first.total) || items.length !== first.total };
}

/**
 * Every page of the list as one answer. If the list changed while it was being read (somebody was erased or added between two pages) a person
 * may have slipped from one page to the other, so it is read once more.
 */
export async function readWholeGuestList(read: ReadPage): Promise<GuestReadList> {
  const { list, moved } = await readPages(read);
  return moved ? (await readPages(read)).list : list;
}

/** Lower case and without accents, as people type in a hurry: «Núñez» and «nunez» are the same. */
export const foldText = (text: string): string => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** «ñ» goes after «n», as in a Spanish list, and «Mesa 2» before «Mesa 10». */
const orderKey = (name: string): string => foldText(name.trim().replace(/ñ/gi, "n\u007f")).replace(/\d+/g, (digits) => digits.padStart(8, "0"));
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const digitsOf = (text: string): string => text.replace(/\D/g, "");

export interface ArrangedGuest { readonly guest: GuestListItem; /** What the search looks in: the name and, when the answer has it, the e-mail. */ readonly text: string; /** Only the digits of the phone, when the answer has it (the copy without internet never does). */ readonly digits: string }

/** The list in alphabetical order, ready to search. Done once per answer, not once per letter. */
export function arrangeGuests(items: readonly GuestListItem[]): readonly ArrangedGuest[] {
  return items.map((guest) => ({ guest, key: orderKey(guest.name), text: foldText(`${guest.name} ${guest.email ?? ""}`), digits: digitsOf(guest.phone ?? "") }))
    .sort((a, b) => compare(a.key, b.key) || compare(a.guest.guestId, b.guest.guestId))
    .map(({ guest, text, digits }) => ({ guest, text, digits }));
}

export interface GuestFind { readonly search?: string | undefined; readonly status?: RsvpStatus | undefined; readonly groupId?: string | undefined }

/** Fewer digits than these are looked for only in the name: «12» is a table, not a phone. */
const PHONE_DIGITS = 4;
/**
 * What was typed or pasted as a phone number, with or without the country code; «» when it is not one. A number copied from another app can carry
 * marks nobody sees (`Cf`, the direction of the text) and other dashes (`Pd`), and «00» is the «+» of a landline.
 */
const typedNumber = (search: string): string => {
  const shown = search.replace(/\p{Cf}/gu, "").trim();
  const digits = digitsOf(shown).replace(/^00/, "");
  return digits.length >= PHONE_DIGITS && /^[+\d\s().\p{Pd}]+$/u.test(shown) ? digits : "";
};

/**
 * The people that fit, in the same order. Every word has to be somewhere in the name or the e-mail, in any order: «qui mar» finds Marta Quispe.
 * A number is also looked for in the phone: «700 12345» finds who has +591 70012345.
 */
export function findGuests(arranged: readonly ArrangedGuest[], { search = "", status, groupId }: GuestFind): readonly GuestListItem[] {
  const words = foldText(search).split(/\s+/).filter(Boolean);
  const number = typedNumber(search);
  return arranged.filter(({ guest, text, digits }) => (!status || guest.status === status) && (!groupId || guest.groupId === groupId) && (words.every((word) => text.includes(word)) || (number !== "" && digits.includes(number)))).map(({ guest }) => guest);
}
