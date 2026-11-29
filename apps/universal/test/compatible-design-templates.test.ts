import { describe, expect, it } from "vitest";
import { TEMPLATES } from "./support";
import { convertCompatibleTemplates } from "../src/host/compatible-design-templates";

const broken = { ...TEMPLATES[0]!, id: "t-broken", layout: "no-such-layout" } as unknown as (typeof TEMPLATES)[number];

describe("plantillas compatibles del editor (V2)", () => {
  it("convierte cada plantilla del servidor", () => {
    expect(convertCompatibleTemplates(TEMPLATES).map((template) => template.id)).toEqual(TEMPLATES.map((template) => template.id));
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
