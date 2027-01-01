import { describe, expect, it } from "vitest";
import { whatsappLink, whatsappPhoneLabel, whatsappPhoneOf } from "./index.js";

describe("W1-4 · el número del campo de teléfono (FE #289) para WhatsApp", () => {
  it("lee lo que guarda el campo de V-T y los wa.me viejos, y nunca adivina el país", () => {
    expect(whatsappPhoneOf("+59177377232")).toBe("+59177377232");
    expect(whatsappPhoneOf("+591 773-77232")).toBe("+59177377232");
    expect(whatsappPhoneOf("https://wa.me/59177377232?text=Hola")).toBe("+59177377232");
    expect(whatsappPhoneOf("+14155550123")).toBe("+14155550123");
    // Sin código de país: no se lee como boliviano por suposición.
    expect(whatsappPhoneOf("77377232")).toBeNull();
    // Bolivia tiene 8 dígitos nacionales: el campo de V-T lo rechaza y aquí tampoco pasa.
    expect(whatsappPhoneOf("+5917737723")).toBeNull();
    expect(whatsappPhoneOf("")).toBeNull();
    expect(whatsappPhoneOf(null)).toBeNull();
    expect(whatsappPhoneOf(undefined)).toBeNull();
  });

  it("el enlace sale del número leído, sin texto de más", () => {
    const phone = whatsappPhoneOf("+591 7737 7232");
    expect(phone && whatsappLink({ phone, text: "Hola & chau" })).toBe("https://wa.me/59177377232?text=Hola%20%26%20chau");
  });

  it("muestra el código y el número nacional separados, y deja igual lo que no es E.164", () => {
    expect(whatsappPhoneLabel("+59177377232")).toBe("+591 77377232");
    expect(whatsappPhoneLabel("+14155550123")).toBe("+1 4155550123");
    expect(whatsappPhoneLabel("77377232")).toBe("77377232");
  });
});
