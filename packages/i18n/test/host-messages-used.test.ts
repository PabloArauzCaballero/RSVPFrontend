import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { resources } from "../src/server.js";

// W6 pulido · the `hostMessages` namespace (W6, FE #307) came in with 8 keys nobody read (review of FE #307). A text no screen shows is
// not reviewed, not tested and goes stale, and a translator still has to keep it in three languages. Every key must be read somewhere:
// literally (`t("hostMessages.queue.next")`) or under a prefix the code completes at run time (`t(\`hostMessages.cases.${value}\`)`).

const repo = join(__dirname, "../../..");
const SOURCES = [join(repo, "apps/universal/src"), join(repo, "apps/universal/app"), join(repo, "apps/seo-web/app"), join(repo, "apps/seo-web/components"), join(repo, "apps/seo-web/lib"),
  ...readdirSync(join(repo, "packages")).filter((name) => name !== "i18n").map((name) => join(repo, "packages", name, "src"))].filter((dir) => existsSync(dir));
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => { const path = join(dir, name); return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []; });
const leaves = (node: object, prefix = ""): string[] => Object.entries(node).flatMap(([key, value]) => (value && typeof value === "object" ? leaves(value as object, `${prefix}${key}.`) : [`${prefix}${key}`]));

describe("hostMessages · every key is read by some screen", () => {
  it.each(["es-BO", "en-US", "pt-BR"] as const)("%s: no key without a reader", (locale) => {
    const code = SOURCES.flatMap(files).map((path) => readFileSync(path, "utf8")).join("\n");
    const literal = new Set([...code.matchAll(/hostMessages\.([\w.-]+?)["'`]/g)].map((match) => match[1]));
    const dynamic = [...code.matchAll(/hostMessages\.([\w.]+)\.\$\{/g)].map((match) => `${match[1]}.`);
    const unread = leaves(resources[locale].hostMessages)
      .map((key) => key.replace(/_(zero|one|two|few|many|other)$/, ""))
      .filter((key) => !literal.has(key) && !dynamic.some((prefix) => key.startsWith(prefix)));
    expect([...new Set(unread)]).toEqual([]);
  });
});

// C2b · the same rule for `host`: texts of forms and screens that no longer exist were still being kept in two languages. Here the code also completes a key
// in the middle of a word (`host.limits.slug${…}`) or from a base kept in a variable (`"host.editor.venues.kinds"`), so both count as readers.
describe("host · every key is read by some screen", () => {
  it.each(["es-BO", "en-US"] as const)("%s: no key without a reader", (locale) => {
    const code = SOURCES.flatMap(files).map((path) => readFileSync(path, "utf8")).join("\n");
    const literal = [...new Set([...code.matchAll(/\bhost\.([\w.-]+?)["'`]/g)].map((match) => match[1] ?? ""))];
    const started = [...new Set([...code.matchAll(/\bhost\.([\w.]+)\$\{/g)].map((match) => match[1] ?? ""))];
    const unread = leaves(resources[locale].host)
      .map((key) => key.replace(/_(zero|one|two|few|many|other)$/, ""))
      .filter((key) => !literal.some((read) => key === read || key.startsWith(`${read}.`)) && !started.some((prefix) => key.startsWith(prefix)));
    expect([...new Set(unread)]).toEqual([]);
  });
});
