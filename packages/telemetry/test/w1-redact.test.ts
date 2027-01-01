import { describe, expect, it } from "vitest";
import { redactText } from "../src/index.js";

// W1-6 (PF-1, plan WhatsApp 04-12 §2.9): a WhatsApp link carries a phone and the whole message (a guest's name, a personal link).
// Nothing of it may leave the device: the link goes whole and the `text=` of any other URL loses its value. Same rule as the BE
// (`platform-telemetry/src/redaction.ts`, W1-1).
const MESSAGE = "Hola Ana, te invito a la boda: https://done.example/c/boda/rsvp/abc";

describe("W1-6 · la telemetría no deja salir enlaces de WhatsApp ni el texto del mensaje", () => {
  it.each([
    ["https", `Error al abrir https://wa.me/59177377232?text=${encodeURIComponent(MESSAGE)}`],
    ["sin esquema", `no abre wa.me/59177377232?text=${encodeURIComponent(MESSAGE)} en el teléfono`],
    ["www y mayúsculas", `HTTPS://WWW.WA.ME/59177377232?text=Hola%20Ana`],
    ["sin texto", "abrió https://wa.me/59177377232"],
    ["api.whatsapp.com", `https://api.whatsapp.com/send?phone=59177377232&text=${encodeURIComponent(MESSAGE)}`],
    ["web.whatsapp.com", "web.whatsapp.com/send?phone=59177377232&text=Hola+Ana"],
    ["compartir sin número", `https://wa.me/?text=${encodeURIComponent(MESSAGE)}`]
  ])("%s: el enlace entero se redacta", (_label, raw) => {
    const clean = redactText(raw);
    expect(clean).not.toMatch(/wa\.me|whatsapp\.com/i);
    expect(clean).not.toMatch(/59177377232|773/);
    expect(clean).not.toMatch(/Ana|boda|Hola/);
    expect(clean).toContain("[whatsapp]");
  });

  it("el parámetro text= de otra URL o de una query pierde su valor, el resto del mensaje se queda", () => {
    expect(redactText("GET /r/abc?destination=WHATSAPP&text=Hola%20Ana&locale=es-BO falló")).toBe("GET /r/abc?destination=WHATSAPP&text=[redacted]&locale=es-BO falló");
    expect(redactText("share?text=Hola+Ana")).toBe("share?text=[redacted]");
  });

  it("no toca lo que no es WhatsApp: «swa.me» y «whatsapp» como palabra quedan, el resto de reglas siguen", () => {
    expect(redactText("visita swa.me/hola o escribe por whatsapp")).toBe("visita swa.me/hola o escribe por whatsapp");
    expect(redactText("https://done.example/c/boda?token=abc")).toBe("https://done.example/c/boda?[redacted]");
  });
});
