// W6-5 · captures «Escribir por WhatsApp» on the public RSVP page (restricted celebration with the host's phone published with consent) on
// the PRODUCTION build against the contract fixture, at 390×844 light and dark in es-BO, en-US and pt-BR, plus 360×740, with axe, into
// docs/progress/evidence/w6-invitar-whatsapp/web/. Start first (from apps/seo-web):
//   PORT=28131 node scripts/fixture-api.mjs
//   PORT=28130 UPSTREAM=http://localhost:28131 node tests/w6-visual/fixture.mjs
//   NEXT_DIST_DIR=.next-w6 RSVP_API_URL=http://localhost:28130 NEXT_PUBLIC_API_URL=http://localhost:28130 corepack yarn next build && … next start -p 3130
// then: node tests/w6-visual/capture.mjs [--chromium /opt/pw-browsers/chromium]
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const out = fileURLToPath(new URL("../../../../docs/progress/evidence/w6-invitar-whatsapp/web/", import.meta.url));
const flag = process.argv.indexOf("--chromium");
const executablePath = flag === -1 ? undefined : process.argv[flag + 1];
const SITE = "http://localhost:3130";
const SHOTS = [
  ...["es-BO", "en-US", "pt-BR"].flatMap((locale) => ["light", "dark"].map((scheme) => ({ locale, scheme, width: 390, height: 844 }))),
  { locale: "es-BO", scheme: "light", width: 360, height: 740 }, { locale: "es-BO", scheme: "dark", width: 360, height: 740 }
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const report = [];
try {
  for (const { locale, scheme, width, height } of SHOTS) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, locale, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    const name = `w6-web-rsvp-guest-to-host-${locale}-${scheme}-${width}x${height}.png`;
    try {
      await page.goto(`${SITE}/c/fixture-contacto-rsvp/rsvp?lang=${locale}`, { waitUntil: "networkidle" });
      const link = page.getByTestId("host-contact-whatsapp");
      await link.waitFor({ timeout: 20000 });
      await page.evaluate(() => { const node = document.querySelector('[data-testid="host-contact-phone"]'); node?.scrollIntoView({ block: "center" }); });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${out}${name}`, fullPage: false });
      const box = await link.boundingBox();
      const attrs = await link.evaluate((node) => ({ href: node.getAttribute("href"), target: node.getAttribute("target"), rel: node.getAttribute("rel"), referrerpolicy: node.getAttribute("referrerpolicy"), text: node.textContent }));
      const axe = await new AxeBuilder({ page }).analyze();
      const serious = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
      report.push({ name, locale, scheme, width, height, link: { ...attrs, href: attrs.href?.replace(/text=.*/u, "text=…"), text: attrs.text, fits: Boolean(box && box.x >= 0 && box.x + box.width <= width), height: box?.height ?? 0 }, violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), seriousOrCritical: serious.length, pageErrors: errors });
    } catch (error) {
      report.push({ name, locale, scheme, width, height, failed: String(error).split("\n")[0], pageErrors: errors, seriousOrCritical: 0 });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
await writeFile(`${out}axe-report.json`, `${JSON.stringify({ date: new Date().toISOString(), source: "fixture (scripts/fixture-api.mjs + tests/w6-visual/fixture.mjs), production build", reducedMotion: "reduce", results: report }, null, 2)}\n`);
const bad = report.filter((entry) => entry.failed || entry.seriousOrCritical > 0 || entry.pageErrors.length > 0 || !entry.link?.fits || (entry.link?.height ?? 0) < 44);
process.stdout.write(`[w6-visual web] ${report.length} captures, ${bad.length} failed, off-screen, under 44 px or with serious/critical axe results\n`);
for (const entry of bad) process.stdout.write(`${JSON.stringify(entry)}\n`);
process.exit(bad.length ? 1 : 0);
