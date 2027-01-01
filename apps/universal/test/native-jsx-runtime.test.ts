import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The app must not compile its JSX through NativeWind: on a phone that wraps every View, Text and Pressable in a component that
 * re-renders on each new inline style (see babel.config.js). That is only right while nothing styles with `className`, which
 * without the wrapper would do nothing on iOS and Android: both halves are held here.
 */
const root = resolve(__dirname, "..");
const require = createRequire(import.meta.url);

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name);
  if (entry.isDirectory()) return sources(path);
  return entry.name.endsWith(".tsx") && !entry.name.includes(".test.") ? [path] : [];
});

describe("native JSX runtime", () => {
  it("babel compiles JSX with React's runtime, not NativeWind's", () => {
    const config = (require("../babel.config.js") as (api: { cache: (on: boolean) => void }) => unknown)({ cache: () => undefined });
    expect(JSON.stringify(config)).not.toMatch(/nativewind|css-interop/);
  });
  it("no screen or shared component styles with className", () => {
    const files = [join(root, "app"), join(root, "src"), resolve(root, "../../packages/ui/src")].flatMap(sources);
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((file) => /\b(?:className|contentContainerClassName)=/.test(readFileSync(file, "utf8")))).toEqual([]);
  });
});
