import { design } from "@rsvp/celebration-theme";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createTranslator } from "@rsvp/i18n";
import { afterEach, describe, expect, it } from "vitest";
import { EditorShell } from "../ui/editor-shell.js";
import { FONT_PAIRS } from "../model/basic.js";
import { openTool } from "./tools.js";
import { applyPalettes } from "../model/ops.js";
import { matchingPalette, PALETTE_TAGS, suggestedPalettes } from "../model/palettes.js";
import { fixture } from "./fixture.js";

describe("palettes suggested by event type (M4)", () => {
  it("every suggested palette passes the P19 contrast check in light and in dark", () => {
    for (const tag of PALETTE_TAGS) {
      for (const option of suggestedPalettes([tag])) {
        expect(design.contrastWarnings({ tokens: { ...fixture().tokens, palettes: option.palettes } }), `${tag}/${option.id}`).toEqual([]);
      }
    }
  });

  it("offers four per known tag, picks the first tag it knows, and falls back to a default set", () => {
    expect(suggestedPalettes(["corporate"]).map((option) => option.id)).toEqual(["grafito", "marino", "petroleo", "terracota"]);
    expect(suggestedPalettes(["unknown", "birthday"])[0]?.id).toBe("confeti");
    expect(suggestedPalettes([])).toHaveLength(4);
    expect(suggestedPalettes(["nothing"])).toBe(suggestedPalettes([]));
  });

  it("applies the light and dark palettes in one step and recognises the one in use", () => {
    const option = suggestedPalettes(["wedding"])[1]!;
    const doc = applyPalettes(option.palettes)(fixture());
    expect(doc.tokens.palettes).toEqual(option.palettes);
    expect(matchingPalette(doc, suggestedPalettes(["wedding"]))).toBe(option.id);
    expect(matchingPalette(fixture(), suggestedPalettes(["corporate"]))).toBeNull();
    expect(applyPalettes(option.palettes)(doc)).toBe(doc);
  });
});

describe("palette, template and font cards in the tools (M4)", () => {
  afterEach(cleanup);
  const mount = (extra: Partial<Parameters<typeof EditorShell>[0]> = {}) => render(<EditorShell design={{ id: "d1", name: "Ana y Luis", draftVersion: 1, document: fixture() }} gateway={{ saveDraft: async (_id, version) => ({ draftVersion: version + 1 }) }} t={createTranslator("es-BO")} {...extra} />);

  it("suggests the palettes of the event type; one tap sets light and dark together and is one undo step", () => {
    mount({ eventTags: ["corporate"] });
    openTool("Colores");
    expect(screen.getAllByRole("button", { name: /^Usar la paleta / }).map((button) => button.getAttribute("data-palette"))).toEqual(["grafito", "marino", "petroleo", "terracota"]);
    fireEvent.click(screen.getByRole("button", { name: "Usar la paleta Marino" }));
    expect(screen.getByRole("button", { name: "Marino, la paleta en uso" }).getAttribute("aria-current")).toBe("true");
    const marino = suggestedPalettes(["corporate"])[1]!.palettes;
    expect((within(screen.getByRole("group", { name: "Modo claro" })).getByLabelText("Acento") as HTMLInputElement).value).toBe(marino.light.accent.toLowerCase());
    expect((within(screen.getByRole("group", { name: "Modo oscuro" })).getByLabelText("Fondo") as HTMLInputElement).value).toBe(marino.dark.canvas.toLowerCase());
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    expect(screen.queryByRole("button", { name: "Marino, la paleta en uso" })).toBeNull();
    expect((screen.getByRole("button", { name: "Deshacer" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("draws each template card with the host's own title and date, not a sample couple", async () => {
    const templates = { list: async () => [{ id: "t-min", name: "Minimalista", document: fixture("minimalista") }] };
    mount({ templates, identity: { title: "Ana y Luis", subtitle: "19 de diciembre de 2026" } });
    const card = await screen.findByRole("button", { name: "Usar la plantilla Minimalista" });
    expect(card.textContent).toContain("Ana y Luis");
    expect(card.textContent).toContain("19 de diciembre de 2026");
    const mini = card.querySelector(".de-mini") as HTMLElement;
    expect(mini.getAttribute("aria-hidden")).toBe("true");
    expect(mini.style.getPropertyValue("--mi-canvas")).toBe(fixture("minimalista").tokens.palettes.light.canvas);
  });

  it("font pairings come from the catalogue and set heading and body in one step", () => {
    for (const pair of FONT_PAIRS) {
      expect(design.familyById(pair.heading), pair.heading).toBeTruthy();
      expect(design.familyById(pair.body), pair.body).toBeTruthy();
      expect(design.familyById(pair.body)?.category, pair.body).not.toBe("script");
    }
    mount();
    openTool("Letras");
    fireEvent.click(screen.getByRole("button", { name: /^Usar la combinación Editorial/ }));
    expect((screen.getByLabelText("Títulos") as HTMLSelectElement).value).toBe("playfair-display");
    expect((screen.getByLabelText("Texto", { selector: "select", exact: true }) as HTMLSelectElement).value).toBe("work-sans");
    expect(screen.getByRole("button", { name: /^Editorial, la combinación en uso/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    expect((screen.getByRole("button", { name: "Deshacer" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
