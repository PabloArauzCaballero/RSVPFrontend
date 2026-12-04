import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t, VIEW } from "../../test/fixtures.js";
import { CelebrationRenderer, themeFromTemplate } from "../index.js";
import { coverTailRows } from "./render.js";
import type { DesignDocumentV2, DesignElement } from "./types.js";

const element = (id: string, block: string, y: number, h: number): DesignElement => ({ id, block, x: 0, y, w: 4, h, visible: true });
const blocks = new Map([["cover", { type: "cover" }], ["linea", { type: "illustration" }], ["foto", { type: "image" }], ["hueco", { type: "spacer" }], ["sello", { type: "monogram" }]]);

describe("V6 · no empty band under the cover's last element (the gap between the ornament and the section tabs)", () => {
  it("from the row where the last element starts, the cover's rows have no minimum; the rows above keep theirs", () => {
    // Minimalista: title in rows 0-7, the line drawing in rows 8-15 (64 px of rows for a 20 px drawing).
    expect(coverTailRows([element("a", "cover", 0, 8), element("b", "linea", 8, 8)], blocks, 8)).toBe("repeat(8, minmax(8px, auto)) repeat(8, minmax(0, auto))");
    // Two elements side by side at the end: the band starts where the lower one starts.
    expect(coverTailRows([element("a", "cover", 0, 8), element("b", "linea", 8, 8), element("c", "sello", 12, 4)], blocks, 8)).toBe("repeat(12, minmax(8px, auto)) repeat(4, minmax(0, auto))");
    // Everything starts on the first row: no row keeps a minimum.
    expect(coverTailRows([element("a", "cover", 0, 8)], blocks, 8)).toBe("repeat(8, minmax(0, auto))");
  });

  it("negative: a photo, a spacer or a player in those rows keeps the document's height, and an empty canvas says nothing", () => {
    expect(coverTailRows([element("a", "cover", 0, 8), element("b", "foto", 8, 20)], blocks, 8)).toBeUndefined();
    expect(coverTailRows([element("a", "cover", 0, 8), element("b", "hueco", 8, 6)], blocks, 8)).toBeUndefined();
    // A photo that ends above the band does not matter.
    expect(coverTailRows([element("a", "foto", 0, 8), element("b", "linea", 8, 8)], blocks, 8)).toBe("repeat(8, minmax(8px, auto)) repeat(8, minmax(0, auto))");
    expect(coverTailRows([], blocks, 8)).toBeUndefined();
  });

  it("the system templates draw it on the cover's phone canvas only: section pages and the free canvas keep their rows", () => {
    const minimal = JSON.parse(readFileSync(join(__dirname, "documents", "minimalista.json"), "utf8")) as { theme: DesignDocumentV2 };
    const theme = themeFromTemplate({ id: "t", name: "Minimalista", status: "PUBLISHED", version: 2, layout: "minimal", eventTypeTags: [], sectionOrder: ["story", "gifts", "rsvp"], theme: minimal.theme } as never, VIEW.enabledSections);
    const markup = renderToStaticMarkup(<CelebrationRenderer theme={theme} view={VIEW} gallery={[]} t={t} />);
    const canvases = [...markup.matchAll(/data-page-kind="(\w+)"[^]*?class="cdesign-canvas"[^>]*style="([^"]*)"/g)].map(([, kind, style]) => ({ kind, tail: /--cd-rows-m/.test(style ?? "") }));
    expect(canvases[0]).toEqual({ kind: "cover", tail: true });
    expect(canvases.slice(1).every((canvas) => !canvas.tail)).toBe(true);
    expect(markup).toContain("--cd-rows-m:repeat(8, minmax(8px, auto)) repeat(8, minmax(0, auto))");
  });
});
