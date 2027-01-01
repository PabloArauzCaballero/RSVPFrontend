import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = join(dirname(fileURLToPath(import.meta.url)), "..");
/** The only package the core may reach: the native-safe entry of the theme (the app already bundles it on iOS and Android). */
const ALLOWED = new Set(["@rsvp/celebration-theme/model"]);

function walk(file: string, seen: Set<string>, outside: Set<string>): void {
  if (seen.has(file)) return;
  seen.add(file);
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(/(?:import|export)[^"']*?from\s+["']([^"']+)["']|import\s+["']([^"']+)["']/g)) {
    const specifier = match[1] ?? match[2] ?? "";
    if (specifier.startsWith(".")) walk(resolve(dirname(file), specifier.replace(/\.js$/, ".ts")), seen, outside);
    else outside.add(specifier);
  }
}

describe("entrada ./core para el editor nativo", () => {
  it("no arrastra DOM, hojas de estilo ni el saneador de código al teléfono", () => {
    const seen = new Set<string>();
    const outside = new Set<string>();
    walk(join(src, "core.ts"), seen, outside);
    expect([...outside].filter((specifier) => !ALLOWED.has(specifier))).toEqual([]);
    expect([...seen].some((file) => file.includes(`${"/"}ui${"/"}`) || file.includes(`${"/"}custom${"/"}`))).toBe(false);
    // Neither a dynamic import, a require nor a DOM global used without importing anything.
    const offenders = [...seen].filter((file) => /\bimport\(|\brequire\(|\b(window|document|localStorage|navigator)\./.test(readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
    expect(offenders).toEqual([]);
  });
});
