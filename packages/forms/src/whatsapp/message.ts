// Port exacto de RSVPBackend `packages/platform-whatsapp/src/message.ts` @ 15bffa1e (plan WhatsApp 04-12, W1-4). El BE es la fuente de verdad:
// no se cambia una regla aquí sin que el BE la cambie primero y suba `parity.vN.json`. `parity.test.ts` exige el mismo resultado byte a byte.
import { DEFAULT_MESSAGE_CASE, MESSAGE_LOCALES, caseVariables, type MessageCase, type MessageLocale, type MessageVariable } from './cases.js';
import { defaultTemplateTexts } from './library.js';

/**
 * The one text rule of every WhatsApp message DOne builds (plan WhatsApp 04-12 §2.4, W1-1). Moved from provider-catalog's R5 copy (A31):
 * that copy was deleted and `marketplace/domain/policy/whatsapp-message.ts` re-exports this module (W1-7, Pablo's decision of 2026-12-05 in
 * issue FE #296); its `test/w1-whatsapp-core-parity.test.mjs` checks that every export is this one. For es-BO and en-US the result is R5's,
 * except that «at» before an empty variable is now dropped too (P-3). Pure: no I/O, no runtime dependency.
 * The frontend has a port of this file (`@rsvp/forms/whatsapp`) that must give the same result byte for byte: `fixtures/parity.v1.json`.
 *
 * Privacy (PF-1, decision 23): `renderMessage` only knows the variables of the case it renders, and no case has a variable for a phone, an
 * id or a token, so nothing in a request can add a guest's contact to the text.
 */

/** The final text, before encoding, is at most this many characters (code points). */
export const WHATSAPP_TEXT_MAX = 1000;

export type MessageValues = Readonly<Partial<Record<MessageVariable, string>>>;
/** A template's text per language. */
export type MessageTemplateTexts = Readonly<Partial<Record<MessageLocale, string>>>;

/** Longest a resolved value may be, so one long field can never push the rest of the message out. The first nine are R5's. */
export const VALUE_MAX: Readonly<Record<MessageVariable, number>> = {
  proveedor: 120, producto: 160, version: 60, precio: 40, cantidad: 3, celebracion: 120, fecha: 60, ciudad: 80, entrega: 200,
  servicio: 160, cliente: 120, oferta: 160, invitados: 6, nombre: 120, anfitrion: 120, hora: 20, lugar: 160, enlace: 300, fechaLimite: 60,
};

// eslint-disable-next-line no-control-regex -- stripping control characters is the point
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/gu;

/** A value as one clean line: no control characters or line breaks, single spaces, within its limit (cut on a code point). */
export function cleanValue(name: MessageVariable, value: string | undefined | null): string {
  if (value === undefined || value === null) return '';
  const line = value.replace(CONTROL, ' ').replace(/\s+/gu, ' ').trim();
  return Array.from(line).slice(0, VALUE_MAX[name]).join('').trim();
}

/**
 * Which template applies: the product's, else the provider's, else DOne's default for the product. The message goes TO the provider, so
 * a template the provider wrote wins over the default even when it is in another language; the sender's language only picks among the
 * texts the same author wrote. The other languages are tried in `MESSAGE_LOCALES` order (es-BO, en-US, pt-BR), so for es-BO and en-US
 * the result is the one R5 always gave.
 */
export function pickTemplate(locale: MessageLocale, listing: MessageTemplateTexts | null | undefined, provider: MessageTemplateTexts | null | undefined): string {
  for (const language of [locale, ...MESSAGE_LOCALES.filter((other) => other !== locale)]) {
    for (const source of [listing, provider]) {
      const text = source?.[language];
      if (text) return text;
    }
  }
  return defaultTemplateTexts(DEFAULT_MESSAGE_CASE)[locale];
}

/**
 * Fills the template. A variable with no value is removed together with what only existed for it: spaces never double, no space is
 * left before punctuation, and an empty pair of brackets disappears («(…)» of a product without versions). Variables are replaced in one
 * pass, so a value can never be read as another variable. A variable the case does not know is dropped like an empty one. The result is
 * cut to WHATSAPP_TEXT_MAX characters. `messageCase` defaults to the product message, the only case that existed before the catalogue.
 */
