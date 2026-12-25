// V4-d · PF-4 in Chromium against the REAL Celebration and Guest/RSVP services (`pegar-lista-backend-local.mjs`): the connection is cut 100 ms
// into the import while Guest keeps saving, and the host presses the button again 30, 700 or 1200 ms after the app says it failed. What is saved
// is read from the service, never from the screen.
//   WORLD=<file of the stack> [APP=http://localhost:8430] [WAYS=pegar,csv] [SIZES=300,1000] [WAITS=30,700,1200] node scripts/live/importar-sin-repetir-live.mjs
//   [SILENT=1] with the stack in REUSE_CONNECTIONS=1: one press only, and it is the browser that sends the cut request again without telling the app.
//   The app runs with EXPO_PUBLIC_API_URL=<api of WORLD> and EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token of WORLD>.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const APP = process.env.APP ?? "http://localhost:8430";
const world = JSON.parse(readFileSync(process.env.WORLD ?? "", "utf8"));
const options = (name, fallback) => (process.env[name] ?? fallback).split(",");
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const list = async (id) => { const answer = await fetch(`${world.api}/guests/celebrations/${id}/guest-list?limit=1`, { headers: { authorization: `Bearer ${world.token}` } }); assert.equal(answer.status, 200); return answer.json(); };
const imports = async () => (await fetch(`${world.api}/__imports`)).json();
const saving = async () => (await imports()).saving;
/** How many the service has once no import is running and its list caught up. */
const saved = async (id) => { for (let n = 0; n < 150; n += 1) { if (await saving() === 0) { const now = await list(id); if (now.freshness.pendingEvents === 0) return now.total; } await sleep(200); } throw new Error("the list never settled"); };
const phone = (n) => String(71_000_000 + n);
const TEXT = { pegar: (size) => Array.from({ length: size }, (_, n) => `Persona ${n + 1}a ${phone(n)}`).join("\n"), csv: (size) => ["name,phone,locale,allowedCompanions", ...Array.from({ length: size }, (_, n) => `Persona ${n + 1}a,${phone(n)},,`)].join("\n") };

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const free = [...world.celebrations];
let failures = 0;
async function scene(way, size, wait) {
  const celebration = free.shift(); assert.ok(celebration, "no celebrations left: restart the stack");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-BO", timezoneId: "America/La_Paz", reducedMotion: "reduce" });
  const page = await context.newPage(); page.setDefaultTimeout(30_000);
  const keys = []; page.on("request", (sent) => { if (sent.method() === "POST" && sent.url().endsWith("/guests/import")) keys.push(sent.headers()["idempotency-key"] ?? null); });
  const by = (testId) => page.getByTestId(testId);
  const button = by(way === "csv" ? "run-import" : "save-list").and(page.locator(':not([aria-disabled="true"])'));
  const done = by(way === "csv" ? "import-summary" : "paste-saved");
  try {
    await page.goto(`${APP}/invitados/importar?c=${celebration}`, { waitUntil: "domcontentloaded" });
    await by("paste-input").waitFor({ timeout: 90_000 });
    if (way === "csv") { await by("use-csv").click(); await by("csv-input").fill(TEXT.csv(size)); }
    else { await by("paste-input").fill(TEXT.pegar(size)); await by("review-list").click(); await by("paste-review").waitFor(); }
    await fetch(`${world.api}/__cut`, { method: "POST" });
    const before = (await imports()).arrived;
    if (process.env.SILENT === "1") {
      await button.click(); await done.waitFor();
      const total = await saved(celebration); const arrived = (await imports()).arrived - before; const ok = total === size && arrived === 2;
      if (!ok) failures += 1;
      console.log(`${ok ? "OK " : "MAL"} ${way.padEnd(5)} ${String(size).padStart(4)} personas · un solo toque · pedidos de la app ${keys.length}, llegaron al servidor ${arrived} · en la base ${total}`);
      await context.close(); return;
    }
    const cut = page.waitForEvent("requestfailed", (sent) => sent.url().endsWith("/guests/import"));
    await button.click(); await cut;
    await button.waitFor(); await sleep(wait);
    const still = await saving() > 0;
    // Like a person: if the app says it could not check who got in, press again until it says how it ended.
    let presses = 0;
    for (; presses < 20 && !await done.isVisible(); presses += 1) { await button.click(); await Promise.race([done.waitFor(), sleep(400).then(() => button.waitFor())]).catch(() => undefined); }
    await done.waitFor();
    const total = await saved(celebration);
    const ok = total === size && new Set(keys).size === 1 && keys[0] !== null;
    if (!ok) failures += 1;
    console.log(`${ok ? "OK " : "MAL"} ${way.padEnd(5)} ${String(size).padStart(4)} personas · toque a los ${String(wait).padStart(4)} ms · servidor ${still ? "todavía guardando" : "ya había guardado"} · toques ${presses} · envíos ${keys.length}, claves distintas ${new Set(keys).size} · en la base ${total} · pantalla «${(await done.innerText()).split("\n")[0]}»`);
  } catch (error) { failures += 1; console.log(`MAL ${way} ${size} ${wait}: ${String(error.message ?? error).slice(0, 300)}`); }
  await context.close();
}
for (const way of options("WAYS", "pegar,csv")) for (const size of options("SIZES", "300,1000")) for (const wait of options("WAITS", "30,700,1200")) await scene(way, Number(size), Number(wait));
await browser.close();
process.exitCode = failures === 0 ? 0 : 1;
