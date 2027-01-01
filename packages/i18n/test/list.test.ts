import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { joinList } from "../src/format/list.js";

afterEach(() => vi.unstubAllGlobals());

describe("joinList", () => {
  it.each([true, false])("gives the same text with and without Intl.ListFormat (native: %s)", (native) => {
    if (native) vi.stubGlobal("Intl", { ...Intl, ListFormat: undefined });
    expect(joinList([], "es-BO")).toBe("");
    expect(joinList(["Ana"], "es-BO")).toBe("Ana");
    expect(joinList(["Ana", "Luis"], "es-BO")).toBe("Ana y Luis");
    expect(joinList(["Ana", "Inés"], "es-BO")).toBe("Ana e Inés");
    expect(joinList(["Ana", "Hielo"], "es-BO")).toBe("Ana y Hielo");
    expect(joinList(["a", "b", "c"], "es-BO")).toBe("a, b y c");
    expect(joinList(["a", "b"], "en-US")).toBe("a and b");
    expect(joinList(["a", "b", "c"], "en-US")).toBe("a, b, and c");
  });

  it("no native screen, nor a package it uses, constructs an Intl class that Hermes does not have", () => {
    const repo = join(__dirname, "../../..");
    const roots = [join(repo, "apps/universal"), ...readdirSync(join(repo, "packages")).map((name) => join(repo, "packages", name))].map((dir) => join(dir, "src")).filter((dir) => existsSync(dir));
    const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => { const path = join(dir, name); return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []; });
    expect(roots.flatMap(files).filter((path) => !/\.test\.tsx?$/.test(path)).filter((path) => /new Intl\.(ListFormat|RelativeTimeFormat|DisplayNames|Segmenter)/.test(readFileSync(path, "utf8")))).toEqual([]);
  });
});
