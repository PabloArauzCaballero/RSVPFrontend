import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { design } from "@rsvp/celebration-theme";
import { createTranslator } from "@rsvp/i18n";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setBasicColour } from "../model/ops.js";
import { EditorShell } from "../ui/editor-shell.js";
import { fixture } from "./fixture.js";
import { openTool } from "./tools.js";

const t = createTranslator("es-BO");
afterEach(() => { cleanup(); vi.useRealTimers(); });

type ShellProps = Parameters<typeof EditorShell>[0];
function mount(extra: Partial<ShellProps> = {}) {
  const saveDraft = vi.fn(async (_id: string, version: number, _doc: design.DesignDocumentV2) => ({ draftVersion: version + 1 }));
  render(<EditorShell design={{ id: "d1", name: "Ana y Luis", draftVersion: 1, document: fixture() }} gateway={{ saveDraft }} versions={{ list: async () => ({ items: [], nextBefore: null }), publish: vi.fn(), restore: vi.fn() }} t={t} debounceMs={20} {...extra} />);
  return saveDraft;
}
function asPhone(): () => void {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  return () => { window.matchMedia = original; };
}
const TOOL_NAMES = ["Plantilla", "Colores", "Letras", "Fotos", "Textos", "Secciones", "Estilo", "Publicar"];

