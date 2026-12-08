/**
 * M1 · Rendimiento: mide el anfitrión en la exportación web de producción contra el contract mock.
 * Por escenario: tiempo hasta pantalla útil (hay `screen-stack` y ningún `loading-*`/`screen-loading`), pedidos a la API
 * (total, duplicados mismo método+ruta) y bytes de JS. La latencia por pedido simula una red móvil (LATENCY_MS, 300 por defecto).
 * No sustituye una medición en iPhone: mide la misma lógica de datos (React Query, api-client) que corre en el binario.
 *   node scripts/perf/measure-host.mjs <base-url> <out.json>
 * Requiere el mock (scripts/visual-mock.ts) y e2e/real/static-server.mjs sirviendo la exportación con /api → mock.
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const [base = "http://localhost:8090", out = "perf.json"] = process.argv.slice(2);
const LATENCY = Number(process.env.LATENCY_MS ?? 300);
const HUNG = process.env.HUNG_PATH; // un pedido que nunca responde, para el escenario «pedido colgado»
const C = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
const TOKEN = `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST", "ADMIN", "PROVIDER"], organizationIds: ["o-1"], email_verified: true, exp: 4102444800 })}.x`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-BO" });
const page = await context.newPage();
let log = [];
let jsBytes = 0;
page.on("response", async (r) => {
  if (r.url().endsWith(".js")) { try { jsBytes += (await r.body()).length; } catch { /* aborted */ } }
});
await page.route("**/api/**", async (route) => {
  const url = new URL(route.request().url());
  const path = url.pathname.replace(/^\/api/, "");
  log.push({ method: route.request().method(), path: path + (url.search || ""), t: Date.now() });
  if (HUNG && path.startsWith(HUNG)) return; // nunca responde
  if (path === "/identity/auth/refresh") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: TOKEN, expiresIn: 3600 }) });
  await new Promise((r) => setTimeout(r, LATENCY));
  try { await route.continue(); } catch { /* page closed */ }
});

const READY = () => {
  const visible = (e) => e.offsetParent !== null;
  const stack = [...document.querySelectorAll('[data-testid="screen-stack"]')].some(visible);
  const loading = [...document.querySelectorAll('[data-testid^="loading-"], [data-testid="screen-loading"]')].some(visible);
  return stack && !loading;
};

async function step(name, action, { timeout = 30_000 } = {}) {
  log = []; jsBytes = 0;
  const start = Date.now();
  await action();
  let readyMs = null;
  try { await page.waitForFunction(READY, null, { timeout, polling: 50 }); readyMs = Date.now() - start; } catch { readyMs = null; }
  const settledAt = Date.now();
  await page.waitForTimeout(1500); // pedidos que llegan tarde (refetch, cascadas) también cuentan
  const keys = log.map((e) => `${e.method} ${e.path}`);
  const dup = keys.length - new Set(keys).size;
  const offsets = log.map((e) => `+${e.t - start}ms ${e.method} ${e.path}`);
  // Pantallas que la pila tiene montadas (la de adelante y las de detrás): cada una conserva su árbol, sus consultas y su memoria.
  const mounted = await page.evaluate(() => document.querySelectorAll('[data-testid="screen-stack"]').length);
  const result = { name, startedAt: start, readyMs, offsets, requests: log.length, duplicates: dup, mounted, jsKB: Math.round(jsBytes / 1024), late: log.filter((e) => e.t > settledAt).length, paths: keys };
  console.log(`${name.padEnd(28)} ready=${readyMs ?? "TIMEOUT"}ms req=${result.requests} dup=${dup} mounted=${mounted} js=${result.jsKB}KB`);
  return result;
}

const results = [];
const go = (path) => () => page.goto(`${base}${path}`);
/** Toca un destino de la barra inferior como una persona (sin recargar la app); si no está a la vista, lo abre desde «Más». */
const dest = (label) => async () => {
  const bar = page.getByRole("navigation").getByRole("link", { name: label, exact: true });
  if (await bar.count()) { await bar.first().click(); return; }
  await page.getByRole("button", { name: "Más", exact: true }).first().click();
  await page.getByRole("link", { name: label, exact: true }).last().click();
};
const tab = (label) => () => page.getByRole("tab", { name: label, exact: true }).first().click();
if (process.env.ONLY_BOOT) {
  // Con un pedido colgado: ¿cuándo (si alguna vez) puede la persona salir con «Reintentar»? Hasta 90 s desde que abre la app.
  const opened = Date.now();
  await page.goto(`${base}/inicio?c=${C}`);
  let retryAtMs = null;
  try { await page.getByRole("button", { name: /Reintentar/ }).first().waitFor({ state: "visible", timeout: 90_000 }); retryAtMs = Date.now() - opened; } catch { /* nunca */ }
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  results.push({ name: `pedido colgado ${HUNG}`, retryAtMs, requests: log.map((e) => `+${e.t - opened}ms ${e.method} ${e.path}`) });
  console.log("«Reintentar» visible a los:", retryAtMs === null ? "nunca (90 s)" : `${retryAtMs} ms`);
  writeFileSync(out, JSON.stringify({ latencyMs: LATENCY, hung: HUNG ?? null, results }, null, 2));
  await browser.close();
  process.exit(0);
}
results.push(await step("arranque /inicio (frío)", go(`/inicio?c=${C}`), { timeout: 60_000 }));
results.push(await step("pestaña invitados", dest("Invitados")));
results.push(await step("vuelve a inicio", dest("Inicio")));
results.push(await step("pestaña regalos", dest("Regalos")));
results.push(await step("vuelve a invitados", dest("Invitados")));
results.push(await step("editor (mi invitación)", dest("Mi invitación")));
// La barra del anfitrión (2026-12): Inicio, Invitados, Regalos, Mi invitación y Perfil; Ajustes y Celebraciones se abren desde Perfil.
results.push(await step("perfil", dest("Perfil")));
results.push(await step("inicio › proveedores (pestaña)", async () => { await dest("Inicio")(); await tab("Proveedores")(); }));
results.push(await step("vuelve a regalos", dest("Regalos")));
// Quieto 30 s en Perfil: todo pedido aquí lo hace una pantalla que la persona no está viendo (polling de fondo).
results.push(await step("30 s quieto en perfil", async () => { await dest("Perfil")(); await page.waitForTimeout(30_000); }));
// Volver del fondo: visibilitychange es el «focus» de React Query en web (en iOS lo da AppState).
const backFromBackground = async () => {
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
};
results.push(await step("vuelve del fondo (foco)", backFromBackground));
// Uso real: cinco vueltas por la barra inferior (25 toques). Cuántas pantallas quedan montadas y cuánto tarda la última vuelta.
for (let lap = 1; lap <= 5; lap += 1) {
  for (const label of ["Inicio", "Invitados", "Regalos", "Mi invitación", "Perfil"]) results.push(await step(`vuelta ${lap}: ${label}`, dest(label), { timeout: 30_000 }));
}
// Tras las vueltas, la app pasa 31 s en segundo plano (más que el staleTime de 30 s de la celebración) y vuelve: ¿cuántas pantallas piden datos?
results.push(await step("vuelve del fondo tras las vueltas", async () => {
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(31_000);
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
}, { timeout: 30_000 }));
writeFileSync(out, JSON.stringify({ latencyMs: LATENCY, hung: HUNG ?? null, results }, null, 2));
await browser.close();
