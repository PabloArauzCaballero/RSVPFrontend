// Carril D (D-11) · the administrator's gift ideas, the «Otro» queue and the type of a category in a real Chromium against the REAL backend of RSVPBackend
// e2e/gateway/regalos-libres-stack.mjs (Kong 3.9.1 and the built services), after its admin-catalogo-live.mjs left the data in live.json. Never a shared server.
//   EXPO_PUBLIC_API_URL=http://localhost:18000 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<tokens.admin of live.json> npx expo start --web --port 8200
//   EVIDENCE_DIR=<folder> node scripts/live/admin-catalogo.mjs <live.json> admin|matrix|host
// admin: the whole flow, once, at 390 px. matrix: the four views in 360, 390, 768 and 1280 px, light and dark, es-BO and en-US, with axe, sideways overflow
// and touch targets. host (with tokens.host in the app): the gift that has a deactivated idea still shows its name, and «Otro» is there.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const [, , file, walk = "admin"] = process.argv;
if (!file) throw new Error("Give the live.json of RSVPBackend e2e/gateway/regalos-libres-stack.mjs.");
const live = JSON.parse(readFileSync(file, "utf8"));
const SHOTS = process.env.EVIDENCE_DIR ?? ".";
mkdirSync(SHOTS, { recursive: true });
const APP = process.env.APP_URL ?? "http://localhost:8200";
const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const failures = [];
async function open({ width = 390, height = 844, scheme = "light", locale = "es-BO" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, locale, timezoneId: "America/La_Paz", deviceScaleFactor: 2, reducedMotion: "reduce", hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (error) => failures.push(`pageerror ${error.message}`));
  page.on("response", (response) => { if (response.status() >= 400) console.log("HTTP", response.status(), response.request().method(), new URL(response.url()).pathname); });
  return page;
}
const id = (page, testID) => page.getByTestId(testID).filter({ visible: true }).last();
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
async function check(page, name) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  // A row of a long list that the fixed bar of the phone covers at this scroll position measures less than it is: only that node is left out, and counted.
  const covered = (selector) => page.evaluate((css) => { const box = document.querySelector(css)?.getBoundingClientRect(); if (!box) return false; const top = document.elementFromPoint(box.x + box.width / 2, box.bottom - 2); return top !== null && !document.querySelector(css).contains(top); }, selector);
  const violations = [];
  for (const violation of result.violations) {
    const nodes = [];
    for (const node of violation.nodes) if (violation.id !== "target-size" || !(await covered(node.target.at(-1)))) nodes.push(node);
    if (nodes.length < violation.nodes.length) console.log(`${name}: ${violation.nodes.length - nodes.length} fila(s) bajo la barra fija`);
    if (nodes.length) violations.push({ ...violation, nodes });
  }
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  // The controls of the content; the frame of the app (bar, tabs) is measured by its own scripts.
  const small = await page.evaluate(() => [...document.querySelectorAll("main button, main [role=button], main [role=radio], main [role=checkbox], [role=dialog] [role=button], [role=dialog] button, [role=dialog] [role=radio], [role=dialog] [role=checkbox]")]
    .map((node) => ({ name: node.getAttribute("aria-label") ?? node.textContent, box: node.getBoundingClientRect() })).filter(({ box }) => box.width > 0 && box.height < 44).map(({ name: text, box }) => `${text} ${Math.round(box.height)}px`));
  const found = [...violations.map((v) => `axe ${v.id} (${v.impact}) ×${v.nodes.length} ${v.nodes[0].html.slice(0, 160)}`), ...(sideways > 0 ? [`overflow ${sideways}px`] : []), ...small.map((text) => `small ${text}`)];
  console.log(`${name}: ${found.length ? found.join("\n  ") : "ok"}`);
  failures.push(...found.map((text) => `${name}: ${text}`));
}