describe("Basic level as tools beside the invitation (M4)", () => {
  it("groups the controls in named tools; only the open tool's controls are on screen, and the invitation stays", () => {
    mount({ preview: () => <p>invitación real</p> });
    const tablist = screen.getByRole("tablist", { name: "Herramientas de diseño" });
    expect(within(tablist).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(TOOL_NAMES);
    // Wide: the first tool is open, and nothing of the others is in the accessibility tree.
    expect(screen.getByRole("tab", { name: "Plantilla" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("group", { name: "Modo claro" })).toBeNull();
    openTool("Colores");
    expect(screen.getByRole("group", { name: "Modo claro" })).toBeTruthy();
    expect(screen.getByRole("tabpanel", { name: "Colores" })).toBeTruthy();
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByText("invitación real")).toBeTruthy();
  });

  it("follows the tabs pattern on the keyboard: one tab stop, arrows move and open, Home and End jump", () => {
    mount();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1]);
    tabs[0]?.focus();
    fireEvent.keyDown(tabs[0] as HTMLElement, { key: "ArrowRight" });
    expect(tabs[1]?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs[1]);
    fireEvent.keyDown(tabs[1] as HTMLElement, { key: "End" });
    expect(tabs[7]?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tabs[7] as HTMLElement, { key: "ArrowRight" });
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tabs[0] as HTMLElement, { key: "ArrowLeft" });
    expect(tabs[7]?.getAttribute("aria-selected")).toBe("true");
    const panel = screen.getByRole("tabpanel");
    expect(panel.getAttribute("aria-labelledby")).toBe(tabs[7]?.id);
  });

  it("without publishing there is no «Publicar» tool", () => {
    render(<EditorShell design={{ id: "d1", name: "Ana y Luis", draftVersion: 1, document: fixture() }} gateway={{ saveDraft: vi.fn() }} t={t} />);
    expect(screen.queryByRole("tab", { name: "Publicar" })).toBeNull();
  });

  it("on a phone the sheet starts folded; a tool opens it, the same tool or «Ver invitación» folds it again", () => {
    const restore = asPhone();
    try {
      mount();
      const sheet = document.querySelector(".de-sheet") as HTMLElement;
      expect(sheet.hidden).toBe(true);
      fireEvent.click(screen.getByRole("tab", { name: "Colores" }));
      expect(sheet.hidden).toBe(false);
      expect(sheet.querySelector(".de-sheet-title")?.textContent).toBe("Colores");
      expect(screen.getAllByRole("heading", { name: "Colores", level: 2 })).toHaveLength(1);
      fireEvent.click(screen.getByRole("tab", { name: "Colores" }));
      expect(sheet.hidden).toBe(true);
      fireEvent.click(screen.getByRole("tab", { name: "Letras" }));
      screen.getByRole("button", { name: "Ver invitación" }).focus();
      fireEvent.click(screen.getByRole("button", { name: "Ver invitación" }));
      expect(sheet.hidden).toBe(true);
      // Folding hides the button: the focus goes back to the tool's tab.
      expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Letras" }));
      // M6: the bar is one line (saving, undo, redo, «Publicar»); the canvas switch moves into «Estilo» and keeps its names.
      expect(within(screen.getByRole("banner")).queryByRole("radio", { name: "Móvil" })).toBeNull();
      fireEvent.click(screen.getByRole("tab", { name: "Estilo" }));
      expect(within(screen.getByRole("tabpanel", { name: "Estilo" })).getByRole("radio", { name: "Móvil" })).toBeTruthy();
      expect(within(screen.getByRole("tabpanel", { name: "Estilo" })).getByRole("radio", { name: "Escritorio" })).toBeTruthy();
    } finally { restore(); }
  });

  it("M6 · on a phone the bottom bar has the seven tools, each with its mark and whole name; «Publicar» is the bar's button and opens a named panel", () => {
    const restore = asPhone();
    try {
      mount();
      const tabs = within(screen.getByRole("tablist", { name: "Herramientas de diseño" })).getAllByRole("tab");
      expect(tabs.map((tab) => tab.textContent)).toEqual(TOOL_NAMES.slice(0, 7));
      expect(tabs.every((tab) => tab.querySelector("svg[aria-hidden='true']") !== null)).toBe(true);
      expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1]);
      fireEvent.keyDown(tabs[0] as HTMLElement, { key: "End" });
      expect(tabs[6]?.getAttribute("aria-selected")).toBe("true");
      fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Publicar" }));
      const panel = screen.getByRole("region", { name: "Publicar" });
      expect(panel.hidden).toBe(false);
      expect(tabs.every((tab) => tab.getAttribute("aria-selected") === "false")).toBe(true);
      // One «Publicar» button on screen: the panel's own (the bar's steps aside while it is open).
      expect(screen.getAllByRole("button", { name: "Publicar" })).toHaveLength(1);
      expect(within(panel).getByRole("button", { name: "Publicar" })).toBeTruthy();
    } finally { restore(); }
  });

  it("M6 · the sheet has a handle: a tap or the arrows change its height (half, low), further down it folds; Escape folds it from inside", () => {
    const restore = asPhone();
    try {
      mount();
      fireEvent.click(screen.getByRole("tab", { name: "Colores" }));
      const sheet = document.querySelector(".de-sheet") as HTMLElement;
      const handle = screen.getByRole("button", { name: "Cambiar el alto de la hoja" });
      expect(sheet.dataset["size"]).toBe("half");
      fireEvent.click(handle);
      expect(sheet.dataset["size"]).toBe("low");
      fireEvent.keyDown(handle, { key: "ArrowUp" });
      expect(sheet.dataset["size"]).toBe("half");
      fireEvent.keyDown(handle, { key: "ArrowDown" });
      expect(sheet.dataset["size"]).toBe("low");
      fireEvent.keyDown(handle, { key: "ArrowDown" });
      expect(sheet.hidden).toBe(true);
      expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Colores" }));
      // The height is kept from one tool to the next; Escape inside the sheet folds it and gives the focus back to the tab.
      fireEvent.click(screen.getByRole("tab", { name: "Letras" }));
      expect(sheet.dataset["size"]).toBe("low");
      fireEvent.keyDown(screen.getByRole("tabpanel", { name: "Letras" }), { key: "Escape" });
      expect(sheet.hidden).toBe(true);
      expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Letras" }));
    } finally { restore(); }
  });

  it("M6 · a drag of the handle moves the sheet with the finger and settles: down shrinks it, a short move is not a drag", () => {
    const restore = asPhone();
    try {
      mount();
      fireEvent.click(screen.getByRole("tab", { name: "Textos" }));
      const sheet = document.querySelector(".de-sheet") as HTMLElement;
      const head = sheet.querySelector(".de-sheet-head") as HTMLElement;
      const pointer = (type: string, y: number): void => { fireEvent(head, Object.assign(new Event(type, { bubbles: true }), { pointerId: 1, clientY: y })); };
      pointer("pointerdown", 100); pointer("pointermove", 103); pointer("pointerup", 103);
      expect(sheet.dataset["size"]).toBe("half");
      pointer("pointerdown", 100); pointer("pointermove", 160);
      expect(sheet.style.transform).toBe("translateY(60px)");
      pointer("pointerup", 160);
      expect(sheet.style.transform).toBe("");
      expect(sheet.dataset["size"]).toBe("low");
    } finally { restore(); }
  });

  it("M6 · on a phone the bar says the saving state in a word, and the whole sentence to a screen reader", () => {
    const restore = asPhone();
    try {
      mount();
      const status = screen.getByTestId("save-status");
      expect(status.querySelector("[aria-hidden='true']:not(svg)")?.textContent).toBe("Guardado");
      expect(status.querySelector(".de-sr")?.textContent).toBe("Borrador guardado.");
    } finally { restore(); }
  });

  it("keeps what is being typed when the host goes to another tool and back", () => {
    mount();
    openTool("Textos");
    const box = screen.getAllByRole("textbox")[0] as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "Gracias por venir" } });
    openTool("Colores");
    openTool("Textos");
    expect((screen.getAllByRole("textbox")[0] as HTMLTextAreaElement).value).toBe("Gracias por venir");
  });

  it("says in words that a switched-off section is hidden, not only with the checkbox", () => {
    mount();
    openTool("Secciones");
    expect(screen.queryByText("oculto")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /Preguntas frecuentes/ }));
    expect(within(screen.getByRole("checkbox", { name: /Preguntas frecuentes/ }).closest("li") as HTMLElement).getByText("oculto")).toBeTruthy();
  });

  it("puts «Volver» in the bar, named, when the host gives a way back", () => {
    const onBack = vi.fn();
    mount({ onBack, backLabel: "Volver a mi invitación" });
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Volver a mi invitación" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    cleanup();
    mount();
    expect(screen.queryByTestId("design-back")).toBeNull();
  });
});

