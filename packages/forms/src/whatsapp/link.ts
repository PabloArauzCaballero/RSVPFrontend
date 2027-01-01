// Port exacto de RSVPBackend `packages/platform-whatsapp/src/link.ts` @ 15bffa1e (plan WhatsApp 04-12, W1-4). El BE es la fuente de verdad:
// no se cambia una regla aquí sin que el BE la cambie primero y suba `parity.vN.json`. `parity.test.ts` exige el mismo resultado byte a byte.
/**
 * The one builder of WhatsApp links (plan WhatsApp 04-12 §2.4, W1-1) and the tolerant reader of the numbers stored before E.164.
 * A link is always `https://wa.me/<E.164 digits without +>?text=<encodeURIComponent(text)>`: never `whatsapp://`, never a tracking
 * parameter, never `URLSearchParams` (it encodes spaces as `+`, finding B4). Pure: no I/O.
 */

/** An E.164 number: `+`, a country code that does not start with 0, 7 to 15 digits in all (the range wa.me destinations always accepted). */
const E164 = /^\+[1-9]\d{6,14}$/u;
/** The digits of a wa.me path or a `phone=` parameter, which carry the country code by definition. */
const WA_DIGITS = /^[1-9]\d{6,14}$/u;

/** `https://wa.me/<number>?text=<encoded>`: the stored destination's origin and path only, never its own query (R5). */
export function whatsappUrl(destination: string, text: string): string {
  const target = new URL(destination);
  return `${target.origin}${target.pathname}?text=${encodeURIComponent(text)}`;
}

export interface WhatsappLinkInput {
  /** The recipient in E.164 (`+59177377232`), or null to let the sender pick the chat (share without a recipient). */
  readonly phone: string | null;
  /** The message, already rendered and limited. Empty or absent: no `?text=`. */
  readonly text?: string | null;
}

export function isWhatsappPhone(value: unknown): value is string {
  return typeof value === 'string' && E164.test(value);
}

/**
 * The link that opens a chat with `phone` and `text` written in. For a number and a `https://wa.me/<same digits>` destination it is exactly
 * `whatsappUrl(destination, text)`. A phone that is not E.164 is a programming error (the caller reads stored values with
 * `readWhatsappNumber` first): it throws a RangeError instead of building a link to a wrong chat.
 */
export function whatsappLink({ phone, text }: WhatsappLinkInput): string {
  if (phone !== null && !isWhatsappPhone(phone)) throw new RangeError('INVALID_WHATSAPP_PHONE');
  const base = `https://wa.me/${phone === null ? '' : phone.slice(1)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export interface WhatsappNumber {
  /** The number in E.164. */
  readonly e164: string;
  /** The message a legacy `wa.me` value carried in `?text=`, when it had one. */
  readonly legacyText?: string;
}

const WA_ME = /^(?:https?:\/\/)?(?:www\.)?wa\.me\/(?<rest>.*)$/iu;
const API_SEND = /^(?:https?:\/\/)?(?:api|web)\.whatsapp\.com\/send\/?(?<query>\?.*)?$/iu;
/** What may separate the digits of a number someone typed: spaces, hyphens, dots and brackets. */
const SEPARATORS = /[\s().-]/gu;

/**
 * Reads a WhatsApp number from what was stored before E.164 (plan §2.8): `+591 773-77232`, `https://wa.me/59177377232[/][?text=…]`,
 * `wa.me/…` without scheme, `https://api.whatsapp.com/send?phone=…[&text=…]`. Never guesses a country: digits without `+` are only read
 * where WhatsApp itself requires the country code (a wa.me path, a `phone=` parameter). Anything else is null. Nothing is rewritten.
 */
export function readWhatsappNumber(value: unknown): WhatsappNumber | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (input === '') return null;
  const waMe = WA_ME.exec(input);
  if (waMe) {
    const rest = waMe.groups?.rest ?? '';
    const cut = rest.search(/[?#]/u);
    const path = (cut === -1 ? rest : rest.slice(0, cut)).replace(/\/$/u, '');
    const query = cut === -1 || rest[cut] === '#' ? '' : rest.slice(cut).split('#')[0] ?? '';
    return fromDigits(path.replace(/^\+/u, ''), query);
  }
  const api = API_SEND.exec(input);
  if (api) {
    const query = (api.groups?.query ?? '').split('#')[0] ?? '';
    const phone = searchParam(query, 'phone');
    if (phone === undefined) return null;
    return fromDigits(phone.replace(SEPARATORS, '').replace(/^\+/u, ''), query);
  }
  if (!input.startsWith('+')) return null;
  const e164 = `+${input.slice(1).replace(SEPARATORS, '')}`;
  return isWhatsappPhone(e164) ? { e164 } : null;
}

function fromDigits(digits: string, query: string): WhatsappNumber | null {
  if (!WA_DIGITS.test(digits)) return null;
  const legacyText = searchParam(query, 'text');
  return legacyText ? { e164: `+${digits}`, legacyText } : { e164: `+${digits}` };
}

/** One query parameter, decoded as a form (`+` is a space); undefined when absent or not decodable. */
function searchParam(query: string, name: string): string | undefined {
  try {
    return new URLSearchParams(query.replace(/^\?/u, '')).get(name) ?? undefined;
  } catch {
    return undefined;
  }
}
