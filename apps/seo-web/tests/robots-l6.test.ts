import { describe, expect, it } from "vitest";
import robots from "../app/robots";

describe("robots (U14)", () => {
  it("also blocks the sub-surfaces that are only noindex: guest provider list, preview and embedded map", () => {
    const rule = (robots().rules as { disallow: string[] }[])[0];
    for (const path of ["/c/*/proveedores", "/vista-previa", "/mapa/incrustado"]) expect(rule.disallow).toContain(path);
  });
});
