// P1 · segunda ola del plan visual 04-12 (V37–V44, V4-c, V98, V99, V100): capturas «antes» y «después» a 390×844 (claro, oscuro, letra grande)
// y a 375×667, contra el simulador de contratos de la puerta visual (scripts/visual-mock.ts) y Expo web con sesión. No usa el backend real.
//   node apps/universal/scripts/evidence/v-ola2-p1-capturas.mjs http://localhost:8310 <carpeta> <antes|despues>
// Espera lo mismo que la puerta visual (e2e/screen-ready.mjs, V96): pantalla dibujada, todos los pedidos al simulador respondidos y nada
// cargando (`aria-busy`, ruedas sin valor), con fuentes e imágenes. Nunca un tiempo fijo. VISUAL_API: el simulador (por omisión :28300).
// La letra grande se simula como en el barrido del 04-12 (`zoom: 1.3` sobre la página): se parece a Dynamic Type grande pero no es igual.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { openScreen, waitForScreenReady } = await import(new URL("../../e2e/screen-ready.mjs", import.meta.url).href);
const API = process.env["VISUAL_API"] ?? "http://localhost:28300";

const [base, outDir, label] = process.argv.slice(2);
if (!base || !outDir || !label) throw new Error("uso: v-ola2-p1-capturas.mjs <url-base> <carpeta> <antes|despues>");
const C = "?c=5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const VARIANTS = {
  "390-claro": { w: 390, h: 844, dark: false, zoom: 1 },
  "390-oscuro": { w: 390, h: 844, dark: true, zoom: 1 },
  "390-letra-grande": { w: 390, h: 844, dark: false, zoom: 1.3 },
  "375-claro": { w: 375, h: 667, dark: false, zoom: 1 }
};
/** Pantalla, ruta, variantes y, si hace falta, el testID que se lleva a la vista antes de capturar (lo que está más abajo de la primera pantalla). */
const SHOTS = [
  { name: "host-resumen", path: `/inicio${C}`, variants: ["390-claro", "390-oscuro", "390-letra-grande", "375-claro"] },
  { name: "host-resumen-proveedores", path: `/inicio${C}`, variants: ["390-claro"], scrollTo: "home-providers-row" },
  { name: "host-invitado-nuevo", path: `/invitados/nuevo${C}`, variants: ["390-claro", "390-oscuro", "390-letra-grande", "375-claro"] },
  { name: "host-invitados", path: `/invitados${C}`, variants: ["390-claro", "375-claro"] },
  { name: "portal-metricas", path: "/portal/metricas", variants: ["390-claro"] },
  { name: "admin-productos", path: "/admin/productos", variants: ["390-claro"] },
  // V98: the organization comes with its owner and another member, as the contract says (the mock used to answer `members: []`).
  { name: "admin-organizaciones", path: "/admin/organizaciones", variants: ["390-claro"] },
  // V99: /diseno before the celebration has a design («Elige tu plantilla»); in dark its title and explanation were black on black.
  { name: "diseno-plantilla", path: `/diseno${C}`, variants: ["390-claro", "390-oscuro"] }
];
// SOLO=<nombre,…>: only those screens (to add one capture without retaking the rest); the report is then medidas-<label>-<nombres>.json.
const only = process.env["SOLO"]?.split(",").filter(Boolean) ?? [];

mkdirSync(outDir, { recursive: true });
// CHROMIUM_PATH: the browser of the machine when the pinned Playwright has none of its own (as in the visual gate).
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const report = [];
for (const shot of SHOTS.filter((candidate) => only.length === 0 || only.includes(candidate.name))) {
  for (const variant of shot.variants) {
    const cfg = VARIANTS[variant];
    const context = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, deviceScaleFactor: 2, colorScheme: cfg.dark ? "dark" : "light", reducedMotion: "reduce", locale: "es-BO", hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-11-04T15:00:00.000Z"));
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
    try {
      const api = await openScreen(page, base + shot.path, API);
      if (cfg.zoom !== 1) {
        await page.addStyleTag({ content: `html{zoom:${cfg.zoom}}` });
        await waitForScreenReady(page, api);
      }
      if (shot.scrollTo) {
        await page.getByTestId(shot.scrollTo).scrollIntoViewIfNeeded();
        await waitForScreenReady(page, api);
      }
      const measures = await page.evaluate(() => {
        const vh = window.innerHeight;
        const main = document.querySelector("[role=main]")?.getBoundingClientRect();
        const nav = [...document.querySelectorAll("[role=navigation]")].map((el) => el.getBoundingClientRect()).find((r) => r.bottom >= vh - 2);
        const sticky = document.querySelector("[data-testid=screen-sticky-actions], [role=group][aria-label]")?.getBoundingClientRect();
        const tabLabels = [...(document.querySelectorAll("[role=navigation] [role=link] div[dir], [role=navigation] [role=button] div[dir]"))].map((el) => ({ text: (el.textContent ?? "").trim(), clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 }));
        const body = document.body.innerText;
        return {
          viewportHeight: vh,
          mainHeight: main ? Math.round(main.height) : null,
          bottomBarHeight: nav ? Math.round(nav.height) : 0,
          topBarHeight: main ? Math.round(main.top) : null,
          stickyHeight: sticky ? Math.round(sticky.height) : 0,
          tabLabels,
          rawKeys: [...new Set(body.match(/\b[a-z]+(?:\.[a-zA-Z]+){2,}\b/g) ?? [])],
          errorScreen: /no se pudo mostrar|couldn't be shown|could not be shown/i.test(body),
          lang: document.documentElement.lang
        };
      });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const blocking = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious").map((violation) => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.html.slice(0, 160)}`);
      const file = `${shot.name}--${variant}--${label}.png`;
      await page.screenshot({ path: `${outDir}/${file}` });
      report.push({ shot: shot.name, variant, file, errors, ...measures, axeBlocking: blocking });
      console.log(variant, shot.name, `main=${measures.mainHeight}`, measures.errorScreen ? "ERROR-SCREEN" : "", measures.rawKeys.length ? `KEYS=${measures.rawKeys.join(",")}` : "", blocking.length ? `AXE=${blocking.length}` : "", errors.length ? "PAGEERROR" : "");
    } catch (error) {
      report.push({ shot: shot.name, variant, fail: String(error).slice(0, 300), errors });
      console.log(variant, shot.name, "FAIL", String(error).slice(0, 120));
    }
    await context.close();
  }
}
await browser.close();
writeFileSync(`${outDir}/medidas-${label}${only.length ? `-${only.join("-")}` : ""}.json`, `${JSON.stringify(report, null, 1)}\n`);
