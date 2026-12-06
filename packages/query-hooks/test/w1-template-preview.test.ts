// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MESSAGE_CASES, defaultTemplateTexts, renderMessage } from "@rsvp/forms/whatsapp";
import { TEMPLATE_VARIABLES, renderTemplatePreview, unknownTemplateVariables } from "../src/index.js";

/**
 * W1-5 · hallazgo K1: la vista previa del portal del proveedor no daba el texto que llega por WhatsApp. Ahora sale del mismo núcleo
 * que el BE (`@rsvp/forms/whatsapp`, probado contra el fixture de paridad), así que lo que el proveedor ve es lo que envía `/r`.
 */
const PRODUCT = defaultTemplateTexts("PROVIDER_INBOUND_PRODUCT");

describe("W1-5 · renderTemplatePreview usa el núcleo de WhatsApp", () => {
  it("«precio {precio}» con el precio vacío: la etiqueta se va con la variable (hoy quedaba «precio ,»)", () => {
    expect(renderTemplatePreview("Hola {proveedor}, quiero {producto}, precio {precio}, para {celebracion}.", { proveedor: "Tienda", producto: "Copas", celebracion: "la boda" }))
      .toBe("Hola Tienda, quiero Copas, para la boda.");
  });

  it("una preposición antes de una variable vacía se va con ella («el {fecha} en {ciudad}»)", () => {
    expect(renderTemplatePreview(PRODUCT["es-BO"], { proveedor: "Tienda", producto: "Copas", cantidad: "2", celebracion: "la boda" }))
      .toBe("Hola Tienda, vengo de DOne. Quiero regalar Copas × 2, para la boda.");
  });

  it("da exactamente el texto del núcleo (y del BE) para la plantilla por defecto en los tres idiomas", () => {
    const values = { proveedor: "Tienda", producto: "Copas", version: "Cristal", cantidad: "2", precio: "Bs 120", celebracion: "la boda", fecha: "12 de diciembre de 2026", ciudad: "Sucre", entrega: "Entrega en portería." };
    for (const text of Object.values(PRODUCT)) expect(renderTemplatePreview(text, values)).toBe(renderMessage(text, values, "PROVIDER_INBOUND_PRODUCT"));
  });

  it("aplica el tope de 1000 caracteres y limpia los valores como el BE", () => {
    const preview = renderTemplatePreview("{entrega} ".repeat(10) + "x".repeat(990), { entrega: "Línea\nnueva\t con  espacios" });
    expect(Array.from(preview).length).toBe(1000);
    expect(preview.endsWith("…")).toBe(true);
    expect(preview.startsWith("Línea nueva con espacios Línea")).toBe(true);
  });

  it("una variable que no es del caso no se muestra (el BE la quita), y el editor la sigue marcando como error", () => {
    expect(renderTemplatePreview("Hola {proveedor} {invitado}", { proveedor: "Tienda" })).toBe("Hola Tienda");
    expect(unknownTemplateVariables("Hola {proveedor} {invitado}")).toEqual(["{invitado}"]);
  });

  it("TEMPLATE_VARIABLES sale del catálogo de casos (las 9 de PROVIDER_INBOUND_PRODUCT, en el mismo orden)", () => {
    expect(TEMPLATE_VARIABLES).toBe(MESSAGE_CASES.PROVIDER_INBOUND_PRODUCT.variables);
    expect([...TEMPLATE_VARIABLES]).toEqual(["producto", "version", "precio", "cantidad", "celebracion", "fecha", "ciudad", "entrega", "proveedor"]);
  });
});
