import { describe, expect, it } from "vitest";
import { createTranslator, guestLocales, resources } from "../src/index.js";

type Tree = { readonly [key: string]: string | Tree };
const leaves = (tree: Tree, prefix = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [[`${prefix}${key}`, value] as [string, string]] : leaves(value, `${prefix}${key}.`)));
const namespace = (locale: (typeof guestLocales)[number]): [string, string][] => leaves((resources[locale] as unknown as Tree)["whatsapp"] as Tree);

describe("W1-6 · namespace i18n «whatsapp» en es-BO, en-US y pt-BR", () => {
  it("los tres idiomas tienen las mismas claves, ninguna vacía", () => {
    const es = namespace("es-BO").map(([key]) => key).sort();
    for (const locale of guestLocales) {
      expect(namespace(locale).map(([key]) => key).sort()).toEqual(es);
      expect(namespace(locale).filter(([, value]) => !value.trim())).toEqual([]);
    }
  });

  it("pt-BR es portugués real, no una copia del es-BO", () => {
    const es = new Map(namespace("es-BO"));
    // The same words in both languages: the counter, «Número», «Copiar número» and «Número copiado». Everything else must differ.
    const same = ["picker.count", "picker.countAnnounce", "fallback.copyNumber", "fallback.copiedNumber", "fallback.number", "word"];
    const copied = namespace("pt-BR").filter(([key, value]) => value === es.get(key) && !same.includes(key));
    expect(copied).toEqual([]);
    expect(createTranslator("pt-BR")("whatsapp.fallback.copyMessage")).toBe("Copiar mensagem");
  });

  it("cada traducción conserva las variables del es-BO", () => {
    const placeholders = (value: string): string[] => (value.match(/{{\s*\w+\s*}}/g) ?? []).sort();
    const es = new Map(namespace("es-BO"));
    for (const locale of guestLocales) for (const [key, value] of namespace(locale)) expect([locale, key, placeholders(value)]).toEqual([locale, key, placeholders(es.get(key) ?? "")]);
  });

  it("PF-2: abrir WhatsApp nunca se llama «enviado»", () => {
    // The labels that name a state or an action; the explanation («DOne no puede saber si el mensaje se envió») may say the word.
    const labels = (locale: (typeof guestLocales)[number]) => namespace(locale).filter(([key]) => !key.endsWith("Body") && key !== "picker.previewHint");
    for (const locale of guestLocales) for (const [key, value] of labels(locale)) expect([key, value]).not.toEqual([key, expect.stringMatching(/\b(enviad[oa]s?|enviou|sent)\b/i)]);
    expect(createTranslator("es-BO")("whatsapp.fallback.openedTitle")).toBe("Abierto en WhatsApp");
    expect(createTranslator("en-US")("whatsapp.fallback.openedTitle")).toBe("Opened in WhatsApp");
    expect(createTranslator("pt-BR")("whatsapp.fallback.openedTitle")).toBe("Aberto no WhatsApp");
  });

  it("«Abrir WhatsApp» dice a quién y que sale de DOne", () => {
    expect(createTranslator("es-BO")("whatsapp.open.actionFor", { name: "Ana" })).toBe("Abrir WhatsApp para escribir a Ana");
    expect(createTranslator("es-BO")("whatsapp.open.hint")).toBe("Sale de DOne");
    expect(createTranslator("en-US")("whatsapp.open.hint")).toBe("Leaves DOne");
  });
});
