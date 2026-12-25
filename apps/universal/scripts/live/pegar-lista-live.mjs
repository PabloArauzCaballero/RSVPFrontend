// AN-5 · V4-b · PF-4 in Chromium against the REAL Celebration and Guest/RSVP services (`pegar-lista-backend-local.mjs`). What is saved is
// read from the service, never from the screen. The lost answer is a real one: the request reaches the service, which saves, and only the
// answer is replaced by a 504 on its way back to the browser.
//   WORLD=<file of the stack> [APP=http://localhost:8430] [CHROMIUM_PATH=…] node scripts/live/pegar-lista-live.mjs <output folder>
//   The app runs with EXPO_PUBLIC_API_URL=<api of WORLD> and EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token of WORLD>.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

const APP = process.env.APP ?? "http://localhost:8430";
const world = JSON.parse(readFileSync(process.env.WORLD ?? "", "utf8"));
const out = process.argv[2] ?? "/tmp/c2a-live";
mkdirSync(out, { recursive: true });
const MODES = {
  "390-claro-es": { width: 390, height: 844, colorScheme: "light", locale: "es-BO" }, "360-oscuro-en": { width: 360, height: 780, colorScheme: "dark", locale: "en-US" },
  "768-claro-en": { width: 768, height: 1024, colorScheme: "light", locale: "en-US" }, "1280-oscuro-es": { width: 1280, height: 900, colorScheme: "dark", locale: "es-BO" }
};
const list = async (id) => {
  const people = [];
  for (;;) {
    const answer = await fetch(`${world.api}/guests/celebrations/${id}/guest-list?limit=100&offset=${people.length}`, { headers: { authorization: `Bearer ${world.token}` } });
    assert.equal(answer.status, 200);
    const page = await answer.json(); people.push(...page.items);
    if (page.items.length === 0 || people.length >= page.total) return { people, pending: page.freshness.pendingEvents };
  }
};
/** What the service has once its list caught up. */
const saved = async (id) => { for (let n = 0; n < 100; n += 1) { const now = await list(id); if (now.pending === 0) return now.people.map((guest) => `${guest.name} ${guest.phone}`).sort(); await new Promise((done) => setTimeout(done, 200)); } throw new Error("the list never settled"); };
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const report = [];
const free = [...world.celebrations];