export function renderMessage(template: string, values: MessageValues, messageCase: MessageCase = DEFAULT_MESSAGE_CASE): string {
  const known = caseVariables(messageCase) as readonly string[];
  const filled = template.replaceAll(GAP, '').replace(/\{([^{}]*)\}/gu, (_match, name: string) => {
    const variable = known.includes(name) ? (name as MessageVariable) : undefined;
    const value = variable ? cleanValue(variable, values[variable]) : '';
    // A dropped variable leaves a marker (a private-use character: the template and every value have it stripped), so what only existed
    // to introduce it can be removed and nothing else on the line is touched.
    return value === '' ? GAP : value.replaceAll(GAP, '');
  });
  return limitText(
    filled
      .split(/\r?\n/u)
      .map((line) => dropIntroductions(line)
        .replace(/\(\s*\)|\[\s*\]/gu, '')
        .replace(/[ \t]+/gu, ' ')
        .replace(/ ([.,;:!?])/gu, '$1')
        .replace(/([,;:])\1+/gu, '$1')
        .replace(/[,;:]+(?=[.!?])/gu, '')
        .trim())
      .join('\n')
      .replace(/\n{3,}/gu, '\n\n')
      .trim(),
  );
}

/** Marks where a variable without a value was. */
const GAP = '\uE000';
/**
 * The words that introduce a variable when they stand right before it: prepositions («en {ciudad}», «el {fecha}», «em {cidade}»,
 * «at {lugar}») and the label «precio {precio}» / «preço {precio}». «em» and «preço» are the pt-BR ones (W1-2); neither is a Spanish or
 * English word. «at» came with the approved library (P-3: «at {lugar}» in en-US); it is not a Spanish or Portuguese word.
 */
const INTRODUCTION = /(?<![\p{L}\p{N}])(?:en|el|para|precio|in|on|at|for|price|em|preço)[ \t]+(?=\uE000)/giu;
/** Only prepositions chain («para el {fecha}»): a label before them is the provider's own noun («the price for {producto}»). */
const PREPOSITION = /(?<![\p{L}\p{N}])(?:en|el|para|in|on|at|for|em)[ \t]+(?=\uE000)/giu;

/**
 * Removes the gap and the word that directly precedes it when it only introduced it (and, in a chain «para el {fecha}», each preposition in
 * turn). The same word anywhere else on the line stays: «¿me confirma el precio?» keeps «el precio» when {proveedor} is the one that is missing.
 */
function dropIntroductions(line: string): string {
  let current = line.replace(INTRODUCTION, '');
  for (;;) {
    const next = current.replace(PREPOSITION, '');
    if (next === current) break;
    current = next;
  }
  return current.replaceAll(GAP, '');
}

/** The text cut to WHATSAPP_TEXT_MAX characters (code points), with an ellipsis when it was longer. */
export function limitText(text: string): string {
  const characters = Array.from(text);
  return characters.length <= WHATSAPP_TEXT_MAX ? text : `${characters.slice(0, WHATSAPP_TEXT_MAX - 1).join('').trimEnd()}…`;
}

/** Bs 1.250 or Bs 1.250,50 (es-BO, pt-BR) / Bs 1,250.50 (en-US): minor units, exact integer arithmetic, the currency symbol or code. */
export function formatPrice(minor: number, currency: string, locale: MessageLocale): string {
  const [thousands, decimal] = locale === 'en-US' ? [',', '.'] : ['.', ','];
  const whole = Math.trunc(minor / 100);
  const cents = minor % 100;
  const digits = String(whole).replace(/\B(?=(\d{3})+(?!\d))/gu, thousands);
  const symbol = currency === 'BOB' ? 'Bs' : currency === 'USD' ? 'US$' : currency;
  return `${symbol} ${digits}${cents === 0 ? '' : `${decimal}${String(cents).padStart(2, '0')}`}`;
}

/** The day of the event in the celebration's zone, in the sender's language; undefined when the instant or the zone is not readable. */
export function formatEventDate(instant: string | null | undefined, timeZone: string | null | undefined, locale: MessageLocale): string | undefined {
  if (!instant || !timeZone) return undefined;
  const at = Date.parse(instant);
  if (!Number.isFinite(at)) return undefined;
  try {
    return new Intl.DateTimeFormat(locale, { timeZone, day: 'numeric', month: 'long', year: 'numeric' }).format(at);
  } catch {
    return undefined;
  }
}

/**
 * `quantity` of GET /r: a positive integer in plain digits. Above this it is cut, never refused: the redirect always lands, and a gift
 * can hold up to 200 units (the storage ceiling of GIFT_MAX_QUANTITY_PER_GIFT, which defaults to 50 and is configurable to 200).
 */
export const MAX_REDIRECT_QUANTITY = 200;
