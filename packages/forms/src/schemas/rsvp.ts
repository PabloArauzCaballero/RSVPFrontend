import { z } from 'zod';
import { isValidPhone } from '../phone.js';

/** Limits copied from guest-rsvp.openapi.json v1.8.0 (RsvpResponse, UnregisteredConfirmation, RegisterGuest). */
export const RSVP_LIMITS = { dietaryNotes: 1000, message: 2000, name: 200, email: 254, companions: 2147483647 } as const;

const companions = z.coerce.number({ invalid_type_error: 'companions' }).int('companions').min(0, 'companions').max(RSVP_LIMITS.companions, 'companions');
const dietaryNotes = z.string().trim().max(RSVP_LIMITS.dietaryNotes, 'tooLong');
const message = z.string().trim().max(RSVP_LIMITS.message, 'tooLong');

/** Messages are error codes (`tooLong`, `companions`, `required`, `email`, `consent`): screens translate them. */
export const rsvpSchema = z.object({
  status: z.enum(['CONFIRMED', 'DECLINED']),
  requestedCompanions: companions,
  dietaryNotes,
  message
});
export type RsvpInput = z.infer<typeof rsvpSchema>;

/** Public registration (POST /rsvp/celebrations/{id}/unregistered): consent is mandatory and always CONFIRMED. */
export const unregisteredRsvpSchema = z.object({
  name: z.string().trim().min(1, 'required').max(RSVP_LIMITS.name, 'tooLong'),
  email: z.string().trim().min(1, 'required').max(RSVP_LIMITS.email, 'tooLong').email('email'),
  requestedCompanions: companions,
  dietaryNotes,
  message,
  consent: z.literal(true, { errorMap: () => ({ message: 'consent' }) })
});
export type UnregisteredRsvpInput = z.infer<typeof unregisteredRsvpSchema>;

/** E.164 as the contract defines it (separators typed by people are stripped first, like the backend does), with the national length where it is known (Bolivia: 8 digits). */
const phone = z.string().trim().transform((value) => value.replace(/[\s.()-]/g, '')).refine((value) => value === '' || isValidPhone(value), 'phone');

/**
 * The guest's optional e-mail, mirroring `normalizeEmail` of guest-rsvp (apps/guest-rsvp-service/src/domain/model/email-address.ts): what the SERVER accepts is
 * never blocked here, and what it refuses is caught before sending. Empty is fine. Otherwise: trimmed and NFC, no whitespace or control characters,
 * one `@`, a local part of 1 to 64 characters made of RFC 5322 atoms separated by single dots, a domain of two or more labels (LDH, no leading or
 * trailing hyphen, at most 63 characters) ending in an alphabetic TLD, at most 254 characters. A domain with non-ASCII characters (an IDN, which the
 * server converts to punycode) is accepted here: the URL class that does that conversion is not reliable in every runtime, so the server decides.
 * Two guests may share an address (guest-rsvp 1.15.1): there is no duplicate rule.
 * Returns the error code a screen translates (`tooLong`, `email`) or null.
 */
const LOCAL_ATOM = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+$/u;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const TLD = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/u;
// eslint-disable-next-line no-control-regex -- control characters are exactly what is being rejected
const FORBIDDEN = /[\x00-\x20\x7f-\x9f\u2028\u2029]/u;
export function guestEmailProblem(value: string): 'tooLong' | 'email' | null {
  const text = value.trim().normalize('NFC');
  if (text === '') return null;
  if (text.length > RSVP_LIMITS.email * 2) return 'tooLong';
  if (FORBIDDEN.test(text)) return 'email';
  const at = text.indexOf('@');
  if (at < 1 || at !== text.lastIndexOf('@')) return 'email';
  const local = text.slice(0, at);
  const domain = text.slice(at + 1);
  if (local.length > 64 || !local.split('.').every((atom) => atom.length > 0 && LOCAL_ATOM.test(atom))) return 'email';
  if (/[/\\?#:[\]%]/u.test(domain)) return 'email';
  const ascii = domain.toLowerCase();
  const labels = ascii.split('.');
  // eslint-disable-next-line no-control-regex -- the range is «outside ASCII»: that is exactly what marks an IDN
  const unicode = /[^\x00-\x7f]/u.test(ascii);
  if (labels.length < 2 || labels.some((label) => label.length === 0)) return 'email';
  if (!unicode && (ascii.length > 253 || !labels.every((label) => LABEL.test(label)) || !TLD.test(labels[labels.length - 1] ?? ''))) return 'email';
  return text.length > RSVP_LIMITS.email && !unicode ? 'tooLong' : null;
}

/** Host adds one guest (POST /guests/celebrations/{id}/guests): at least one contact, email or phone (contract v1.9.0). */
export const guestSchema = z.object({
  name: z.string().trim().min(1, 'required').max(RSVP_LIMITS.name, 'tooLong'),
  email: z.string().trim().max(RSVP_LIMITS.email, 'tooLong').refine((value) => guestEmailProblem(value) === null, 'email').optional(),
  phone: phone.optional(),
  allowedCompanions: companions,
  groupId: z.string().uuid('groupId').optional()
}).refine((value) => Boolean(value.email) || Boolean(value.phone), { path: ['email'], message: 'contact' });
export type GuestInput = z.infer<typeof guestSchema>;

/** W6-8 · The host adds or changes an existing guest's phone (PUT …/guests/{id}/phone): one number, required here, E.164 like at registration. */
export const guestPhoneSchema = z.object({ phone: phone.refine((value) => value !== '', 'required') });
export type GuestPhoneInput = z.infer<typeof guestPhoneSchema>;

export const guestGroupSchema = z.object({ name: z.string().trim().min(1, 'required').max(RSVP_LIMITS.name, 'tooLong') });
