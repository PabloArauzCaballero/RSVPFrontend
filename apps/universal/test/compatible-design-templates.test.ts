import { describe, expect, it } from "vitest";
import { design } from "@rsvp/celebration-theme";
import { TEMPLATES } from "./support";
import { convertCompatibleTemplates } from "../src/host/compatible-design-templates";

const broken = { ...TEMPLATES[0]!, id: "t-broken", layout: "no-such-layout" } as unknown as (typeof TEMPLATES)[number];

describe("plantillas compatibles del editor (V2)", () => {
  it("convierte cada plantilla del servidor", () => {
    expect(convertCompatibleTemplates(TEMPLATES).map((template) => template.id)).toEqual(TEMPLATES.map((template) => template.id));
  });
  it("toma tal cual la que el servidor ya entrega como documento v2 (todas las de TEST hoy)", () => {
    const old = TEMPLATES[0]!;
    const document = design.convertV1ToV2(old.theme as never, old.layout as never, old.sectionOrder as never);
    const served = { ...old, id: "t-v2", theme: document } as unknown as (typeof TEMPLATES)[number];
    const [first] = convertCompatibleTemplates([served]);
    expect(first?.id).toBe("t-v2");
    expect(first?.document.schemaVersion).toBe(2);
    expect(first?.document.pages.map((page) => page.id)).toEqual(document.pages.map((page) => page.id));
  });
  it("deja fuera la que no convierte y conserva las demás", () => {
    expect(convertCompatibleTemplates([broken, ...TEMPLATES]).map((template) => template.id)).toEqual(TEMPLATES.map((template) => template.id));
  });
  it("si el servidor envió plantillas y ninguna convierte, falla en vez de decir que no hay", () => {
    expect(() => convertCompatibleTemplates([broken])).toThrow();
  });
  it("sin plantillas del servidor devuelve lista vacía (eso sí es «no hay»)", () => {
    expect(convertCompatibleTemplates([])).toEqual([]);
  });
});
