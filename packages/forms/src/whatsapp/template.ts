// Port exacto de RSVPBackend `packages/platform-whatsapp/src/template.ts` @ 15bffa1e (plan WhatsApp 04-12, W1-4). El BE es la fuente de verdad:
// no se cambia una regla aquí sin que el BE la cambie primero y suba `parity.vN.json`. `parity.test.ts` exige el mismo resultado byte a byte.
import { caseVariables, type MessageCase, type MessageLocale, type MessageVariable } from './cases.js';
import { libraryTemplate, type LocalizedText } from './library.js';
import type { MessageTemplateTexts } from './message.js';

/** Longest text a template (DOne's or someone's own) may have, in UTF-16 units, as R2 always measured it. */
export const TEMPLATE_MAX_CHARS = 600;

const VARIABLE = /\{([^{}]*)\}/gu;

/** Finds a phone number or a web address in a text and returns the fragment (what the error shows), or undefined. */
export type ContactDetector = (text: string) => string | undefined;

export interface ValidateTemplateOptions {
  /**
   * Refuse a phone or an address in the text (CONTACT_IN_TEXT). Providers' templates use it, so a client is never sent around the
   * platform and the lead is not lost; a host's are free (the host writes from their own WhatsApp). The detector is the service's own
   * (provider-catalog `findContactInText`, the heuristic Pablo decided in R2), so this package carries no copy of it.
   */
  readonly forbidContact?: ContactDetector;
}

export type TemplateTextProblem =
  | { readonly code: 'VALIDATION_FAILED'; readonly field: string; readonly max: number }
  | { readonly code: 'UNKNOWN_TEMPLATE_VARIABLE'; readonly field: string; readonly variable: string; readonly allowed: readonly string[] }
  | { readonly code: 'CONTACT_IN_TEXT'; readonly field: string; readonly fragment: string };

export type TemplateTextResult = { readonly ok: true; readonly text: string } | ({ readonly ok: false } & TemplateTextProblem);

/**
 * Validates one language's text of a template of `messageCase`: 1 to 600 characters, only the case's variables, and (with `forbidContact`)
 * no phone or address. Returns the trimmed text or the problem; each service maps the problem to its own 422.
 */
export function validateTemplateText(messageCase: MessageCase, locale: MessageLocale, text: unknown, options: ValidateTemplateOptions = {}): TemplateTextResult {
  const field = `texts.${locale}`;
  if (typeof text !== 'string' || text.trim().length === 0 || text.length > TEMPLATE_MAX_CHARS) return { ok: false, code: 'VALIDATION_FAILED', field, max: TEMPLATE_MAX_CHARS };
  const allowed = caseVariables(messageCase) as readonly string[];
  for (const match of text.matchAll(VARIABLE)) {
    const name = match[1] ?? '';
    if (!allowed.includes(name)) return { ok: false, code: 'UNKNOWN_TEMPLATE_VARIABLE', field, variable: `{${name}}`, allowed: allowed.map((v) => `{${v}}`) };
  }
  const fragment = options.forbidContact?.(text.replace(VARIABLE, ' '));
  if (fragment) return { ok: false, code: 'CONTACT_IN_TEXT', field, fragment };
  return { ok: true, text: text.trim() };
}

/** The variables a text uses, in order of first appearance (for a template editor). */
export function templateVariablesIn(text: string): readonly MessageVariable[] {
  const seen: string[] = [];
  for (const match of text.matchAll(VARIABLE)) {
    const name = match[1] ?? '';
    if (!seen.includes(name)) seen.push(name);
  }
  return seen as MessageVariable[];
}

/** A template someone wrote (a provider or a host), as its owning service stores it. */
export interface OwnTemplate {
  readonly id: string;
  readonly case: MessageCase;
  readonly version: number;
  readonly texts: MessageTemplateTexts;
}

export interface ResolvedTemplate {
  /** The reference that was resolved: `done:<id>` or `own:<id>`. */
  readonly ref: string;
  readonly source: 'done' | 'own';
  readonly id: string;
  readonly version: number;
  readonly case: MessageCase;
  readonly texts: MessageTemplateTexts | LocalizedText;
}

export interface ResolveTemplateOptions {
  /** Looks up one of the owner's own templates; the owning service scopes it to the owner (PF-3), never this package. */
  readonly own?: (id: string) => OwnTemplate | undefined;
  /** When given, a template of another case does not resolve. */
  readonly case?: MessageCase;
}

/**
 * Resolves a template reference: `done:<library id>` (always the current version) or `own:<id>` (through `options.own`). Anything else, an
 * unknown id or a template of another case is undefined: the caller falls back to its default, it never fails the send.
 */
export function resolveTemplate(ref: unknown, options: ResolveTemplateOptions = {}): ResolvedTemplate | undefined {
  if (typeof ref !== 'string') return undefined;
  const separator = ref.indexOf(':');
  if (separator <= 0) return undefined;
  const kind = ref.slice(0, separator);
  const id = ref.slice(separator + 1);
  if (id === '') return undefined;
  let resolved: ResolvedTemplate | undefined;
  if (kind === 'done') {
    const template = libraryTemplate(id);
    resolved = template && { ref, source: 'done', id, version: template.version, case: template.case, texts: template.text };
  } else if (kind === 'own') {
    const template = options.own?.(id);
    resolved = template && template.id === id ? { ref, source: 'own', id, version: template.version, case: template.case, texts: template.texts } : undefined;
  }
  if (!resolved || (options.case !== undefined && resolved.case !== options.case)) return undefined;
  return resolved;
}
