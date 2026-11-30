// Captures what the old native screen loaded in its web view: the web editor at /diseno, at phone sizes (no app header: the
// app drew its own bar and «Volver» above it). Same contract mock and design fixture as the native captures.
const { chromium } = require("/home/user/RSVPFrontend/node_modules/playwright");
const fs = require("fs");
const path = require("path");
const out = process.argv[2];
const DOC = JSON.parse(fs.readFileSync("/home/user/RSVPFrontend/apps/universal/e2e/fixtures/design-document.json", "utf8"));
const ID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: ID, name: "Mi invitación", draftVersion: 1, publishedVersion: null, hasUnpublishedChanges: false, document: DOC, createdAt: "2026-11-29T00:00:00Z", updatedAt: "2026-11-29T00:00:00Z" };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  for (const [w, h] of [[375, 667], [390, 844]]) for (const scheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: scheme, locale: "es-BO", hasTouch: true, isMobile: true });
    await page.route("**/media/**", (route) => { const url = route.request().url(); if (/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } }); if (/templates/.test(url)) return route.fulfill({ json: { items: [] } }); return /design/.test(url) ? route.fulfill({ json: record }) : route.continue(); });
    await page.goto(`http://localhost:8310/diseno?c=${ID}`, { waitUntil: "networkidle" });
    await page.waitForSelector(".de-stage", { timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(out, `antes-${w}x${h}-${scheme}-01-editor.png`) });
    const tab = page.getByRole("tab", { name: "Secciones" });
    if (await tab.count()) { await tab.click(); await page.waitForTimeout(800); await page.screenshot({ path: path.join(out, `antes-${w}x${h}-${scheme}-02-secciones.png`) }); }
    await page.close();
  }
  await browser.close();
})().catch((error) => { console.error(error); process.exit(1); });
