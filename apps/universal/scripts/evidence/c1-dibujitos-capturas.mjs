// C1 · «dibujitos» del anfitrión (pedido de Pablo del 7-12) sobre el `ScreenArt` único de C2 (junto al título): capturas «antes» y «después» de cada pantalla del anfitrión a 390×844 y 1280×800,
// en claro y oscuro, contra el simulador de contratos de la puerta visual (scripts/visual-mock.ts) y Expo web con sesión. No usa el backend real.
//   node apps/universal/scripts/evidence/c1-dibujitos-capturas.mjs http://localhost:8310 <carpeta> <antes|despues>
// Mide en cada captura: si está la escena de la cabecera (`screen-art`) y si es decorativa (aria-hidden, sin foco), cuántos dibujos hay
// (una sola ilustración por pantalla), si la acción principal fija sigue entera dentro de la pantalla, desborde horizontal y axe (críticos/serios).
// Los estados que el simulador no da (lista vacía, «Mis mensajes» con y sin plantillas) se fijan interceptando la respuesta del simulador en el
// navegador: la forma sigue siendo la del contrato y solo cambia el dato. Espera lo mismo que la puerta visual (e2e/screen-ready.mjs, V96).
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { openScreen, waitForScreenReady } = await import(new URL("../../e2e/screen-ready.mjs", import.meta.url).href);
const API = process.env["VISUAL_API"] ?? "http://localhost:28300";

const [base, outDir, label] = process.argv.slice(2);
if (!base || !outDir || !label) throw new Error("uso: c1-dibujitos-capturas.mjs <url-base> <carpeta> <antes|despues>");
const CID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const C = `?c=${CID}`;
const GUEST = "00000000-0000-4000-8000-000000000012";
const VARIANTS = {
  "390-claro": { w: 390, h: 844, dark: false, scale: 2, mobile: true },
  "390-oscuro": { w: 390, h: 844, dark: true, scale: 2, mobile: true },
  "1280-claro": { w: 1280, h: 800, dark: false, scale: 1, mobile: false },
  "1280-oscuro": { w: 1280, h: 800, dark: true, scale: 1, mobile: false }
};
const ALL = Object.keys(VARIANTS);