describe("the accent is the colour of the buttons too", () => {
  it("changing «Acento» repaints the fill of the buttons and keeps their ink readable", async () => {
    vi.useFakeTimers();
    const saveDraft = mount();
    openTool("Colores");
    fireEvent.change(within(screen.getByRole("group", { name: "Modo claro" })).getByLabelText("Acento"), { target: { value: "#1f3a5f" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    const sent = saveDraft.mock.calls.at(-1)?.[2] as design.DesignDocumentV2;
    expect(sent.tokens.palettes.light.accent).toBe("#1F3A5F");
    expect(sent.tokens.palettes.light.accentFill).toBe("#1F3A5F");
    expect(design.contrastRatio(sent.tokens.palettes.light.onAccent, sent.tokens.palettes.light.accentFill)).toBeGreaterThanOrEqual(4.5);
  });

  it("a light fill gets dark ink; other roles keep the fill and only re-check the ink", () => {
    const doc = setBasicColour("light", "accent", "#F4E3B0")(fixture());
    expect(design.contrastRatio(doc.tokens.palettes.light.onAccent, "#F4E3B0")).toBeGreaterThanOrEqual(4.5);
    const before = fixture().tokens.palettes.light;
    const surface = setBasicColour("light", "surface", "#FAFAFA")(fixture()).tokens.palettes.light;
    expect(surface.accentFill).toBe(before.accentFill);
    expect(surface.surface).toBe("#FAFAFA");
    expect(setBasicColour("light", "accent", "nope")(fixture())).toEqual(fixture());
    // The dark fill derived from the template's accent follows the dark accent too.
    const dark = setBasicColour("dark", "accent", "#E0B0C0")(fixture()).tokens.palettes.dark;
    expect(dark.accentFill).toBe("#E0B0C0");
    const same = fixture();
    expect(setBasicColour("light", "canvas", same.tokens.palettes.light.canvas)(same)).toBe(same);
  });
});

describe("colours the host did not touch stay as they are (review of #262)", () => {
  const custom = (): design.DesignDocumentV2 => {
    const doc = fixture();
    const light = doc.tokens.palettes.light;
    // The host took the contrast suggestion for the ink on the buttons: a cream that still reads on the fill.
    const ink = design.nearestPassing("#F3E9D2", light.accentFill);
    return { ...doc, tokens: { ...doc.tokens, palettes: { ...doc.tokens.palettes, light: { ...light, onAccent: ink } } } };
  };

  it("an ink the host chose survives a change of another colour while it still reads", () => {
    const doc = custom();
    const after = setBasicColour("light", "muted", "#4A4A4A")(doc).tokens.palettes.light;
    expect(after.onAccent).toBe(doc.tokens.palettes.light.onAccent);
    expect(after.accentFill).toBe(doc.tokens.palettes.light.accentFill);
  });

  it("a fill the host set apart from the accent is kept when the accent changes", () => {
    const doc = fixture();
    const own = { ...doc, tokens: { ...doc.tokens, palettes: { ...doc.tokens.palettes, light: { ...doc.tokens.palettes.light, accentFill: "#22313F", onAccent: "#FFFFFF" } } } };
    const after = setBasicColour("light", "accent", "#7A2E46")(own).tokens.palettes.light;
    expect(after.accent).toBe("#7A2E46");
    expect(after.accentFill).toBe("#22313F");
    expect(after.onAccent).toBe("#FFFFFF");
  });

  it("the ink is chosen again only when the fill changes or it stops reading", () => {
    const doc = custom();
    const recoloured = setBasicColour("light", "accent", "#F4E3B0")(doc).tokens.palettes.light;
    expect(design.contrastRatio(recoloured.onAccent, recoloured.accentFill)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("saving and publishing are clear (M4, pass 3)", () => {
  it("«Publicar» sits in the bar, opens the publishing tool and steps aside while it is open; without versions there is none", () => {
    mount();
    const cta = within(screen.getByRole("banner")).getByRole("button", { name: "Publicar" });
    cta.focus();
    fireEvent.click(cta);
    expect(screen.getByRole("tab", { name: "Publicar" }).getAttribute("aria-selected")).toBe("true");
    // The button that was pressed is gone: the focus lands in the publishing tool, not on the page.
    expect(document.activeElement).toBe(screen.getByRole("tabpanel", { name: "Publicar" }));
    expect(screen.getAllByRole("button", { name: "Publicar" })).toHaveLength(1);
    expect(within(screen.getByRole("tabpanel")).getByRole("button", { name: "Publicar" })).toBeTruthy();
    cleanup();
    render(<EditorShell design={{ id: "d1", name: "Ana y Luis", draftVersion: 1, document: fixture() }} gateway={{ saveDraft: vi.fn() }} t={t} />);
    expect(screen.queryByTestId("open-publish")).toBeNull();
  });

  it("undo and redo name their keyboard shortcuts", () => {
    mount();
    expect(screen.getByRole("button", { name: "Deshacer" }).getAttribute("aria-keyshortcuts")).toContain("Control+Z");
    expect(screen.getByRole("button", { name: "Rehacer" }).getAttribute("aria-keyshortcuts")).toContain("Control+Shift+Z");
  });

  it("the entrance of every page folds under one line that says how many are on", () => {
    mount();
    openTool("Estilo");
    const fold = screen.getByTestId("animations-fold") as HTMLDetailsElement;
    expect(fold.open).toBe(false);
    expect(fold.querySelector("summary")?.textContent).toBe("Animaciones de entrada (0 activas)");
    fireEvent.change(screen.getByRole("combobox", { name: "Animación de Portada" }), { target: { value: "aparecer" } });
    expect(fold.querySelector("summary")?.textContent).toBe("Animaciones de entrada (1 activa)");
  });
});


describe("a saved v2 design opens and saves as it was (review of #262)", () => {
  it("opening writes nothing, and an edit undone saves the very document that was opened", async () => {
    vi.useFakeTimers();
    const original = fixture();
    const saveDraft = vi.fn(async (_id: string, version: number, _doc: design.DesignDocumentV2) => ({ draftVersion: version + 1 }));
    render(<EditorShell design={{ id: "d1", name: "Ana y Luis", draftVersion: 1, document: fixture() }} gateway={{ saveDraft }} t={t} debounceMs={20} eventTags={["wedding"]} identity={{ title: "Ana y Luis" }} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(saveDraft).not.toHaveBeenCalled();
    openTool("Colores");
    fireEvent.click(screen.getByRole("button", { name: "Usar la paleta Salvia" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(saveDraft.mock.calls.at(-1)?.[2]).toEqual(original);
  });
});

describe("a failed save is readable on a phone (review of #262)", () => {
  it("shows the whole sentence in a strip with «Reintentar ahora», which sends the draft again", async () => {
    vi.useFakeTimers();
    const restore = asPhone();
    try {
      const saveDraft = vi.fn(async () => { throw new TypeError("offline"); });
      render(<EditorShell design={{ id: "d1", name: "Ana y Luis", draftVersion: 1, document: fixture() }} gateway={{ saveDraft }} t={t} debounceMs={20} />);
      fireEvent.click(screen.getByRole("tab", { name: "Colores" }));
      fireEvent.change(within(screen.getByRole("group", { name: "Modo claro" })).getByLabelText("Acento"), { target: { value: "#123456" } });
      await act(async () => { await vi.advanceTimersByTimeAsync(30); });
      const strip = screen.getByTestId("save-strip");
      expect(strip.textContent).toContain("No pudimos guardar. Reintentamos en 2 s; tus cambios siguen aquí.");
      expect(screen.getByTestId("save-status").getAttribute("data-kind")).toBe("retrying");
      const calls = saveDraft.mock.calls.length;
      await act(async () => { fireEvent.click(within(strip).getByRole("button", { name: "Reintentar ahora" })); });
      expect(saveDraft.mock.calls.length).toBe(calls + 1);
    } finally { restore(); }
  });
});
