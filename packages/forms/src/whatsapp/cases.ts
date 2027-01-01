// Port exacto de RSVPBackend `packages/platform-whatsapp/src/cases.ts` @ 15bffa1e (plan WhatsApp 04-12, W1-4). El BE es la fuente de verdad:
// no se cambia una regla aquí sin que el BE la cambie primero y suba `parity.vN.json`. `parity.test.ts` exige el mismo resultado byte a byte.
/**
 * Plan WhatsApp 04-12 §2.2 (W1-2): the message cases, who owns the templates of each one and the variables a template of that case may use.
 * The case ids are stable: they are written into contracts as an enum (provider-catalog 3.19.0 and guest-rsvp 1.16.0) and never renamed.
 *
 * Privacy (PF-1): there is no variable for a phone, an id or a token. `{nombre}` (the guest's name as the host typed it) exists only in the
 * host's cases, which go to that same guest; `{enlace}` is the guest's personal link with a per-send derived credential, never the token.
 */

/** Languages a message can be written in. The order is the fallback order when a text is missing (after the requested one). */
export const MESSAGE_LOCALES = ['es-BO', 'en-US', 'pt-BR'] as const;
export type MessageLocale = (typeof MESSAGE_LOCALES)[number];

/** Every variable any case knows. The template writes them between braces: `{proveedor}`. */
export const MESSAGE_VARIABLES = [
  'proveedor', 'producto', 'version', 'precio', 'cantidad', 'celebracion', 'fecha', 'ciudad', 'entrega',
  'servicio', 'cliente', 'oferta', 'invitados', 'nombre', 'anfitrion', 'hora', 'lugar', 'enlace', 'fechaLimite',
] as const;
export type MessageVariable = (typeof MESSAGE_VARIABLES)[number];

/** Who owns (and may write) templates of a case. `done` cases exist only in DOne's library. */
export type MessageRole = 'provider' | 'host' | 'done';

export interface MessageCaseDefinition {
  readonly role: MessageRole;
  /** The variables a template of this case may use, in the order a template editor lists them. */
  readonly variables: readonly MessageVariable[];
}

/** The nine variables of the product message (R5), in the order provider-catalog has always listed them. */
const PRODUCT_VARIABLES = ['producto', 'version', 'precio', 'cantidad', 'celebracion', 'fecha', 'ciudad', 'entrega', 'proveedor'] as const satisfies readonly MessageVariable[];

export const MESSAGE_CASES = {
  PROVIDER_INBOUND_PRODUCT: { role: 'provider', variables: PRODUCT_VARIABLES },
  PROVIDER_INBOUND_SERVICE: { role: 'provider', variables: ['proveedor', 'servicio', 'precio', 'celebracion', 'fecha', 'ciudad'] },
  PROVIDER_INBOUND_GENERAL: { role: 'provider', variables: ['proveedor', 'celebracion', 'fecha', 'ciudad'] },
  PROVIDER_REPLY_QUOTE: { role: 'provider', variables: ['cliente', 'proveedor', 'oferta', 'fecha', 'ciudad', 'invitados'] },
  PROVIDER_REPLY_AVAILABILITY: { role: 'provider', variables: ['cliente', 'proveedor', 'oferta', 'fecha'] },
  PROVIDER_REPLY_THANKS: { role: 'provider', variables: ['cliente', 'proveedor'] },
  HOST_INVITATION: { role: 'host', variables: ['nombre', 'anfitrion', 'celebracion', 'fecha', 'hora', 'lugar', 'enlace'] },
  HOST_REMINDER: { role: 'host', variables: ['nombre', 'anfitrion', 'celebracion', 'fecha', 'fechaLimite', 'enlace'] },
  HOST_THANKS: { role: 'host', variables: ['nombre', 'anfitrion', 'celebracion'] },
  GUEST_TO_HOST: { role: 'done', variables: ['celebracion'] },
} as const satisfies Readonly<Record<string, MessageCaseDefinition>>;

export type MessageCase = keyof typeof MESSAGE_CASES;
export const MESSAGE_CASE_IDS = Object.keys(MESSAGE_CASES) as readonly MessageCase[];

/** The case every caller that predates the catalogue means: the guest's message to a provider about a product (R5). */
export const DEFAULT_MESSAGE_CASE: MessageCase = 'PROVIDER_INBOUND_PRODUCT';

export function isMessageCase(value: unknown): value is MessageCase {
  return typeof value === 'string' && Object.hasOwn(MESSAGE_CASES, value);
}

export function isMessageLocale(value: unknown): value is MessageLocale {
  return typeof value === 'string' && (MESSAGE_LOCALES as readonly string[]).includes(value);
}

/** The variables a template of `messageCase` may use. */
export function caseVariables(messageCase: MessageCase): readonly MessageVariable[] {
  return MESSAGE_CASES[messageCase].variables;
}

/** The cases whose templates `role` owns. */
export function casesOf(role: MessageRole): readonly MessageCase[] {
  return MESSAGE_CASE_IDS.filter((id) => MESSAGE_CASES[id].role === role);
}
