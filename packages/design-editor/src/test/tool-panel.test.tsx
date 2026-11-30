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
      fireEvent.click(screen.getByRole("button", { name: "Ver invitación" }));
      expect(sheet.hidden).toBe(true);
      // The canvas switch moves into the bar, icons only, and keeps its names.
      expect(within(screen.getByRole("banner")).getByRole("radio", { name: "Móvil" })).toBeTruthy();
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
    const same = fixture();
    expect(setBasicColour("light", "canvas", same.tokens.palettes.light.canvas)(same)).toBe(same);
  });
});

describe("saving and publishing are clear (M4, pass 3)", () => {
  it("«Publicar» sits in the bar, opens the publishing tool and steps aside while it is open; without versions there is none", () => {
    mount();
    const cta = within(screen.getByRole("banner")).getByRole("button", { name: "Publicar" });
    fireEvent.click(cta);
    expect(screen.getByRole("tab", { name: "Publicar" }).getAttribute("aria-selected")).toBe("true");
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

