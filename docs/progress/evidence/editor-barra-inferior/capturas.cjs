// Capturas de la barra del invitado (P22) en la vista previa del editor, con esta rama sola y react-native-web SIN ningún parche
// (Chrome real, deviceScaleFactor 2):
//   node capturas.cjs <salida> [origen-app=http://localhost:8310] [origen-sitio=http://localhost:3000]
// - editor nativo 390×844 en es-BO, en-US y pt-BR: al abrir, al final de la invitación larga (lugar con mapa, como la e2e V-E) y,
//   en es-BO, con la hoja «Textos» abierta y en oscuro;
// - editor web /diseno 1280×800, claro y oscuro, lienzos «Móvil» y «Escritorio»;
// - control: la página del invitado /c/ana-y-luis a 390×844.
// CHROMIUM_PATH elige el binario. Necesita el mock de contrato, Expo web y seo-web de la sección «Comandos» del README.
const { chromium } = require("playwright");
const { mkdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const [out, app = "http://localhost:8310", site = "http://localhost:3000"] = process.argv.slice(2);
const ID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const DOCUMENT = JSON.parse(readFileSync(join(__dirname, "../../../../apps/universal/e2e/fixtures/design-document.json"), "utf8"));
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: ID, name: "Mi invitación", draftVersion: 1, publishedVersion: null, hasUnpublishedChanges: false, document: DOCUMENT, createdAt: "2026-11-29T00:00:00Z", updatedAt: "2026-11-29T00:00:00Z" };

/** The same routes as the e2e: the design from the fixture and (long) the celebration with every section and a marked place. */
async function routes(page, long) {
  await page.route("**/media/**", (route) => {
    const url = route.request().url();
    if (/\/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } });
    if (/\/media\/templates/.test(url) || /\/assets/.test(url)) return route.fulfill({ json: { items: [] } });
    return /design/.test(url) ? route.fulfill({ json: record }) : route.continue();
  });
  if (!long) return;
  await page.route("**/celebrations/event-types**", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    return route.fulfill({ response, json: { ...body, items: body.items.map((item) => ({ ...item, enabledSections: ["story", "schedule", "venues", "gifts", "rsvp"] })) } });
  });
  await page.route(`**/celebrations/${ID}`, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const celebration = await response.json();
    const main = { lat: -17.7712, lng: -63.1745, address: "Av. Mutualista, 3er anillo", forName: "Salón Los Tajibos", source: "pin" };
    return route.fulfill({ response, json: { ...celebration, content: { ...celebration.content, venueName: "Salón Los Tajibos", locations: { main } } } });
  });
}

/** The «N» bubble is next dev's own indicator inside the preview, not part of the invitation: out of the picture. */
const quiet = (frame) => frame.locator("body").evaluate(() => { for (const node of document.querySelectorAll("nextjs-portal")) node.remove(); });
const toEnd = (frame) => frame.locator("body").evaluate(async () => { window.scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });

async function nativeEditor(browser, locale, scheme) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale, colorScheme: scheme, reducedMotion: "reduce" });
  const page = await context.newPage();
  await routes(page, true);
  await page.goto(`${app}/editor-nativo?c=${ID}`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("tool-templates").waitFor({ timeout: 120_000 });
  await page.getByTestId("preview-loading").waitFor({ state: "detached", timeout: 120_000 });
  const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
  await frame.locator("div[data-dock]").waitFor({ timeout: 60_000 });
  await quiet(frame);
  await page.waitForTimeout(800);
  const tag = `editor-${locale}-390x844${scheme === "dark" ? "-oscuro" : ""}`;
  await page.screenshot({ path: join(out, `${tag}-01-inicio.png`) });
  await toEnd(frame);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, `${tag}-02-final.png`) });
  if (locale === "es-BO" && scheme === "light") {
    await page.getByTestId("tool-texts").click();
    await page.getByTestId("sheet-texts").waitFor();
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(out, `${tag}-03-hoja-abierta.png`) });
  }
  await context.close();
}

async function webEditor(browser, scheme) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: "es-BO", colorScheme: scheme, reducedMotion: "reduce" });
  const page = await context.newPage();
  await routes(page, false);
  await page.goto(`${app}/diseno?c=${ID}`, { waitUntil: "domcontentloaded" });
  await page.locator(".de-stage").waitFor({ timeout: 120_000 });
  for (const [canvas, name] of [["Móvil", "movil"], ["Escritorio", "escritorio"]]) {
    await page.getByText(canvas, { exact: true }).click();
    const frame = page.getByTestId("live-preview").frameLocator("iframe");
    await frame.locator("div[data-dock]").waitFor({ timeout: 60_000 });
    await quiet(frame);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(out, `diseno-1280x800-${scheme === "dark" ? "oscuro" : "claro"}-${name}.png`) });
  }
  await context.close();
}

async function guestPage(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-BO", colorScheme: "light", reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${site}/c/ana-y-luis`, { waitUntil: "domcontentloaded" });
  await page.locator("div[data-dock]").waitFor({ timeout: 120_000 });
  await page.evaluate(() => { for (const node of document.querySelectorAll("nextjs-portal")) node.remove(); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(out, "invitado-c-slug-es-BO-390x844.png") });
  await context.close();
}

(async () => {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    for (const locale of ["es-BO", "en-US", "pt-BR"]) await nativeEditor(browser, locale, "light");
    await nativeEditor(browser, "es-BO", "dark");
    for (const scheme of ["light", "dark"]) await webEditor(browser, scheme);
    await guestPage(browser);
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
