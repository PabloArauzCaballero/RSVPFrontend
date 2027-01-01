// V34-b (catálogo; aviso de P3 en el issue FE #288): con `viewport-fit=cover` la web de la app dejaba el margen inferior dos veces, una en
// `SafeFrame` y otra en las barras fijas que sumaban `env(safe-area-inset-bottom)`. Mide el espacio vacío bajo las pestañas y bajo la barra
// de acciones fija con la zona segura de un iPhone simulada en Chromium (CDP `Emulation.setSafeAreaInsetsOverride`, 47 arriba y 34 abajo).
// Chromium aplica esa zona a `env(safe-area-inset-*)` aunque la página no declare `viewport-fit=cover`, así que la medida muestra lo que
// pasará en el iPhone el día que se active `cover` (en `web-shell.ts`, de P3). Sin backend: simulador de contratos.
//   node apps/universal/scripts/evidence/v34b-margen-inferior.mjs http://localhost:8310 <archivo.json> [carpeta-capturas]
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { openScreen } = await import(new URL("../../e2e/screen-ready.mjs", import.meta.url).href);

const [base, outFile, shotsDir] = process.argv.slice(2);
if (!base || !outFile) throw new Error("uso: v34b-margen-inferior.mjs <url-base> <archivo.json> [carpeta-capturas]");
const API = process.env["VISUAL_API"] ?? "http://localhost:28300";
const C = "?c=5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const INSETS = { top: 47, bottom: 34, left: 0, right: 0 };
const SCREENS = [
  { name: "host-resumen", path: `/inicio${C}`, part: "tabs" },
  { name: "host-invitado-nuevo", path: `/invitados/nuevo${C}`, part: "sticky" }
];

const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const report = [];
for (const screen of SCREENS) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-BO", timezoneId: "America/La_Paz", reducedMotion: "reduce", isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: INSETS });
  await page.clock.setFixedTime(new Date("2026-11-04T15:00:00.000Z"));
  await openScreen(page, base + screen.path, API);
  const measure = await page.evaluate((part) => {
    const vh = window.innerHeight;
    const envBottom = (() => { const probe = document.createElement("div"); probe.style.cssText = "position:fixed;bottom:0;height:env(safe-area-inset-bottom)"; document.body.append(probe); const h = probe.getBoundingClientRect().height; probe.remove(); return h; })();
    const bar = part === "tabs"
      ? [...document.querySelectorAll("[role=navigation]")].find((nav) => nav.querySelector("[aria-current=page]") && nav.getBoundingClientRect().bottom > vh - 200)
      : [...document.querySelectorAll("[role=group][aria-label]")].find((group) => group.getBoundingClientRect().bottom > vh - 200);
    if (!bar) return { envBottom, found: false };
    const items = [...bar.querySelectorAll(part === "tabs" ? "[role=link], [role=button], a" : "button, [role=button]")].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0);
    const contentBottom = Math.max(...items.map((r) => r.bottom));
    const box = bar.getBoundingClientRect();
    return { envBottom, found: true, barBottom: Math.round(box.bottom), barPaddingBottom: getComputedStyle(bar).paddingBottom, emptyUnderContent: Math.round(vh - contentBottom), emptyUnderBar: Math.round(vh - box.bottom) };
  }, screen.part);
  report.push({ screen: screen.name, part: screen.part, ...measure });
  console.log(screen.name, JSON.stringify(measure));
  if (shotsDir) { mkdirSync(shotsDir, { recursive: true }); await page.screenshot({ path: `${shotsDir}/${screen.name}--390-zona-segura.png` }); }
  await context.close();
}
await browser.close();
writeFileSync(outFile, `${JSON.stringify({ insets: INSETS, report }, null, 1)}\n`);
