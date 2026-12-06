import { WHATSAPP_TEXT_MAX, libraryFor, MESSAGE_CASES, renderMessage, type MessageCase, type MessageLocale, type MessageValues } from "@rsvp/forms/whatsapp";

/**
 * W1-6 (plan WhatsApp 04-12 §2.6): what the message picker shows, without React. The text of each choice is the template with its
 * variables; the preview is `renderMessage` of the shared core (the same code as the backend, parity-tested), so what the person
 * reads is what WhatsApp receives.
 */
export interface MessageChoice {
  /** `own:<uuid>` or `done:<library id>`. */
  readonly ref: string;
  readonly source: "own" | "done";
  /** In the reader's language. */
  readonly name: string;
  /** The template text, with `{variables}`. */
  readonly text: string;
}

/** DOne's templates of a case, in `locale`, default first (the library's own order). */
export function libraryChoices(messageCase: MessageCase, locale: MessageLocale): readonly MessageChoice[] {
  return libraryFor(MESSAGE_CASES[messageCase].role, messageCase).map((template) => ({ ref: `done:${template.id}`, source: "done", name: template.name[locale], text: template.text[locale] }));
}

/** Own first, then «De DOne» (§2.6), each group keeping the order it came in. */
export function orderChoices(choices: readonly MessageChoice[]): { readonly own: readonly MessageChoice[]; readonly done: readonly MessageChoice[] } {
  return { own: choices.filter((choice) => choice.source === "own"), done: choices.filter((choice) => choice.source === "done") };
}

/** The choice to start with: the owner's default when it is offered, else the first DOne template, else the first one. */
export function initialChoice(choices: readonly MessageChoice[], defaultRef: string | null | undefined): MessageChoice | undefined {
  return choices.find((choice) => choice.ref === defaultRef) ?? choices.find((choice) => choice.source === "done") ?? choices[0];
}

/** The final text of a choice with the real values. */
export function previewText(choice: MessageChoice, values: MessageValues, messageCase: MessageCase): string {
  return renderMessage(choice.text, values, messageCase);
}

/** Characters as WhatsApp and the backend count them: code points, not UTF-16 units (an emoji is one). */
export const characterCount = (text: string): number => Array.from(text).length;

export type EditProblem = "empty" | "tooLong";

/** A text edited for this send only: not empty, and within WHATSAPP_TEXT_MAX (the core would cut it, so it is refused instead). */
export function editProblem(text: string): EditProblem | undefined {
  if (text.trim() === "") return "empty";
  if (characterCount(text) > WHATSAPP_TEXT_MAX) return "tooLong";
  return undefined;
}

/** §2.10: the counter is announced every 100 characters, not on every key. The live region reads this value. */
export const announcedCount = (count: number): number => Math.floor(count / 100) * 100;
