import { readdirSync, readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { join, relative } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TOOL_TAB } from "../src/host/native-editor/native-editor";

/**
 * iPhone build 38 (Pablo, 2026-12-07): the native editor's bottom bar read «PlantillasTextosSeccionesEstiloPublicar» and «Atrás» sat
 * under its arrow. Cause: the app compiles JSX through NativeWind (`jsxImportSource: "nativewind"`, babel.config.js), whose NATIVE css
 * interop wraps every Pressable and replaces a style FUNCTION (`style={({ pressed }) => …}`) with an empty object. Every size,
 * `flexDirection` and `flexGrow` written in one is lost on iOS and Android, while react-native-web (the e2e, jsdom) applies it, so no
 * web test saw it. The first test runs the interop's own native code; the second keeps function styles out of native code.
 */

const ROOT = join(__dirname, "..", "..", "..");
const SCANNED = ["apps/universal/src", "packages/ui/src"];

/**
 * Function styles still present elsewhere, with their owners: each is the same native bug on its own screen. The list can only
 * shrink: nothing new may join it and no count may grow. A fix elsewhere passes without touching this file (it never fails another
 * lane's PR); whoever fixes one lowers or removes its line here.
 * - messages/message-picker.tsx: the WhatsApp message window (lane fix/whatsapp-picker-nativo, its own PR).
 * - the others: no owner yet, reported in the PR of fix/editor-barra-inferior and in bugs/catalogo.
 */
const KNOWN: Readonly<Record<string, number>> = {
  "apps/universal/src/messages/message-picker.tsx": 1,
  "apps/universal/src/admin/partners/partners-list.tsx": 3,
  "apps/universal/src/host/providers/home-section.tsx": 2,
  "apps/universal/src/landing/landing-screen.tsx": 1,
  "apps/universal/src/legal/legal-screen.tsx": 1,
  "apps/universal/src/platform/error-boundary.tsx": 2,
  "apps/universal/src/platform/whatsapp-fallback.tsx": 1
};

/** Runs `react-native-css-interop`'s native runtime (what the phone runs) in Node, with react-native-web standing in for react-native. */
function withNativeInterop<T>(run: (cssInterop: (component: unknown, mapping: object) => (props: object) => ReactNode) => T): T {
  const require = createRequire(join(ROOT, "apps/universal/package.json"));
  const web = require.resolve("react-native-web");
  const loader = Module as unknown as { _resolveFilename: (request: string, ...rest: unknown[]) => string };
  const original = loader._resolveFilename;
  loader._resolveFilename = function resolve(this: unknown, request: string, ...rest: unknown[]) { return original.call(this, request === "react-native" ? web : request, ...rest); };
  try {
    const api = require("react-native-css-interop/dist/runtime/native/api.js") as { cssInterop: (component: unknown, mapping: object) => (props: object) => ReactNode };
    return run(api.cssInterop);
  } finally {
    loader._resolveFilename = original;
  }
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    // Web-only files never meet the native interop; tests do not ship.
    return /\.tsx$/.test(entry.name) && !/\.web\.tsx$|\.test\.tsx$/.test(entry.name) ? [path] : [];
  });
}

describe("estilos de los Pressable en iOS y Android (barra del editor, build 38)", () => {
  it("el interop nativo de NativeWind tira un estilo función y conserva uno plano: por eso la barra se juntaba en el iPhone", () => {
    const seen = withNativeInterop((cssInterop) => {
      const received: unknown[] = [];
      const Probe = (props: { readonly style?: unknown }): ReactNode => { received.push(props.style); return null; };
      const Wrapped = cssInterop(Probe, { className: "style" });
      renderToStaticMarkup(createElement(Wrapped, { style: () => TOOL_TAB }));
      renderToStaticMarkup(createElement(Wrapped, { style: [TOOL_TAB, null] }));
      return received;
    });
    // The function arrives as an empty object: no width, no row, no grow.
    expect(seen[0]).toEqual({});
    // The plain style the editor now passes arrives whole: five equal columns of at least 49 pt.
    expect(seen[1]).toMatchObject({ flexGrow: 1, flexBasis: 0, minHeight: 49, alignItems: "center" });
  });

  it("ningún archivo nativo nuevo pasa una función como style (el editor ya no; la lista de pendientes solo puede bajar)", () => {
    const found: Record<string, number> = {};
    for (const base of SCANNED) {
      for (const file of sources(join(ROOT, base))) {
        const count = (readFileSync(file, "utf8").match(/\bstyle=\{\s*\(/g) ?? []).length;
        if (count > 0) found[relative(ROOT, file)] = count;
      }
    }
    // The native editor (bar, «Atrás», undo and redo, template cards, restore and «open on the web») is clean.
    expect(Object.keys(found).filter((file) => file.includes("host/native-editor/"))).toEqual([]);
    const grown = Object.entries(found).filter(([file, count]) => count > (KNOWN[file] ?? 0));
    expect(grown).toEqual([]);
  });
});
