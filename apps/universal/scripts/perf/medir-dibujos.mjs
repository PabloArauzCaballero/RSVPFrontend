/**
 * C2b · AN-3: cuántos componentes dibuja React y cuánto JavaScript corre al cambiar de pestaña, al llegar datos y al escribir en un buscador.
 * Sobre la exportación web de producción (`expo export --platform web`, EXPO_PUBLIC_API_URL=/api) contra `mock-grande.ts`.
 *
 * - Dibujos: un `__REACT_DEVTOOLS_GLOBAL_HOOK__` propio recorre cada `onCommitFiberRoot` y cuenta los componentes con la marca `PerformedWork`.
 *   «Oculto» es el que está dentro de una pantalla que la pila ya no muestra (`aria-hidden` y sin caja).
 * - Tiempo: `ScriptDuration` de Chromium (CDP), en corridas SIN ese contador, con el procesador frenado (CPU, 4 veces por defecto). Mediana de VUELTAS.
 * No es un teléfono: compara el mismo trabajo de JavaScript antes y después.
 *   node scripts/perf/medir-dibujos.mjs <url> <salida.json>
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const [base = "http://localhost:8090", out = "dibujos.json"] = process.argv.slice(2);
const LAPS = Number(process.env.VUELTAS ?? 5);
const CPU = Number(process.env.CPU ?? 4);
const LATENCY = Number(process.env.LATENCY_MS ?? 60);
const C = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const TOKEN = `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST"], organizationIds: ["o-1"], email_verified: true, exp: 4102444800 })}.x`;

const COUNTER = () => {
  const total = { hidden: 0, shown: 0, commits: 0, names: {} };
  const isScreenAway = (node) => node.nodeType === 1 && node.getAttribute("aria-hidden") === "true" && getComputedStyle(node).display === "none";
  const visit = (fiber, before, hidden) => {
    const component = fiber.tag === 0 || fiber.tag === 1 || fiber.tag === 11 || fiber.tag === 14 || fiber.tag === 15;
    if (component && (fiber.flags & 1) === 1) {
      total[hidden ? "hidden" : "shown"] += 1;
      if (hidden) { const type = fiber.type?.render ?? fiber.type?.type ?? fiber.type; const name = type?.displayName ?? type?.name ?? "?"; total.names[name] = (total.names[name] ?? 0) + 1; }
    }
    if (before && fiber.child === before.child) return;
    const away = hidden || (fiber.tag === 5 && isScreenAway(fiber.stateNode));
    for (let child = fiber.child; child; child = child.sibling) visit(child, child.alternate, away);
  };
  window.__drawn = total;
  window.__resetDrawn = () => { total.hidden = 0; total.shown = 0; total.commits = 0; total.names = {}; };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, isDisabled: false, renderers: new Map(), inject: () => 1, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onCommitFiberRoot(_id, root) { total.commits += 1; visit(root.current, root.current.alternate, false); } };
};

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const rows = new Map();
const note = (name, part, value) => { const row = rows.get(name) ?? { name, js: [], task: [] }; rows.set(name, row); if (part === "time") { row.js.push(value.js); row.task.push(value.task); } else Object.assign(row, value); };

async function run(counting) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-BO", hasTouch: true, isMobile: true });
  const page = await context.newPage();
  if (counting) await page.addInitScript(COUNTER);
  await page.addInitScript(() => { const now = Date.now.bind(Date); window.__clockShift = 0; Date.now = () => now() + window.__clockShift; });
  let pending = 0; let asked = 0; let change = 0; let quietSince = Date.now();
  await page.route("https://done.example/**", (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'/>" }));
  await page.route("**/api/**", async (route) => {
    asked += 1; pending += 1;
    if (new URL(route.request().url()).pathname === "/api/identity/auth/refresh") await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: TOKEN, expiresIn: 3600 }) });
    else {
      await new Promise((resolve) => setTimeout(resolve, LATENCY));
      const list = /\/(items|guest-list)$/.test(new URL(route.request().url()).pathname);
      // What «llegan datos» brings: one of every ten gifts and guests changed since the last read.
      if (list && change > 0) { const answer = await route.fetch(); const body = await answer.json(); await route.fulfill({ response: answer, json: { ...body, items: body.items.map((item, index) => (index % 10 === 0 ? { ...item, ...(item.guestId ? { allowedCompanions: change } : { quantity: change + 1 }) } : item)) } }); }
      else await route.continue().catch(() => undefined);
    }
    pending -= 1; quietSince = Date.now();
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value * 1000]));
  /**
   * Nothing asked, nothing answered and no JavaScript running for a while: what the action set off has been drawn. With the processor held back the
   * network goes quiet long before React does, and what was left would be counted in the next step.
   */
  const settle = async () => {
    quietSince = Date.now();
    for (let last = -1, still = 0; still < 2;) {
      await page.waitForTimeout(350);
      const { ScriptDuration: now } = await metrics();
      still = pending === 0 && Date.now() - quietSince > 700 && now - last < 3 ? still + 1 : 0;
      last = now;
    }
  };
  const measure = async (name, action) => {
    if (counting) await page.evaluate(() => window.__resetDrawn());
    const before = await metrics(); asked = 0;
    await action(); await settle();
    const after = await metrics();
    if (counting) { const drawn = await page.evaluate(() => window.__drawn); note(name, "count", { hidden: drawn.hidden, shown: drawn.shown, commits: drawn.commits, requests: asked, top: Object.entries(drawn.names).sort((a, b) => b[1] - a[1]).slice(0, 12) }); }
    else note(name, "time", { js: after.ScriptDuration - before.ScriptDuration, task: after.TaskDuration - before.TaskDuration });
  };
  const bar = (label) => () => page.getByRole("navigation").getByRole("link", { name: label, exact: true }).filter({ visible: true }).first().click();
  const invitation = () => page.getByRole("navigation").getByRole("link", { name: /^(Mi invitación|Invitación)$/ }).filter({ visible: true }).first().click();
  const type = (testID, text) => async () => { const box = page.getByTestId(testID).filter({ visible: true }).first(); await box.focus(); for (const letter of text) { await page.keyboard.type(letter); await page.waitForTimeout(120); } };
  const back = async () => { await page.evaluate(() => { for (const state of ["hidden", "visible"]) { Object.defineProperty(document, "visibilityState", { value: state, configurable: true }); document.dispatchEvent(new Event("visibilitychange", { bubbles: true })); } }); };

  await page.goto(`${base}/inicio?c=${C}`);
  await page.getByTestId("event-hero").waitFor({ timeout: 60_000 });
  await settle();
  if (CPU > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await measure("Pestaña: Inicio → Invitados", bar("Invitados"));
  await measure("Pestaña: Invitados → Regalos", bar("Regalos"));
  await measure("Pestaña: Regalos → Mi invitación", invitation);
  await measure("Pestaña: Mi invitación → Perfil", bar("Perfil"));
  await page.evaluate(() => { window.__clockShift = 20_000; }); // past the 15 s the guest data counts as fresh, without waiting them
  change += 1;
  await measure("Llegan datos con cuatro pantallas detrás (volver del fondo, en Perfil)", back);
  await measure("Pestaña: Perfil → Regalos (volver)", bar("Regalos"));
  await measure("Pestaña: Regalos → Invitados (volver)", bar("Invitados"));
  change += 1;
  await measure("Llegan datos en Invitados («Actualizar»)", () => page.getByTestId("freshness-refresh").filter({ visible: true }).first().click());
  await measure("Buscador de Invitados: escribir «mar»", type("guest-search", "mar"));
  await bar("Regalos")(); await settle();
  await page.getByTestId("go-add").filter({ visible: true }).first().click(); await settle();
  await measure("Buscador del catálogo: escribir «oll», con 100 regalos detrás", type("catalog-search", "oll"));
  await context.close();
}

await run(true);
for (let lap = 0; lap < LAPS; lap += 1) await run(false);
await browser.close();
const median = (values) => { const sorted = [...values].sort((a, b) => a - b); return Math.round(sorted[Math.floor(sorted.length / 2)] ?? 0); };
const table = [...rows.values()].map(({ js, task, ...row }) => ({ ...row, jsMs: median(js), jsMin: Math.round(Math.min(...js)), jsMax: Math.round(Math.max(...js)), taskMs: median(task) }));
writeFileSync(out, JSON.stringify({ laps: LAPS, cpu: CPU, latencyMs: LATENCY, table }, null, 2));
for (const row of table) console.log(`${row.name}\n   ocultos ${row.hidden} · visibles ${row.shown} · pedidos ${row.requests} · JS ${row.jsMs} ms (${row.jsMin}–${row.jsMax}) · hilo ${row.taskMs} ms`);
