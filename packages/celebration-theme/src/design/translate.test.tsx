import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GALLERY, NOW, t, VIEW } from "../../test/fixtures.js";
import { CelebrationRenderer, themeFromTemplate } from "../index.js";
import { designTemplate } from "./documents/index.js";
import { readDesign } from "./read.js";
import { blockText, blockTranslations, translatableBlocks } from "./translate.js";
import type { DesignBlock, DesignDocumentV2, DesignElement } from "./types.js";

/**
 * M7 · a guest who reads the invitation in another language sees the design's texts in that language. Before this lane the
 * renderer read `config.text` and `config.label` only, so a design in Spanish stayed in Spanish whatever the guest chose.
 */

const VIEW_SECTIONS = [...VIEW.enabledSections];
const template = designTemplate("marfil");
const base = readDesign(template.theme) as DesignDocumentV2;

const extraBlocks: DesignBlock[] = [
  { id: "b-title", type: "heading", config: { text: "Nuestra historia", level: 2 } },
  { id: "b-par", type: "text", config: { text: "Un día de sol en Sorata" } },
  { id: "b-quote", type: "quote", config: { text: "El amor todo lo puede" } },
  { id: "b-btn", type: "button", config: { label: "Ver el programa", style: "solid" } },
  { id: "b-reply", type: "rsvpCta", config: { label: "Confirma tu asistencia", style: "outline" } },
  { id: "b-hidden", type: "text", config: { text: "Texto sin colocar" } }
];
/** The design with four text blocks and a labelled reply button on the story page; the reply page's own button has a label too. */
function designWithTexts(): DesignDocumentV2 {
  const page = base.pages.find((item) => item.id === "page-story");
  const model = page?.canvases.mobile.elements[0];
  if (!page || !model) throw new Error("marfil has a story page");
  const element = (id: string, block: string, y: number, link?: DesignElement["link"]): DesignElement => ({ ...model, id: `el-${id}`, block, y, ...(link ? { link } : {}) });
  const extra = [element("title", "b-title", 0), element("par", "b-par", 1), element("quote", "b-quote", 2), element("btn", "b-btn", 3, { kind: "section", section: "schedule" }), element("reply", "b-reply", 4)];
  const pages = base.pages.map((item) => (item.id === page.id ? { ...item, canvases: { ...item.canvases, mobile: { ...item.canvases.mobile, elements: [...extra, ...item.canvases.mobile.elements.map((el) => ({ ...el, y: el.y + 10 }))] } } } : item));
  const blocks = [...base.blocks.map((block) => (block.id === "rsvp-cta" ? { ...block, config: { ...block.config, label: "Responde aquí" } } : block)), ...extraBlocks];
  return { ...base, pages, blocks };
}

const render = (content: Record<string, unknown>): string => {
  const design = designWithTexts();
  const theme = { ...themeFromTemplate(template, VIEW_SECTIONS), design };
  const view = { ...VIEW, enabledSections: VIEW_SECTIONS, locale: "en-US", content: { ...VIEW.content, ...content } };
  return renderToStaticMarkup(<CelebrationRenderer theme={theme} view={view} gallery={GALLERY} t={t} now={NOW} basePath="/c/ana-y-luis" rsvpHref="/rsvp/c-1" />);
};

describe("M7 · the design's texts in the guest's language", () => {
  it("draws the translation of every heading, text, quote, button and reply label that has one", () => {
    const html = render({ blocks: {
      "b-title": { text: "Our story" }, "b-par": { text: "A sunny day in Sorata" }, "b-quote": { text: "Love conquers all" },
      "b-btn": { label: "See the schedule" }, "b-reply": { label: "Confirm your attendance" }
    } });
    for (const english of ["Our story", "A sunny day in Sorata", "Love conquers all", "See the schedule", "Confirm your attendance"]) expect(html).toContain(english);
    for (const spanish of ["Nuestra historia", "Un día de sol en Sorata", "El amor todo lo puede", "Ver el programa", "Confirma tu asistencia"]) expect(html).not.toContain(spanish);
  });

  it("keeps the design's own text for a block without a translation, a blank one or a malformed one", () => {
    const html = render({ blocks: { "b-title": { text: "Our story" }, "b-par": { text: "   " }, "b-quote": "Love", "b-btn": { text: "wrong key" }, "deleted-block": { text: "Gone" } } });
    expect(html).toContain("Our story");
    for (const original of ["Un día de sol en Sorata", "El amor todo lo puede", "Ver el programa", "Confirma tu asistencia"]) expect(html).toContain(original);
    expect(html).not.toContain("Gone");
  });

  it("without any translation the page is exactly the design (the default language)", () => {
    expect(render({})).toBe(render({ blocks: {} }));
    expect(render({})).toContain("Nuestra historia");
  });
});

describe("M7 · what the translation editor lists", () => {
  it("lists the placed blocks with text in reading order, with the key that holds their text", () => {
    const list = translatableBlocks(designWithTexts());
    // Each with its type's limit in the design contract (heading 200, text 5000, quote 1000, button 60, rsvpCta 40).
    expect(list.map((item) => item.max)).toEqual([200, 5000, 1000, 60, 40]);
    expect(list.map((item) => [item.id, item.key, item.original])).toEqual([
      ["b-title", "text", "Nuestra historia"], ["b-par", "text", "Un día de sol en Sorata"], ["b-quote", "text", "El amor todo lo puede"],
      ["b-btn", "label", "Ver el programa"], ["b-reply", "label", "Confirma tu asistencia"]
    ]);
  });

  it("leaves out the reply and gifts buttons that use the default label and the blocks placed nowhere", () => {
    const ids = translatableBlocks(base).map((item) => item.id);
    expect(ids).toEqual([]);
    // b-hidden is placed nowhere; rsvp-cta has a label but sits on the reply page, where the actions block replaces it.
    expect(translatableBlocks(designWithTexts()).some((item) => ["b-hidden", "gifts-cta", "rsvp-cta"].includes(item.id))).toBe(false);
  });

  it("reads overrides leniently and never takes an inherited key for a block id", () => {
    const translations = blockTranslations({ blocks: { constructor: { text: "x" }, "b-a": { label: " " }, "b-b": { text: "Hi", label: "Go", alt: "no" } } });
    expect(translations).toEqual({ constructor: { text: "x" }, "b-b": { text: "Hi", label: "Go" } });
    expect(blockText({ id: "toString", type: "text", config: { text: "Hola" } }, "text", blockTranslations({}))).toBe("Hola");
  });
});
