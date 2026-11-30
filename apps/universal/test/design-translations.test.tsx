import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { design } from "@rsvp/celebration-theme/model";
import { designTemplate } from "@rsvp/celebration-theme/design-documents";
import { DevicePreviewScreen } from "../src/host/device-preview";
import { TranslationEditorScreen } from "../src/host/translation-editor";
import { saveProblem } from "../src/host/save-problems";
import { toApiError } from "@rsvp/api-client";
import { baseHandlers, CELEBRATION, fakeClient, HttpFailure, renderApp, TEMPLATES } from "./support";
import { previewSeenBy } from "./preview-frame";

/**
 * M7 · «no está funcionando lo de traducción»: in an invitation with a design, most text comes from the design's blocks, and the
 * language screen offered none of them. Since L7 the server translates them (L3); «Corregir traducción» lets the host correct every
 * heading, text and button of the design next to its original, and the correction travels with the others (PATCH translations[locale].blocks).
 */

const navigate = vi.fn();
const base = design.readDesign(designTemplate("marfil").theme) as design.DesignDocumentV2;
const story = base.pages.find((page) => page.id === "page-story");
const model = story?.canvases.mobile.elements[0];
if (!story || !model) throw new Error("marfil has a story page");
/** marfil with a heading, a paragraph and a button on its story page. */
const document: design.DesignDocumentV2 = {
  ...base,
  blocks: [...base.blocks,
    { id: "b-hero", type: "heading", config: { text: "Bienvenidos a nuestra boda", level: 2 } },
    { id: "b-par", type: "text", config: { text: "Un día de sol en Sorata" } },
    { id: "b-btn", type: "button", config: { label: "Ver el programa", style: "solid" } }],
  pages: base.pages.map((page) => (page.id === story.id ? { ...page, canvases: { ...page.canvases, mobile: { ...page.canvases.mobile, elements: [
    { ...model, id: "el-hero", block: "b-hero", y: 0 }, { ...model, id: "el-par", block: "b-par", y: 1 }, { ...model, id: "el-btn", block: "b-btn", y: 2, link: { kind: "section", section: "schedule" } },
    ...page.canvases.mobile.elements.map((element) => ({ ...element, y: element.y + 10 }))] } } } : page))
};
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: "c-1", name: "Diseño", draftVersion: 2, publishedVersion: 1, hasUnpublishedChanges: false, document, createdAt: "2026-11-24T00:00:00Z", updatedAt: "2026-11-24T00:00:00Z" };
const field = (label: string): HTMLInputElement => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string): void => { fireEvent.change(field(label), { target: { value } }); };
/** L7: hand corrections are one tap away from each language, not the screen itself. */
const correct = async (locale: string): Promise<void> => { fireEvent.click(await screen.findByTestId(`translation-correct-${locale}`)); };
const patchBody = (calls: readonly { readonly method: string; readonly body: unknown }[]): unknown => calls.find((call) => call.method === "PATCH")?.body;

