import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createTranslator } from "@rsvp/i18n";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorShell } from "../ui/editor-shell.js";
import { fixture } from "./fixture.js";
import { openTool } from "./tools.js";

const t = createTranslator("es-BO");
afterEach(cleanup);
const gateway = { saveDraft: vi.fn(async (_id: string, version: number) => ({ draftVersion: version + 1 })) };
const seen: { accent: string; canvas: string }[] = [];
const preview = ({ document, canvas }: { readonly document: ReturnType<typeof fixture>; readonly canvas: string }): ReactNode => {
  const accent = document.tokens.palettes.light.accent;
  seen.push({ accent, canvas });
  return <div data-testid="real-invitation" data-accent={accent} data-canvas={canvas}>Invitación real</div>;
};
const open = (props: { narrow?: boolean; withPreview?: boolean } = {}) => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: props.narrow === true && query.includes("max-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  render(<EditorShell design={{ id: "d1", name: "Mi invitación", draftVersion: 1, document: fixture() }} gateway={gateway} t={t} debounceMs={5_000} {...(props.withPreview === false ? {} : { preview })} />);
  return () => { window.matchMedia = original; };
};

describe("la invitación real en el lienzo (V2)", () => {
  it("en el nivel Básico muestra la invitación real, no los recuadros con el nombre de cada sección", () => {
    const restore = open();
    expect(screen.getByTestId("real-invitation")).toBeTruthy();
    expect(screen.queryByTestId("design-frame")).toBeNull();
    restore();
  });

  it("sin vista en vivo conserva el esquema de antes", () => {
    const restore = open({ withPreview: false });
    expect(screen.getByTestId("design-frame")).toBeTruthy();
    expect(screen.queryByTestId("live-preview")).toBeNull();
    restore();
  });

  it("recibe el borrador EN MEMORIA: cambia el color y la vista lo ve sin esperar a guardar", () => {
    const restore = open();
    openTool("Colores");
    const accent = within(screen.getByRole("group", { name: "Modo claro" })).getByLabelText("Acento");
    fireEvent.change(accent, { target: { value: "#123456" } });
    expect(screen.getByTestId("real-invitation").dataset["accent"]).toBe("#123456");
    expect(gateway.saveDraft).not.toHaveBeenCalled();
    restore();
  });

  it("sigue el lienzo activo: Móvil y Escritorio", () => {
    const restore = open();
    expect(screen.getByTestId("real-invitation").dataset["canvas"]).toBe("mobile");
    fireEvent.click(screen.getByRole("radio", { name: "Escritorio" }));
    expect(screen.getByTestId("real-invitation").dataset["canvas"]).toBe("desktop");
    restore();
  });

  it("en el nivel Avanzado en pantalla ancha, el lienzo editable y la vista van lado a lado, y el teclado sigue moviendo los elementos", () => {
    const restore = open();
    fireEvent.click(screen.getByRole("radio", { name: "Avanzado" }));
    expect(screen.queryByRole("radio", { name: "Ver" })).toBeNull();
    const view = screen.getByTestId("live-preview");
    expect(view.hidden).toBe(false);
    expect(within(view).getByTestId("real-invitation")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Pasar este lienzo a libre" })[0] as HTMLElement);
    const stage = document.querySelector<HTMLElement>("[data-stage]");
    expect(stage).toBeTruthy();
    expect(stage?.closest<HTMLElement>(".de-split-edit")?.hidden).toBe(false);
    const first = document.querySelector<HTMLElement>("[data-element-id]");
    expect(first).toBeTruthy();
    first?.focus();
    fireEvent.keyDown(first as HTMLElement, { key: "Enter" });
    expect(first?.getAttribute("aria-current")).toBe("true");
    const before = first?.style.top;
    fireEvent.keyDown(first as HTMLElement, { key: "ArrowDown" });
    expect(document.querySelector<HTMLElement>("[data-element-id]")?.style.top).not.toBe(before);
    restore();
  });

  it("en el teléfono ofrece «Editar / Ver»: uno a la vez, sin perder la selección ni el lienzo", () => {
    const restore = open({ narrow: true });
    // On a phone the level switch heads the «Estilo» tool; in Advanced it is back in the bar.
    openTool("Estilo");
    fireEvent.click(screen.getByRole("radio", { name: "Avanzado" }));
    expect(within(screen.getByRole("banner")).getByRole("radio", { name: "Básico" })).toBeTruthy();
    const edit = screen.getByRole("radio", { name: "Editar" });
    const see = screen.getByRole("radio", { name: "Ver" });
    expect(edit.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("live-preview").hidden).toBe(true);
    fireEvent.click(see);
    expect(screen.getByTestId("live-preview").hidden).toBe(false);
    expect(document.querySelector<HTMLElement>(".de-split-edit")?.hidden).toBe(true);
    fireEvent.click(edit);
    expect(document.querySelector<HTMLElement>(".de-split-edit")?.hidden).toBe(false);
    expect(screen.getByTestId("live-preview").hidden).toBe(true);
    restore();
  });
});