const patch = (pattern, change) => ({ pattern, change });
const emptyGuests = [
  patch(/\/guest-list(\?|$)/, (body) => ({ ...body, items: [], total: 0 })),
  patch(/\/guest-summary$/, (body) => ({ ...body, total: 0, confirmed: 0, declined: 0, pending: 0, companions: 0 }))
];
// The visual mock runs without the WhatsApp engine: «Mis mensajes» gets the contract's answer here (guest-rsvp 1.16.0, GET /guests/me/message-templates).
const OWN = { id: "00000000-0000-4000-8000-000000003001", case: "HOST_INVITATION", templateRef: "own:00000000-0000-4000-8000-000000003001", name: "Mi invitación", texts: { "es-BO": "Hola {nombre}, te esperamos el {fecha}. Confirma aquí: {enlace}" }, version: 1, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z" };
const LIB = { id: "done-host-invitation-1", case: "HOST_INVITATION", templateRef: "done:HOST_INVITATION:1", name: { "es-BO": "Invitación cálida" }, text: { "es-BO": "¡Hola {nombre}! Nos encantaría que nos acompañes. Confirma aquí: {enlace}" } };
const messages = (items) => [patch(/^\/guests\/me\/message-templates/, () => ({ items, defaults: { HOST_INVITATION: LIB.templateRef }, library: [LIB] }))];

/** Screen, path, variants and the state it needs. */
const SHOTS = [
  { name: "inicio", path: `/inicio${C}`, variants: ALL },
  { name: "invitados", path: `/invitados${C}`, variants: ALL },
  { name: "invitados-vacio", path: `/invitados${C}`, variants: ["390-claro", "390-oscuro"], patches: emptyGuests },
  { name: "invitado-ficha", path: `/invitados/${GUEST}${C}`, variants: ALL },
  { name: "mensajes", path: `/invitados/mensajes${C}`, variants: ALL, patches: messages([OWN]) },
  { name: "mensajes-vacio", path: `/invitados/mensajes${C}`, variants: ["390-claro", "390-oscuro"], patches: messages([]) },
  { name: "regalos", path: `/regalos${C}`, variants: ALL },
  { name: "proveedores", path: `/evento/proveedores${C}`, variants: ALL },
  { name: "publicar", path: `/publicar${C}`, variants: ALL },
  { name: "configuracion", path: `/configuracion${C}`, variants: ALL },
  { name: "perfil", path: `/perfil${C}`, variants: ALL }
];
const only = process.env["SOLO"]?.split(",").filter(Boolean) ?? [];

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const report = [];
for (const shot of SHOTS.filter((candidate) => only.length === 0 || only.includes(candidate.name))) {
  for (const variant of shot.variants) {
    const cfg = VARIANTS[variant];
    const context = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, deviceScaleFactor: cfg.scale, colorScheme: cfg.dark ? "dark" : "light", reducedMotion: "reduce", locale: "es-BO", timezoneId: "America/La_Paz", hasTouch: cfg.mobile, isMobile: cfg.mobile });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-11-04T15:00:00.000Z"));
    for (const { pattern, change } of shot.patches ?? []) {
      await page.route((url) => url.href.startsWith(API) && pattern.test(url.pathname + url.search), async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const response = await route.fetch();
        let body = null;
        try { body = JSON.parse(await response.text()); } catch { body = null; }
        return route.fulfill({ status: 200, headers: { ...response.headers(), "content-type": "application/json" }, json: change(body ?? {}) });
      });
    }
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
    try {
      const api = await openScreen(page, base + shot.path, API);
      await waitForScreenReady(page, api);
      const measures = await page.evaluate(() => {
        const art = document.querySelector('[data-testid="screen-art"]');
        const box = art?.getBoundingClientRect();
        const sticky = document.querySelector('[data-testid="screen-sticky-actions"]');
        const stickyBox = sticky?.getBoundingClientRect();
        return {
          art: art ? art.querySelector("svg")?.getAttribute("data-illustration") ?? "?" : null,
          artHidden: art ? art.getAttribute("aria-hidden") === "true" && art.querySelector("svg")?.getAttribute("aria-hidden") === "true" : null,
          artFocusable: art ? Boolean(art.querySelector("[tabindex], a, button, [role=button]")) : null,
          artBox: box ? { top: Math.round(box.top), bottom: Math.round(box.bottom), size: Math.round(box.width) } : null,
          drawings: [...document.querySelectorAll("svg[data-illustration]")].filter((svg) => { const r = svg.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((svg) => svg.getAttribute("data-illustration")),
          stickyInView: stickyBox ? stickyBox.bottom <= window.innerHeight + 1 && stickyBox.top >= 0 : null,
          overflowX: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const blocking = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious").map((violation) => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.html.slice(0, 160)}`);
      const file = `${shot.name}--${variant}--${label}.png`;
      await page.screenshot({ path: `${outDir}/${file}` });
      report.push({ shot: shot.name, variant, file, ...measures, axeBlocking: blocking, errors });
      console.log(variant, shot.name, `art=${measures.art}`, measures.artBox ? `box=${measures.artBox.top}-${measures.artBox.bottom}` : "", `dibujos=${measures.drawings.join("+") || "0"}`, measures.stickyInView === null ? "" : `accion=${measures.stickyInView ? "visible" : "FUERA"}`, measures.overflowX ? "DESBORDE" : "", blocking.length ? `AXE=${blocking.join(" | ")}` : "", errors.length ? `PAGEERROR=${errors[0]}` : "");
    } catch (error) {
      report.push({ shot: shot.name, variant, fail: String(error).slice(0, 300), errors });
      console.log(variant, shot.name, "FAIL", String(error).slice(0, 200));
    }
    await context.close();
  }
}
await browser.close();
writeFileSync(`${outDir}/medidas-${label}${only.length ? `-${only.join("-")}` : ""}.json`, `${JSON.stringify(report, null, 1)}\n`);
