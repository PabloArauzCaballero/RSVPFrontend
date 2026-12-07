// Capturas antes/después del editor nativo a 390×844 en es-BO, en-US y pt-BR (Chrome real, react-native-web).
//   node capturas.cjs <salida> <origen-antes> <origen-después>
// «Antes» corre la base 8fc834ec con el Pressable de react-native-web parcheado SOLO en esa copia para hacer lo que hace el interop
// nativo de NativeWind en iOS/Android (un style función llega como `{}`); «después» corre esta rama sin parche.
// CHROMIUM_PATH elige el binario. Necesita los servidores de la sección «Repetir» del README.
const { chromium } = require("playwright");
const { mkdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const [out, before, after] = process.argv.slice(2);
const ID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const DOCUMENT = JSON.parse(readFileSync(join(__dirname, "../../../../apps/universal/e2e/fixtures/design-document.json"), "utf8"));
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: ID, name: "Mi invitación", draftVersion: 1, publishedVersion: null, hasUnpublishedChanges: false, document: DOCUMENT, createdAt: "2026-11-29T00:00:00Z", updatedAt: "2026-11-29T00:00:00Z" };

async function capture(browser, origin, locale, tag) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale, colorScheme: "light", reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.route("**/media/**", (route) => {
    const url = route.request().url();
    if (/\/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } });
    if (/\/media\/templates/.test(url)) return route.fulfill({ json: { items: [] } });
    if (/\/assets/.test(url)) return route.fulfill({ json: { items: [] } });
    return /design/.test(url) ? route.fulfill({ json: record }) : route.continue();
  });
  await page.goto(`${origin}/editor-nativo?c=${ID}`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("tool-templates").waitFor({ timeout: 120_000 });
  await page.getByTestId("preview-loading").waitFor({ state: "detached", timeout: 120_000 });
  const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
  await frame.locator(".cdesign-pages").first().waitFor({ timeout: 60_000 });
  // The «N» bubble is next dev's own indicator inside the preview, not part of the invitation: out of the picture.
  await frame.locator("body").evaluate(() => { for (const node of document.querySelectorAll("nextjs-portal")) node.remove(); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(out, `${tag}-${locale}-01-inicio.png`) });
  await frame.locator("body").evaluate(async () => { window.scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, `${tag}-${locale}-02-final.png`) });
  await context.close();
}

(async () => {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    for (const locale of ["es-BO", "en-US", "pt-BR"]) {
      await capture(browser, before, locale, "antes");
      await capture(browser, after, locale, "despues");
    }
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