const walks = {
  async admin() {
    const page = await open();
    await page.goto(`${APP}/admin/ideas-regalo`);
    await page.getByRole("button", { name: /^Editar Juego de vajilla/ }).waitFor();
    await shot(page, "1-ideas");
    await id(page, "view-queue").click();
    await id(page, "convert-para la mascota").waitFor();
    await shot(page, "2-escritas-por-anfitriones");
    await id(page, "convert-para la mascota").click();
    await id(page, "queue-outcome").waitFor();
    console.log("un toque:", (await id(page, "queue-outcome").textContent()).slice(0, 90));
    await shot(page, "3-convertida");
    await id(page, "queue-complete").click();
    await id(page, "save-idea").waitFor();
    await page.getByLabel("Nombre en inglés").fill("For the pet");
    await id(page, "idea-events-WEDDING").click();
    await id(page, "idea-price").fill("120,50");
    await shot(page, "4-completar");
    await id(page, "save-idea").click();
    await page.getByText("Guardado.").waitFor();
    await id(page, "dismiss-clases de baile").click();
    await id(page, "queue-undo").click();
    await id(page, "dismiss-clases de baile").waitFor();
    // An idea with that name exists and is deactivated: it says so, the text stays, and one touch turns it on and uses it.
    const { asleep, asleepCode } = live.adminCatalogo;
    await id(page, `convert-${asleep.toLowerCase()}`).click();
    await id(page, "queue-activate").waitFor();
    console.log("inactiva:", await id(page, "queue-outcome").textContent());
    assert.equal(await page.getByTestId(`own-${asleep.toLowerCase()}`).count(), 1);
    await shot(page, "3b-idea-inactiva");
    await id(page, "queue-activate").click();
    await id(page, "queue-complete").waitFor();
    console.log("activada:", await id(page, "queue-outcome").textContent());
    await page.getByTestId(`own-${asleep.toLowerCase()}`).waitFor({ state: "detached" });
    const offered = await (await fetch(`${live.gateway}/providers/gift-ideas`)).json();
    assert.ok(offered.items.some((idea) => idea.code === asleepCode && idea.active), "hosts are offered it");
    // A category cannot go while products use the idea: the server says how many.
    await id(page, "view-ideas").click();
    await page.getByRole("button", { name: /^Editar Juego de vajilla/ }).click();
    await id(page, "idea-categories-TABLEWARE").click();
    await id(page, "save-idea").click();
    await id(page, "idea-category-in-use").waitFor();
    console.log("en uso:", await id(page, "idea-category-in-use").textContent());
    await id(page, "idea-category-in-use").scrollIntoViewIfNeeded();
    await shot(page, "5-categoria-en-uso");
    await id(page, "catalog-cancel").click();
    await page.goto(`${APP}/admin/categorias`);
    await page.getByRole("button", { name: /^Editar Pastelería/ }).click();
    await id(page, "category-type-SERVICE").click();
    console.log("tipo:", await id(page, "category-type-blocked").textContent());
    await shot(page, "6-tipo-bloqueado");
    assert.ok(await id(page, "save-category").isDisabled());
  },
  async matrix() {
    const cases = [[360, 780, "light", "es-BO"], [390, 844, "dark", "en-US"], [768, 1024, "light", "en-US"], [1280, 800, "dark", "es-BO"]];
    await Promise.all(cases.map(async ([width, height, scheme, locale]) => {
      const name = `${width}-${scheme}-${locale}`;
      const page = await open({ width, height, scheme, locale });
      await page.goto(`${APP}/admin/ideas-regalo`);
      await page.getByTestId("catalog-search").filter({ visible: true }).waitFor();
      await check(page, `ideas ${name}`); await shot(page, `m-ideas-${name}`);
      await id(page, "view-queue").click();
      await page.locator('[data-testid^="convert-"]').first().waitFor();
      await check(page, `cola ${name}`); await shot(page, `m-cola-${name}`);
      await id(page, "new-idea").click();
      await id(page, "idea-categories-TABLEWARE").waitFor();
      await check(page, `editor ${name}`); await shot(page, `m-editor-${name}`);
      await page.goto(`${APP}/admin/categorias`);
      await page.locator("main").getByRole("listitem").getByRole("button").first().click();
      await id(page, "category-type-BOTH").waitFor();
      await check(page, `categoria ${name}`); await shot(page, `m-categoria-${name}`);
    }));
  },
  async host() {
    const page = await open();
    const { celebration, inactiveGift, inactiveName } = live.adminCatalogo;
    await page.goto(`${APP}/regalos/${inactiveGift}?c=${celebration}`);
    await id(page, "own-kind").getByText(inactiveName).waitFor();
    await id(page, "own-kind").scrollIntoViewIfNeeded();
    await shot(page, "7-anfitrion-idea-desactivada");
    const kind = await id(page, "own-kind").textContent();
    console.log("tipo del regalo con la idea desactivada:", kind);
    assert.ok(kind.includes(inactiveName), kind);
    await id(page, "own-kind").click();
    await page.getByText("Otro…").first().waitFor();
    await shot(page, "8-anfitrion-tipos");
    await id(page, "own-kind-search").fill("telescopio");
    await page.getByRole("radio", { name: "Otro…" }).waitFor();
    await shot(page, "9-anfitrion-sin-resultados");
    await page.getByRole("radio", { name: "Otro…" }).click();
    assert.equal(await id(page, "own-category").inputValue(), "telescopio");
    await id(page, "own-category").scrollIntoViewIfNeeded();
    await shot(page, "10-anfitrion-otro");
    console.log("«telescopio» → Otro… →", await id(page, "own-category").inputValue());
  }
};
try { await walks[walk](); } finally { await browser.close(); }
if (failures.length) { console.log(`${failures.length} problems`); process.exitCode = 1; } else console.log("sin problemas");
