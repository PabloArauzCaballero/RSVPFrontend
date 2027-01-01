// V-E · Capturas del editor nativo dibujado por react-native-web en Chrome (/editor-nativo, solo builds de desarrollo) con la
// celebración del mock de contrato más un lugar con punto (Av. Mutualista). Necesita el mock (28300), Expo web con token (8310) y
// seo-web (3000) como en README.md. Uso: node capturas.cjs <carpeta-salida> [390x844-light]  (DOC=<plantilla.json> para otra plantilla)
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");

const OUT = process.argv[2];
const ONLY = process.argv[3];
mkdirSync(OUT, { recursive: true });
const ID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const RAW = JSON.parse(readFileSync(process.env.DOC || join(__dirname, "../../../../apps/universal/e2e/fixtures/design-document.json"), "utf8")); const DOCUMENT = RAW.theme ?? RAW;
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: ID, name: "Mi invitación", draftVersion: 1, publishedVersion: null, hasUnpublishedChanges: false, document: DOCUMENT, createdAt: "2026-11-29T00:00:00Z", updatedAt: "2026-11-29T00:00:00Z" };
const TEMPLATES = [
  { id: "t-classic", name: "Clásico marfil", status: "PUBLISHED", version: 1, publishedAt: null, eventTypeTags: ["wedding"], layout: "classic", theme: { palette: { canvas: "#FFFBF4", surface: "#FFFFFF", text: "#302C28", accent: "#865E36", muted: "#6F665D" }, typography: { heading: "Georgia, serif", body: "Arial, sans-serif" }, sectionStyle: "bands" }, sectionOrder: ["story", "schedule", "rsvp"] },
  { id: "t-minimal", name: "Minimalista", status: "PUBLISHED", version: 1, publishedAt: null, eventTypeTags: ["wedding"], layout: "minimal", theme: { palette: { canvas: "#FFFFFF", surface: "#F7F7F5", text: "#1C1C1A", accent: "#2F5D50", muted: "#5F5F5A" }, typography: { heading: "Arial, sans-serif", body: "Arial, sans-serif" }, sectionStyle: "plain" }, sectionOrder: ["schedule", "story"] }
];
// El entorno donde se tomaron bloqueaba tile.openstreetmap.org: TILE=<png> sustituye cada tesela por esa imagen (sin TILE, teselas reales).
const TILE = process.env.TILE ? readFileSync(process.env.TILE) : null;
const POINT = { lat: -17.7712, lng: -63.1745, address: "Av. Mutualista, 3er anillo", reference: "Frente al surtidor", forName: "Salón Los Tajibos", source: "pin" };
const CONTENT = {
  venueName: "Salón Los Tajibos",
  locations: { main: POINT },
  story: "Nos conocimos en Santa Cruz.\n\nCinco años después, decimos que sí.",
  schedule: [{ id: "s1", title: "Ceremonia", startsAt: "2026-12-19T23:00:00.000Z", venueKey: "main" }, { id: "s2", title: "Fiesta", startsAt: "2026-12-20T02:00:00.000Z", venueKey: "main" }]
};

async function open(page, width, height, scheme) {
  let draftVersion = 1;
  await page.route("**/media/**", (route) => {
    const request = route.request();
    const url = request.url();
    if (/\/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } });
    if (/\/media\/templates/.test(url)) return route.fulfill({ json: { items: TEMPLATES } });
    if (/\/assets/.test(url)) return route.fulfill({ json: { items: [] } });
    if (request.method() === "PUT" && /\/draft/.test(url)) { draftVersion += 1; return route.fulfill({ json: { ...record, draftVersion } }); }
    return /design/.test(url) ? route.fulfill({ json: record }) : route.continue();
  });
  await page.route(`**/celebrations/event-types**`, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.items = body.items.map((item) => ({ ...item, enabledSections: ["story", "schedule", "venues", "gifts", "rsvp"] }));
    return route.fulfill({ response, json: body });
  });
  await page.route(`**/celebrations/${ID}`, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const celebration = await response.json();
    return route.fulfill({ response, json: { ...celebration, content: { ...celebration.content, ...CONTENT } } });
  });
  // El entorno de la sesión bloquea tile.openstreetmap.org (403 del proxy): cada tesela se sustituye por un gris liso de prueba.
  if (TILE) await page.route("https://tile.openstreetmap.org/**", (route) => route.fulfill({ contentType: "image/png", body: TILE }));
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  await page.goto(`http://localhost:8310/editor-nativo?c=${ID}`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("tool-templates").waitFor({ timeout: 120000 });
  await page.getByTestId("editor-preview").getByTestId("preview-loading").waitFor({ state: "detached", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
}

(async () => {
  const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  for (const [width, height] of [[390, 844], [375, 667]]) {
    for (const scheme of ["light", "dark"]) {
      const tag = `${width}x${height}-${scheme}`;
      if (ONLY && ONLY !== tag) continue;
      const context = await browser.newContext({ locale: "es-BO", viewport: { width, height } });
      const page = await context.newPage();
      await open(page, width, height, scheme);
      await page.screenshot({ path: join(OUT, `${tag}-01-editor.png`) });
      const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
      const venues = frame.locator("#venues");
      if (await venues.count()) {
        await venues.evaluate((node) => node.scrollIntoView({ block: "start" }));
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(OUT, `${tag}-02-lugar.png`) });
        await frame.locator("body").evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForTimeout(800);
        await page.screenshot({ path: join(OUT, `${tag}-02b-final.png`) });
      }
      for (const [index, tool] of ["templates", "texts", "sections", "style", "publish"].entries()) {
        await page.getByTestId(`tool-${tool}`).click();
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(OUT, `${tag}-0${index + 3}-${tool}.png`) });
      }
      await page.getByTestId("tool-publish").click();
      await context.close();
    }
  }
  await browser.close();
})().catch((error) => { console.error(error); process.exit(1); });
