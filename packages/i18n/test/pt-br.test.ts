import { describe, expect, it } from "vitest";
import { createTranslator, guestLocales, isGuestLocale, resolveGuestLocale, resolveLocale, resources, supportedLocales } from "../src/index.js";

type Tree = { readonly [key: string]: string | Tree };
const leaves = (tree: Tree, prefix = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [[`${prefix}${key}`, value] as [string, string]] : leaves(value, `${prefix}${key}.`)));

/** What a guest reads: the public invitation, RSVP, gifts, the guest marketplace, the report form and the shared chrome. */
const GUEST_NAMESPACES = ["common", "ui", "errors", "notFound", "language", "invitation", "celebration", "rsvp", "directory", "search", "moderation.reasons", "moderation.report", "gifts.guest", "gifts.card", "gifts.detail", "gifts.filters", "gifts.outcome", "gifts.error", "gifts.empty", "gifts.notFound", "gifts.meta", "partner.redirect"] as const;
const subtree = (root: Tree, path: string): Tree => path.split(".").reduce<Tree>((node, key) => node[key] as Tree, root);

describe("L7 · pt-BR for guests", () => {
  it("pt-BR is a guest language, not an app language", () => {
    expect(guestLocales).toEqual(["es-BO", "en-US", "pt-BR"]);
    expect(supportedLocales).toEqual(["es-BO", "en-US"]);
    expect(isGuestLocale("pt-BR")).toBe(true);
    expect(isGuestLocale("fr-FR")).toBe(false);
    expect(resolveGuestLocale("pt-PT")).toBe("pt-BR");
    expect(resolveGuestLocale(null, ["pt"])).toBe("pt-BR");
    expect(resolveGuestLocale("fr-FR")).toBe("es-BO");
    // The host's app keeps its two languages: a Portuguese phone gets the default, not a half-translated app.
    expect(resolveLocale("pt-BR")).toBe("es-BO");
  });

  it.each(GUEST_NAMESPACES)("%s: same keys as es-BO, none empty", (path) => {
    const es = leaves(subtree(resources["es-BO"] as unknown as Tree, path));
    const pt = leaves(subtree(resources["pt-BR"] as unknown as Tree, path));
    expect(pt.map(([key]) => key).sort()).toEqual(es.map(([key]) => key).sort());
    expect(pt.filter(([, value]) => !value.trim())).toEqual([]);
  });

  it("the guest texts are written in Portuguese, not copied from es-BO", () => {
    const pairs = GUEST_NAMESPACES.flatMap((path) => {
      const es = new Map(leaves(subtree(resources["es-BO"] as unknown as Tree, path)));
      return leaves(subtree(resources["pt-BR"] as unknown as Tree, path)).map(([key, value]) => [value, es.get(key)] as const);
    });
    // Some phrases are the same in both languages («Reserva cancelada», «Foto de {{title}}», «Idioma»); almost all must differ.
    const copied = pairs.filter(([pt, es]) => pt === es && pt.length > 12);
    expect(copied.length / pairs.length).toBeLessThan(0.05);
  });

  it("keeps every placeholder of es-BO in pt-BR", () => {
    const placeholders = (value: string): string[] => (value.match(/{{\s*\w+\s*}}/g) ?? []).sort();
    for (const path of GUEST_NAMESPACES) {
      const es = new Map(leaves(subtree(resources["es-BO"] as unknown as Tree, path)));
      for (const [key, value] of leaves(subtree(resources["pt-BR"] as unknown as Tree, path))) expect([path, key, placeholders(value)]).toEqual([path, key, placeholders(es.get(key) ?? "")]);
    }
  });

  it("the guest sees the invitation chrome in Portuguese", () => {
    const pt = createTranslator("pt-BR");
    expect(pt("celebration.hero.countdown", { count: 1 })).toMatch(/1 dia/);
    expect(pt("celebration.hero.countdown", { count: 64 })).toMatch(/64 dias/);
    expect(pt("gifts.guest.cta.open")).toBe("Ver presentes");
    expect(pt("celebration.language.pt-BR")).toBe("Português");
    expect(pt("celebration.language.translating")).toBe("Alguns textos ainda estão sendo traduzidos.");
    for (const locale of guestLocales) expect(createTranslator(locale)("celebration.language.pt-BR")).toBe("Português");
  });
});