async function scene(mode, id, body) {
  const { width, height, ...rest } = MODES[mode];
  const celebration = free.shift(); assert.ok(celebration, "no celebrations left: restart the stack");
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: "reduce", timezoneId: "America/La_Paz", ...rest });
  const page = await context.newPage(); page.setDefaultTimeout(30_000);
  const errors = []; page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
  const net = { loseAnswer: false, readsFail: false, posts: 0 };
  const lost = { status: 504, contentType: "application/problem+json", headers: { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" }, body: JSON.stringify({ type: "about:blank", title: "Gateway Timeout", status: 504 }) };
  await page.route(/\/guests\/import$/, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    net.posts += 1;
    if (!net.loseAnswer) return route.continue();
    net.loseAnswer = false;
    const answer = await route.fetch(); assert.equal(answer.status(), 200);
    return route.fulfill(lost);
  });
  await page.route(/\/guest-list(\?|$)/, (route) => (net.readsFail && route.request().method() === "GET" ? route.fulfill(lost) : route.continue()));
  const by = (testId) => page.getByTestId(testId);
  const look = async (name) => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, `${name}: overflows`);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    assert.deepEqual(axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 200)}`), [], `${name}: axe`);
    await page.screenshot({ path: `${out}/${name}--${mode}.png` });
  };
  const review = async (text) => { await by("paste-input").fill(text); await by("review-list").click(); await by("paste-review").waitFor(); };
  const save = () => by("save-list").and(page.locator(':not([aria-disabled="true"])')).click();
  try {
    await page.goto(`${APP}/invitados/importar?c=${celebration}`, { waitUntil: "domcontentloaded" });
    await by("paste-input").waitFor({ timeout: 90_000 });
    const detail = await body({ page, by, net, look, review, save, celebration });
    assert.deepEqual(errors, [], "page errors");
    report.push({ mode, id, ok: true, ...detail });
  } catch (error) {
    report.push({ mode, id, ok: false, error: String(error.message ?? error).slice(0, 600) });
    await page.screenshot({ path: `${out}/FALLA-${id}--${mode}.png` }).catch(() => undefined);
  }
  console.log(JSON.stringify(report.at(-1)));
  await context.close();
}

for (const mode of Object.keys(MODES)) await Promise.all([
  scene(mode, "guardar-50", async ({ by, net, look, review, save, celebration }) => {
    await review(["1- Marta Quispe 71234567", "72345678 Luis Mamani", ...Array.from({ length: 48 }, (_, n) => `Persona ${n + 1}ª ${71230000 + n}`)].join("\n"));
    await look("real-revisar"); await save(); await by("paste-saved").waitFor();
    const people = await saved(celebration);
    assert.equal(people.length, 50); assert.ok(people.includes("Marta Quispe +59171234567")); assert.equal(net.posts, 1);
    return { saved: people.length, posts: net.posts };
  }),
  scene(mode, "respuesta-perdida-sin-lectura", async ({ by, net, look, review, save, celebration }) => {
    await review("Ana 71234567\nBeto 72345678");
    net.loseAnswer = true; await save(); await by("paste-review").getByRole("button", { name: /Reintentar|Try again|Retry/i }).waitFor();
    net.readsFail = true; await save(); await by("paste-unverified").waitFor();
    await look("real-sin-comprobar"); assert.equal(net.posts, 1);
    net.readsFail = false; await saved(celebration); await save(); await by("paste-saved").waitFor();
    assert.match(await by("paste-saved").innerText(), /\b2\b/); await look("real-recuperado");
    const people = await saved(celebration);
    assert.deepEqual(people, ["Ana +59171234567", "Beto +59172345678"]); assert.equal(net.posts, 1);
    return { saved: people.length, posts: net.posts };
  }),
  scene(mode, "agregar-igual-respuesta-perdida", async ({ by, net, review, save, celebration }) => {
    await review("Ana 71234567\nLuis 71234567"); await by("keep-2").click();
    net.loseAnswer = true; await save(); await by("paste-review").getByRole("button", { name: /Reintentar|Try again|Retry/i }).waitFor();
    await saved(celebration); await save(); await by("paste-saved").waitFor();
    const people = await saved(celebration);
    assert.deepEqual(people, ["Ana +59171234567", "Luis +59171234567"]); assert.equal(net.posts, 1);
    return { saved: people.length, posts: net.posts };
  }),
  scene(mode, "csv-v4b", async ({ page, by, look, celebration }) => {
    await by("paste-input").fill("Marta 71234567"); await by("use-csv").click();
    await by("csv-input").fill("name,email,phone,locale,allowedCompanions\nCarla Rojas,,77377232,es-BO,1\nBo,,12345678,,");
    await by("run-import").click(); await by("import-summary").waitFor(); await by("import-error-3").waitFor();
    assert.match(await by("import-summary").innerText(), /^1 (importado, 1 con error, de 2 filas|imported, 1 with an error, out of 2 rows)\.$/);
    await look("real-csv");
    const people = await saved(celebration);
    assert.deepEqual(people, ["Carla Rojas +59177377232"]);
    return { saved: people.length, url: new URL(page.url()).pathname };
  })
]);
await browser.close();
writeFileSync(`${out}/resultado.json`, `${JSON.stringify(report, null, 1)}\n`);
console.log(`${report.filter((entry) => entry.ok).length}/${report.length}`);
process.exitCode = report.every((entry) => entry.ok) ? 0 : 1;
