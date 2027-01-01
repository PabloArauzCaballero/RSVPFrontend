import { isValidPhone, normalizePhone } from "@rsvp/forms";

/** A Bolivian number: mobiles start with 6 or 7, landlines with 2, 3 or 4. */
const BOLIVIAN = /^\+591[23467]\d{7}$/;

/**
 * V4-b · the one rule for a number of a list, pasted or in a CSV: E.164, with +591 when no country is written, or null when it is not clear.
 * The country is only completed on what looks like a Bolivian number: a date or an ID has eight digits too, and saving it as a phone would be a guess.
 */
export function completeGuestPhone(typed: string): string | null {
  const phone = normalizePhone(typed);
  if (!isValidPhone(phone)) return null;
  return /^\s*(?:\+|00)/u.test(typed) || BOLIVIAN.test(phone) ? phone : null;
}
