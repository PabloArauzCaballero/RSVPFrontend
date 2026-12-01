import type { DesignBlock, DesignCanvas, DesignDocumentV2, DesignPage } from "./types.js";

/**
 * M7 · the texts of a design in another language (Celebration contract 1.13.0).
 *
 * The design (Template/Media) holds the texts in the celebration's default language. A translation carries, by block id,
 * the text of a heading, text or quote block and the label of a button, reply or gifts block:
 * `translations['en-US'].blocks = { 'b-hero': { text: 'Welcome' } }`. The public view and the app's preview overlay the
 * translation of the language shown on `content`, so the renderer reads `content.blocks` and keeps the design's own text
 * for any block without an override. An id the design no longer has is simply never asked for.
 */

export const BLOCK_TRANSLATIONS_KEY = "blocks";
export type BlockTextKey = "text" | "label";
export interface BlockTranslation { readonly text?: string; readonly label?: string }
export type BlockTranslations = Readonly<Record<string, BlockTranslation>>;
/** The largest text and label of any block: what the Celebration service enforces, since it does not know the block's type (1.13.1).
 *  Documentation of the server's ceiling only: an editor limits a translation with the block type's own `max` (`translatableBlocks`). */
export const BLOCK_TEXT_LIMITS: Readonly<Record<BlockTextKey, number>> = { text: 5000, label: 60 };

/** Which text of a block can be translated (the one the renderer draws from its config) and its limit in the Template/Media
 *  contract for that type: a translation never holds more than the original could. Known limit: a quote's `author` (120) has no
 *  translation in the contract (DesignBlockTranslation holds `text` and `label` only); it is usually a name, but «Proverbio aymara»
 *  reads in the original in every language. */
const TRANSLATABLE: Readonly<Record<string, { readonly key: BlockTextKey; readonly max: number }>> = {
  heading: { key: "text", max: 200 }, text: { key: "text", max: 5000 }, quote: { key: "text", max: 1000 },
  button: { key: "label", max: 60 }, rsvpCta: { key: "label", max: 40 }, giftsCta: { key: "label", max: 40 }
};

type Unknown = Readonly<Record<string, unknown>>;
const isRecord = (value: unknown): value is Unknown => typeof value === "object" && value !== null && !Array.isArray(value);
const filled = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value : undefined);
/** The design's own text exactly as the renderer always read it (any non-empty string). */
const own = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined);

/** The overrides of the language shown, read leniently: anything malformed counts as no override. */
export function blockTranslations(content: Unknown): BlockTranslations {
  const blocks = content[BLOCK_TRANSLATIONS_KEY];
  if (!isRecord(blocks)) return {};
  const entries = Object.entries(blocks).flatMap(([id, value]): [string, BlockTranslation][] => {
    if (!isRecord(value)) return [];
    const text = filled(value["text"]);
    const label = filled(value["label"]);
    return text || label ? [[id, { ...(text ? { text } : {}), ...(label ? { label } : {}) }]] : [];
  });
  return Object.fromEntries(entries);
}

/** The text a block shows in the language of `content`: its translation when there is one, otherwise the design's own. */
export function blockText(block: DesignBlock, key: BlockTextKey, translations: BlockTranslations): string | undefined {
  return (Object.hasOwn(translations, block.id) ? translations[block.id]?.[key] : undefined) ?? own(block.config[key]);
}

export interface TranslatableBlock {
  readonly id: string;
  readonly type: string;
  readonly key: BlockTextKey;
  /** The design's text, in the default language. */
  readonly original: string;
  /** The longest translation the block takes: its type's limit in the design contract. */
  readonly max: number;
}

const placed = (canvas: DesignCanvas | undefined): string[] =>
  [...(canvas?.elements ?? [])].filter((element) => element.visible).sort((a, b) => a.y - b.y || a.x - b.x).map((element) => element.block);
/** The reply and gifts buttons of the reply page are replaced by the one actions block (decision 8), with its default labels. */
const ACTION_BUTTONS: ReadonlySet<string> = new Set(["rsvpCta", "giftsCta"]);
const isReplyPage = (page: DesignPage): boolean => page.kind === "section" && page.section === "rsvp";

/**
 * The blocks of a design whose text a guest sees, in reading order (page by page, top to bottom on the phone, then what only
 * the wide screen shows). A block without a placed element, a reply or gifts button without its own label (its default
 * label already follows the guest's language) and the reply page's own buttons (the actions block replaces them) have
 * nothing to translate.
 */
export function translatableBlocks(document: Pick<DesignDocumentV2, "pages" | "blocks">): TranslatableBlock[] {
  const byId = new Map(document.blocks.map((block) => [block.id, block]));
  const order = [...new Set(document.pages.flatMap((page) => [...placed(page.canvases.mobile), ...placed(page.canvases.desktop)]
    .filter((id) => !(isReplyPage(page) && ACTION_BUTTONS.has(byId.get(id)?.type ?? "")))))];
  return order.flatMap((id): TranslatableBlock[] => {
    const block = byId.get(id);
    const rule = block && Object.hasOwn(TRANSLATABLE, block.type) ? TRANSLATABLE[block.type] : undefined;
    const original = block && rule ? filled(block.config[rule.key]) : undefined;
    return block && rule && original ? [{ id, type: block.type, key: rule.key, original, max: rule.max }] : [];
  });
}
