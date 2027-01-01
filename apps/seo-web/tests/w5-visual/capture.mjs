// W5 · captures «Escribir por WhatsApp» of the public site (microsite and offer page) on the PRODUCTION build against the contract fixture,
// at 390×844 light and dark in es-BO and en-US, plus 360, 768 and 1280, with axe, into docs/progress/evidence/w5-contactar-proveedor/web/.
// Start first (from apps/seo-web): node scripts/fixture-api.mjs (PORT=28121), node tests/w5-visual/fixture.mjs, and the built site on :3120:
//   NEXT_DIST_DIR=.next-w5 RSVP_API_URL=http://localhost:28120 NEXT_PUBLIC_API_URL=http://localhost:28120 corepack yarn next build && … next start -p 3120
// then: node tests/w5-visual/capture.mjs [--chromium /opt/pw-browsers/chromium]
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const out = fileURLToPath(new URL("../../../../docs/progress/evidence/w5-contactar-proveedor/web/", import.meta.url));
const flag = process.argv.indexOf("--chromium");
const executablePath = flag === -1 ? undefined : process.argv[flag + 1];
const SITE = "http://localhost:3120";
const OFFER = "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11";
// [page, path, testId, view]
const SHOTS = [
  ["micrositio", "/p/hotel-andino", "partner-whatsapp", "closed"],
  ["micrositio", "/p/hotel-andino", "partner-whatsapp", "picker"],
  ["micrositio", "/p/hotel-andino", "partner-whatsapp", "choose"],
  ["micrositio", "/p/luz-estudio", "partner-whatsapp", "loading"],
  ["micrositio", "/p/salon-del-sol", "partner-whatsapp", "error"],
  ["ficha", `/p/hotel-andino/catalogo/${OFFER}`, "offer-whatsapp", "picker"],
  ["ficha", `/p/hotel-andino/catalogo/${OFFER}`, "offer-whatsapp", "choose"]
];
const LOCALES = ["es-BO", "en-US"];
const SCHEMES = ["light", "dark"];
const SIZES = [[390, 844], [360, 740], [768, 1024], [1280, 800]];

await mkdir(out, { recursive: true });
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const report = [];
try {
  for (const [width, height] of SIZES) for (const scheme of SCHEMES) for (const locale of LOCALES) for (const [surface, path, testId, view] of SHOTS) {
    // 390: every state in both languages; 360, 768 and 1280: the open selector of the microsite and the offer, in es-BO.
    if (width !== 390 && (locale !== "es-BO" || view !== "picker")) continue;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, locale, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => { if (message.type() === "error" && !(view === "error" && /503/.test(message.text()))) errors.push(message.text()); });
    await page.goto(`${SITE}${path}`, { waitUntil: "networkidle" });
    const details = page.getByTestId(testId);
    await details.scrollIntoViewIfNeeded();
    if (view !== "closed") {
      await page.getByTestId(`${testId}-open`).click();
      const ready = view === "loading" ? `${testId}-loading` : view === "error" ? `${testId}-error` : `${testId}-group`;
      await page.getByTestId(ready).waitFor();
      if (view === "choose") await page.locator(`[data-testid^="${testId}-choice-done:"]`).click();
    }
    await page.evaluate((id) => { const node = document.querySelector(`[data-testid="${id}"]`); node?.scrollIntoView({ block: "start" }); window.scrollBy(0, -24); }, testId);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const name = `w5-web-${surface}-${view}-${locale}-${scheme}-${width}x${height}.png`;
    await page.screenshot({ path: `${out}${name}`, fullPage: false });
    const axe = await new AxeBuilder({ page }).analyze();
    const serious = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
    const href = await details.locator('a[href^="/r/"]').first().getAttribute("href").catch(() => null);
    report.push({ name, surface, view, locale, scheme, width, height, link: href, violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), seriousOrCritical: serious.length, pageErrors: errors });
    await context.close();
  }
} finally {
  await browser.close();
}
await writeFile(`${out}axe-report.json`, `${JSON.stringify({ date: new Date().toISOString(), surface: "apps/seo-web production build (next start) against scripts/fixture-api.mjs + tests/w5-visual/fixture.mjs (FIXTURE, not the backend)", reducedMotion: "reduce", results: report }, null, 2)}\n`);
const bad = report.filter((entry) => entry.seriousOrCritical > 0 || entry.pageErrors.length > 0);
process.stdout.write(`[w5-visual web] ${report.length} captures, ${bad.length} with serious/critical axe results or page errors\n`);
for (const entry of bad) process.stdout.write(`${JSON.stringify(entry)}\n`);
process.exit(bad.length ? 1 : 0);
