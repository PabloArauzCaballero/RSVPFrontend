/**
 * B6 / L5 · The legal documents shown by the public site (apps/seo-web, /privacidad and /terminos) and by the app (apps/universal,
 * same routes, also on iOS and Android). The copy lives in the `legal` namespace; here only the order of the sections (which is also
 * the anchor of each one), how a body is split into blocks and how the missing legal details are marked.
 */
export const LEGAL_DOCUMENTS = {
  privacy: {
    path: "/privacidad",
    sections: ["summary", "controller", "roles", "data", "purposes", "sharing", "transfers", "retention", "rights", "minors", "security", "cookies", "app", "changes", "contact"]
  },
  terms: {
    path: "/terminos",
    sections: ["acceptance", "definitions", "service", "eligibility", "account", "hosts", "guests", "providers", "gifts", "content", "translation", "acceptableUse", "price", "consumer", "availability", "liability", "ip", "termination", "changes", "law", "contact"]
  }
} as const;
export type LegalDocument = keyof typeof LEGAL_DOCUMENTS;

/** Translation key of the version of the texts a person accepts; the value is sent to Identity when the account is created. */
export const LEGAL_VERSION_KEY = "legal.version";

/** A version ending in "-borrador" is a draft: both surfaces show the draft notice and the public site keeps it out of search engines. */
export const isDraftLegalVersion = (version: string): boolean => version.endsWith("-borrador");

/** A legal detail still to be filled in by the controller: an uppercase Spanish label in square brackets, e.g. "[RAZÓN SOCIAL]". */
const PLACEHOLDER = /\[[A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ ]*\]/g;

/** Every distinct placeholder in a text, in order of appearance. A final (non-draft) version must have none. */
export function legalPlaceholders(text: string): string[] {
  return [...new Set(text.match(PLACEHOLDER) ?? [])];
}

export type LegalSegment = { readonly text: string; readonly placeholder: boolean };

/** Splits a text so the placeholders can be drawn as visible, easy-to-spot marks. */
export function legalSegments(text: string): LegalSegment[] {
  const segments: LegalSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    const start = match.index ?? 0;
    if (start > last) segments.push({ text: text.slice(last, start), placeholder: false });
    segments.push({ text: match[0], placeholder: true });
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), placeholder: false });
  return segments;
}

export type LegalBlock =
  | { readonly kind: "heading"; readonly text: string }
  | { readonly kind: "paragraph"; readonly text: string }
  | { readonly kind: "list"; readonly items: readonly string[] };

/** Paragraphs are separated by a blank line; consecutive lines starting with "- " form a list; a line starting with "### " is a subheading. */
export function legalBlocks(body: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let items: string[] = [];
  const flushParagraph = (): void => { if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") }); paragraph = []; };
  const flushList = (): void => { if (items.length) blocks.push({ kind: "list", items }); items = []; };
  for (const chunk of body.split(/\n{2,}/)) {
    for (const line of chunk.split("\n").map((value) => value.trim()).filter(Boolean)) {
      if (line.startsWith("### ")) { flushParagraph(); flushList(); blocks.push({ kind: "heading", text: line.slice(4).trim() }); }
      else if (line.startsWith("- ")) { flushParagraph(); items.push(line.slice(2)); }
      else { flushList(); paragraph.push(line); }
    }
    flushParagraph(); flushList();
  }
  return blocks;
}
