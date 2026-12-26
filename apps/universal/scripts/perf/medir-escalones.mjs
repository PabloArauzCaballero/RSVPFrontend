/**
 * C2b · AN-13 y AN-4: pedidos al abrir cada pantalla en frío y cuántos escalones hacen (un escalón es un pedido que espera a otro). Se abre dos veces,
 * con 400 y con 1.600 ms por pedido: lo que crece el momento del último pedido, dividido entre la diferencia, son los escalones, sin la carga de la app.
 * Sobre la exportación de producción contra `mock-grande.ts`. Uso: node scripts/perf/medir-escalones.mjs <url> <salida.json>
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const [base = "http://localhost:8090", out = "escalones.json"] = process.argv.slice(2);
const C = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const [FAST, SLOW] = [400, 1600];
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const TOKEN = `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST"], organizationIds: ["o-1"], email_verified: true, exp: 4102444800 })}.x`;
const SCREENS = [["Inicio", `/inicio?c=${C}`], ["Inicio sin ?c=", "/inicio"], ["Invitados", `/invitados?c=${C}`], ["Respuestas", `/rsvp/reporte?c=${C}`], ["Regalos (100)", `/regalos?c=${C}`], ["Mis celebraciones", "/celebraciones?lista=1"]];
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

async function open(path, latency) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-BO" });
  const page = await context.newPage();
  const asked = []; let first = 0; let pending = 0; let quiet = Date.now();
  await page.route("https://done.example/**", (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" }));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/identity/auth/refresh") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: TOKEN, expiresIn: 3600 }) });
    first ||= Date.now(); pending += 1;
    asked.push({ at: Date.now() - first, path: url.pathname.replace("/api", "") + url.search });
    await new Promise((resolve) => setTimeout(resolve, latency));
    await route.continue().catch(() => undefined);
    pending -= 1; quiet = Date.now();
  });
  await page.goto(base + path);
  const limit = Date.now() + 30_000;
  while ((!first || pending > 0 || Date.now() - quiet < 700) && Date.now() < limit) await page.waitForTimeout(50);
  if (Date.now() >= limit) console.warn(`${path} con ${latency} ms no se quedó quieta en 30 s (${asked.length} pedidos)`);
  await context.close();
  // A read asked again is not one more step of opening.
  return asked.filter((entry, index) => asked.findIndex((other) => other.path === entry.path) === index);
}

const table = await Promise.all(SCREENS.map(async ([name, path]) => {
  const [fast, slow] = await Promise.all([open(path, FAST), open(path, SLOW)]);
  // The last request starts after `steps` answers.
  const steps = (Math.max(...slow.map((entry) => entry.at)) - Math.max(...fast.map((entry) => entry.at))) / (SLOW - FAST);
  return { name, requests: slow.length, steps: Math.round((steps + 1) * 10) / 10, asked: slow.map((entry) => `+${entry.at} ${entry.path.slice(0, 110)}`) };
}));
await browser.close();
writeFileSync(out, JSON.stringify(table, null, 2));
for (const row of table) console.log(`${row.name}: ${row.requests} pedidos, ${row.steps} escalones`);
