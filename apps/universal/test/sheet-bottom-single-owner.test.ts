import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * V34-b, V37, V39: the room under a bottom sheet is calculated in one place, `useSheetBottom` in `packages/ui/src/sheet-room.ts`.
 * A second copy is how the e-mail invitations sheet ended up with other numbers (20 and 12 against 24 and 8) and a web formula
 * that added the gap the other sheets did not. This guard fails as soon as source code asks the browser for the bottom safe area
 * anywhere else. Comments may still name `env(safe-area-inset-bottom)` to explain why a component does not add it.
 */
/** Vitest runs from `apps/universal`, like the other tests that read source files. */
const root = resolve("../..");
const OWNER = "packages/ui/src/sheet-room.ts";
const SCANNED = ["apps/universal/src", "packages/ui/src"];

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });

/** The code of a file without its comments, so an explanation that names the CSS function is not counted as a calculation. */
const code = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("one owner for the room under a bottom sheet", () => {
  it("only sheet-room.ts asks the browser for env(safe-area-inset-bottom)", () => {
    const offenders = SCANNED.flatMap((dir) => sources(join(root, dir)))
      .filter((path) => code(readFileSync(path, "utf8")).includes("safe-area-inset-bottom"))
      .map((path) => relative(root, path));
    expect(offenders).toEqual([OWNER]);
  });

  it("the e-mail invitations sheet and the host's More sheet use useSheetBottom from @rsvp/ui", () => {
    for (const file of ["apps/universal/src/host/guests/email-invites-ui.tsx", "apps/universal/src/host/shell.tsx"]) {
      const text = code(readFileSync(join(root, file), "utf8"));
      expect(text, file).toMatch(/useSheetBottom\(/);
      expect(text, file).not.toMatch(/SafeAreaInsetsContext/);
    }
  });
});
