// C2b · AN-2 in Chromium against the REAL Celebration and Guest/RSVP services (`pegar-lista-backend-local.mjs`): 150 guests, more than one page of
// the service. Shows what the service itself answers (whole words, order of identifiers) and what the app does with the whole list.
//   WORLD=<file of the stack> APP=<production export behind e2e/real/static-server.mjs, with /api on the stack> [CHROMIUM_PATH=…] \
//   node scripts/live/lista-completa-live.mjs <output folder>
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const APP = process.env.APP ?? "http://localhost:8503";
const world = JSON.parse(readFileSync(process.env.WORLD ?? "", "utf8"));
const out = process.argv[2] ?? "/tmp/c2b-live"; mkdirSync(out, { recursive: true });
const id = world.celebrations.at(-1);
const call = async (method, path, body) => { const answer = await fetch(`${world.api}${path}`, { method, headers: { authorization: `Bearer ${world.token}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: answer.status, json: await answer.json().catch(() => null) }; };
const G = `/guests/celebrations/${id}`;
const FIRST = ["Marta", "Óscar", "Ñusta", "Álvaro", "Nora", "Zoe", "Beatriz", "Íñigo", "Úrsula", "Mario"]; const LAST = ["Quispe", "Núñez", "Peña", "Arce", "Vaca"];
const names = Array.from({ length: 150 }, (_, n) => `${FIRST[n % 10]} ${LAST[(n * 3) % 5]} ${String(n + 1).padStart(3, "0")}`);
const settled = async (total) => { for (let n = 0; n < 100; n += 1) { const { json } = await call("GET", `${G}/guest-list?limit=1`); if (json.total === total && json.freshness.pendingEvents === 0) return; await new Promise((done) => setTimeout(done, 200)); } throw new Error("the list never settled"); };
const before = await call("GET", `${G}/guest-list?limit=1`);
if (before.json.total === 0) { const made = await call("POST", `${G}/guests/import`, { csv: ["name,phone,locale,allowedCompanions", ...names.map((name, n) => `${name},+5917${String(1_000_000 + n)},es-BO,0`)].join("\n") }); assert.equal(made.status, 200); assert.equal(made.json.importedCount, 150, JSON.stringify(made.json).slice(0, 300)); }
await settled(150);
const search = async (text) => (await call("GET", `${G}/guest-list?limit=100&search=${encodeURIComponent(text)}`)).json.total;
const firstPage = (await call("GET", `${G}/guest-list?limit=100`)).json.items.map((guest) => guest.name);
console.log(`servicio: search=mar → ${await search("mar")}, search=marta → ${await search("marta")}; ¿en orden alfabético? ${JSON.stringify(firstPage) === JSON.stringify([...firstPage].sort((a, b) => a.localeCompare(b, "es")))}`);

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
for (const [mode, options] of Object.entries({ "390-claro-es": { viewport: { width: 390, height: 844 }, colorScheme: "light", locale: "es-BO" }, "360-oscuro-en": { viewport: { width: 360, height: 780 }, colorScheme: "dark", locale: "en-US" }, "1280-claro-es": { viewport: { width: 1280, height: 800 }, colorScheme: "light", locale: "es-BO" } })) {
  const context = await browser.newContext({ ...options, timezoneId: "America/La_Paz" });
  const page = await context.newPage(); page.setDefaultTimeout(30_000);
  const asked = [];
  page.on("request", (request) => { const url = new URL(request.url()); if (url.pathname.endsWith("/guest-list")) asked.push(url.search); });
  await page.route("**/api/identity/auth/refresh", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: world.token, expiresIn: 3600 }) }));
  await page.goto(`${APP}/invitados?c=${id}`);
  const by = (testId) => page.getByTestId(testId).filter({ visible: true }).first();
  await by("guest-totals").waitFor();
  assert.match(await by("status-ALL").getAttribute("aria-label"), /^150 /);
  assert.deepEqual([...asked].sort(), ["?limit=100&offset=0", "?limit=100&offset=100"]);
  const shown = () => page.getByRole("listitem").filter({ visible: true }).evaluateAll((rows) => rows.map((row) => /[\p{L}]+ [\p{L}]+ \d{3}/u.exec(row.textContent.replace(/^[\p{Lu}]{2}(?=\p{Lu}\p{Ll})/u, ""))?.[0]));
  const inOrder = [...names].sort((a, b) => a.localeCompare(b, "es"));
  const top = (await shown()).slice(0, 10);
  assert.deepEqual(top, inOrder.slice(0, 10));
  for (const [typed, expected] of [["mar", names.filter((name) => /mar/i.test(name))], ["NUNEZ osc", names.filter((name) => /Óscar Núñez/.test(name))]]) {
    await by("guest-search").fill(typed);
    await page.waitForFunction((count) => [...document.querySelectorAll('[data-testid="found-count"]')].some((node) => node.textContent.startsWith(`${count} `)), expected.length);
  }
  assert.equal(asked.length, 2, "searching asks the service for nothing");
  await page.screenshot({ path: `${out}/lista-completa-${mode}.png` });
  console.log(`${mode}: 150 personas en 2 pedidos, orden alfabético y búsqueda por partes: bien`);
  await context.close();
}
await browser.close();