describe("M7 · «Corregir traducción» covers the texts of the design", () => {
  it("lists each heading, text and button of the design next to its original and saves them by block id with the other texts", async () => {
    const stored = { ...CELEBRATION, translations: { "en-US": { title: "Ana & Luis", blocks: { "gone-block": { text: "Kept" } } } } };
    const { client, calls } = fakeClient({ ...baseHandlers(stored), "GET /media/celebrations/c-1/design": () => record, "PATCH /celebrations/c-1": () => stored });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await correct("en-US");
    expect(await screen.findByText("Textos del diseño")).toBeTruthy();
    expect(screen.getByText("Original: Bienvenidos a nuestra boda")).toBeTruthy();
    expect(screen.getByText("Original: Un día de sol en Sorata")).toBeTruthy();
    expect(screen.getByText("Original: Ver el programa")).toBeTruthy();
    expect(screen.getByText("1 de 5 textos corregidos a mano")).toBeTruthy();
    type("Título 1", "Welcome to our wedding");
    type("Botón 1", "See the schedule");
    type("Texto 1", "   ");
    expect(screen.getByText("3 de 5 textos corregidos a mano")).toBeTruthy();
    fireEvent.click(screen.getByTestId("save-translation"));
    await waitFor(() => expect(patchBody(calls)).toEqual({ translations: { "en-US": {
      title: "Ana & Luis",
      // A blank text is no translation (the page keeps the original); an id the draft no longer has is kept, the page ignores it.
      blocks: { "gone-block": { text: "Kept" }, "b-hero": { text: "Welcome to our wedding" }, "b-btn": { label: "See the schedule" } }
    } } }));
  });

  it("refuses to save a label or a heading longer than its block type allows and says by how much", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/design": () => record, "PATCH /celebrations/c-1": () => CELEBRATION });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await correct("en-US");
    await screen.findByText("Textos del diseño");
    type("Botón 1", "x".repeat(61));
    expect(screen.getByText("Quita 1 carácter: el máximo es 60.")).toBeTruthy();
    // The heading's own limit (200 in the design contract), not the 5000 the service accepts for any block.
    type("Botón 1", "See the schedule");
    type("Título 1", "x".repeat(202));
    expect(screen.getByText("Quita 2 caracteres: el máximo es 200.")).toBeTruthy();
    fireEvent.click(screen.getByTestId("save-translation"));
    expect(patchBody(calls)).toBeUndefined();
  });

  it("without a design nothing about it is shown; a design that fails to load says so and the rest still saves", async () => {
    const stored = { ...CELEBRATION, translations: { "en-US": { blocks: { "b-hero": { text: "Welcome" } } } } };
    let failing = true;
    const { client, calls } = fakeClient({ ...baseHandlers(stored), "GET /media/celebrations/c-1/design": () => (failing ? new HttpFailure(503) : record), "PATCH /celebrations/c-1": () => stored });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await correct("en-US");
    expect(await screen.findByText(/No pudimos cargar los textos del diseño/)).toBeTruthy();
    type("Nombre", "Ana & Luis");
    fireEvent.click(screen.getByTestId("save-translation"));
    await waitFor(() => expect(patchBody(calls)).toEqual({ translations: { "en-US": { blocks: { "b-hero": { text: "Welcome" } }, title: "Ana & Luis" } } }));
    failing = false;
    fireEvent.click(screen.getByTestId("translation-design-retry"));
    expect(await screen.findByText("Original: Bienvenidos a nuestra boda")).toBeTruthy();
    expect(field("Título 1").value).toBe("Welcome");
  });

  it("the design texts come first, and a design with unpublished changes says guests see the translations once it is published", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/design": () => ({ ...record, hasUnpublishedChanges: true }) });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await correct("en-US");
    const section = await screen.findByTestId("translation-design-texts");
    expect(section.compareDocumentPosition(field("Nombre")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText(/Tu diseño tiene cambios sin publicar/)).toBeTruthy();
  });

  it("a refusal of the server (422 INVALID_BLOCK_TRANSLATION) is told in the host's words, on the languages part", () => {
    const problem = saveProblem(toApiError(422, "test", { title: "x", status: 422, code: "INVALID_BLOCK_TRANSLATION", field: "translations.en-US.blocks.b-hero.text" }));
    expect(problem).toEqual({ key: "host.errors.save.INVALID_BLOCK_TRANSLATION", section: "languages", field: null });
  });

  it("an invitation without a design shows only the content fields", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/design": () => new HttpFailure(404) });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await correct("en-US");
    expect(await screen.findByText("Original: Ana y Luis")).toBeTruthy();
    expect(screen.queryByText("Textos del diseño")).toBeNull();
  });
});

describe("M7 · the app's preview hands the page the design texts of the language shown", () => {
  const translated = { ...CELEBRATION, translations: { "en-US": { blocks: { "b-hero": { text: "Welcome to our wedding" } } } } };
  const handlers = { ...baseHandlers(translated), "GET /media/celebrations/c-1/design": () => record, "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "GET /media/templates/t-classic": () => TEMPLATES[0] };

  it("in English the page receives the translation of the block", async () => {
    const { client } = fakeClient(handlers);
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client, undefined, "en-US");
    await screen.findByTestId("preview-mobile");
    await waitFor(() => expect(previewSeenBy("preview-frame-mobile")).toContain("Welcome to our wedding"));
  });

  it("in the default language it receives none and the design keeps its own text", async () => {
    const { client } = fakeClient(handlers);
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("preview-mobile");
    await waitFor(() => expect(previewSeenBy("preview-frame-mobile")).toContain("Bienvenidos a nuestra boda"));
    expect(previewSeenBy("preview-frame-mobile")).not.toContain("Welcome to our wedding");
  });
});
