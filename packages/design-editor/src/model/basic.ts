import type { design } from "@rsvp/celebration-theme/model";
import { giftsPlacement } from "./guards.js";
import { hiddenElements, setFontFamily, setSectionOrder, setSectionVisible, switchableSections, type DocumentOp, type HiddenByHand } from "./ops.js";

type Doc = design.DesignDocumentV2;

/**
 * The gestures of the Basic level that are more than one operation, written once for every surface that offers them (the web
 * panel and the native editor of the phone). Both surfaces dispatch exactly these operations, so the same taps save the same
 * document whichever editor the host used.
 */

/** Font pairs that work together, from the curated catalogue (heading, body). A test proves every id exists. */
export const FONT_PAIRS: readonly { readonly id: string; readonly heading: string; readonly body: string }[] = [
  { id: "classic", heading: "cormorant-garamond", body: "source-sans-3" },
  { id: "romantic", heading: "great-vibes", body: "lora" },
  { id: "editorial", heading: "playfair-display", body: "work-sans" },
  { id: "modern", heading: "fraunces", body: "dm-sans" },
  { id: "festive", heading: "dancing-script", body: "nunito" },
  { id: "sober", heading: "marcellus", body: "figtree" }
];

/** Heading and body fonts in one step (one undo step). */
export const applyFontPair = (heading: string, body: string): DocumentOp => (doc) => setFontFamily("body", body)(setFontFamily("heading", heading)(doc));

/** True when the document wears this template's look (palette and fonts): its card says «En uso». */
export const wearsLook = (document: Doc, candidate: Doc): boolean =>
  document.tokens.typography.heading.family === candidate.tokens.typography.heading.family
  && document.tokens.typography.body.family === candidate.tokens.typography.body.family
  && (Object.keys(candidate.tokens.palettes.light) as design.PaletteRole[]).every((role) => document.tokens.palettes.light[role] === candidate.tokens.palettes.light[role]);

/** One section page as the Basic level lists it: on or off, and locked when it holds the gifts button (P22: it can never be hidden). */
export interface SectionRow { readonly pageId: string; readonly section: string; readonly on: boolean; readonly locked: boolean }

/** The section pages in their order (the cover has no row). */
export function sectionRows(doc: Doc): SectionRow[] {
  const switchable = switchableSections(doc, giftsPlacement(doc)?.page.id);
  return doc.pages.filter((page) => page.kind === "section" && page.section !== undefined).map((page) => {
    const section = page.section ?? "";
    return { pageId: page.id, section, on: page.canvases.mobile.elements.some((element) => element.visible), locked: !switchable.includes(section) };
  });
}

/** Moves a section one place up (-1) or down (1). At either end nothing changes. */
export const moveSection = (section: string, by: -1 | 1): DocumentOp => (doc) => {
  const order = sectionRows(doc).map((row) => row.section);
  const at = order.indexOf(section);
  const to = at + by;
  if (at === -1 || to < 0 || to >= order.length) return doc;
  const next = [...order];
  [next[at], next[to]] = [next[to] as string, next[at] as string];
  return setSectionOrder(next)(doc);
};

/**
 * The section switch of one editing session. Switching a section off remembers what the host had hidden by hand inside it, so
 * switching it on again leaves those elements hidden (m2). The memory lives as long as the returned function.
 */
export function sectionSwitch(): (doc: Doc, section: string, on: boolean) => DocumentOp {
  const hiddenByHand = new Map<string, HiddenByHand>();
  return (doc, section, on) => {
    const currentlyOn = sectionRows(doc).find((row) => row.section === section)?.on ?? false;
    if (!on && currentlyOn) hiddenByHand.set(section, hiddenElements(doc, section));
    return setSectionVisible(section, on, on ? hiddenByHand.get(section) : undefined);
  };
}
