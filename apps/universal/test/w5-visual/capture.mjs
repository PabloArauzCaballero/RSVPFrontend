// W5 · captures the provider message picker of the app (flow a) at 390×844 (light and dark; es-BO, en-US and pt-BR) with axe, into
// docs/progress/evidence/w5-contactar-proveedor/app/. Test-only: run from apps/universal with
//   node test/w5-visual/capture.mjs [--chromium /opt/pw-browsers/chromium] [--sizes]
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const out = fileURLToPath(new URL("../../../../docs/progress/evidence/w5-contactar-proveedor/app/", import.meta.url));
const flag = process.argv.indexOf("--chromium");
const executablePath = flag === -1 ? undefined : process.argv[flag + 1];
const VIEWS = ["picker", "choose", "loading", "error", "opened", "failed"];
// The host's app speaks es-BO and en-US; the guest's gift list also pt-BR.
const CASES = [["host", "es-BO"], ["host", "en-US"], ["gift", "es-BO"], ["gift", "pt-BR"]];
const SCHEMES = ["light", "dark"];
const SIZES = process.argv.includes("--sizes") ? [[390, 844], [360, 740], [768, 1024], [1280, 800]] : [[390, 844]];

await mkdir(out, { recursive: true });
const server = await createServer({ configFile: fileURLToPath(new URL("./vite.config.ts", import.meta.url)), server: { port: 4795, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const report = [];
try {
  for (const [width, height] of SIZES) for (const scheme of SCHEMES) for (const [flow, locale] of CASES) for (const view of VIEWS) {
    if (width !== 390 && (flow !== "host" || locale !== "es-BO" || view !== "picker")) continue;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, locale, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(`http://localhost:4795/?flow=${flow}&view=${view}&locale=${locale}&scheme=${scheme}`);
    await page.waitForSelector('[role="dialog"]');
    const ready = view === "loading" ? "provider-whatsapp-loading" : view === "error" ? "provider-whatsapp-error" : "provider-whatsapp-group";
    await page.getByTestId(ready).waitFor();
    if (view === "choose") await page.locator('[data-testid^="provider-whatsapp-choice-done:"]').first().click();
    if (view === "opened" || view === "failed") { await page.getByTestId("provider-whatsapp-open").click(); await page.getByTestId("provider-whatsapp-fallback-status").waitFor(); }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    const name = `w5-app-${flow}-${view}-${locale}-${scheme}-${width}x${height}.png`;
    await page.screenshot({ path: `${out}${name}`, fullPage: false });
    const axe = await new AxeBuilder({ page }).analyze();
    const serious = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
    report.push({ name, flow, view, locale, scheme, width, height, violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), seriousOrCritical: serious.length, pageErrors: errors });
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
await writeFile(`${out}axe-report.json`, `${JSON.stringify({ date: new Date().toISOString(), surface: "apps/universal ProviderWhatsappPicker (react-native-web, Chromium)", viewport: SIZES, reducedMotion: "reduce", results: report }, null, 2)}\n`);
const bad = report.filter((entry) => entry.seriousOrCritical > 0 || entry.pageErrors.length > 0);
process.stdout.write(`[w5-visual app] ${report.length} captures, ${bad.length} with serious/critical axe results or page errors\n`);
for (const entry of bad) process.stdout.write(`${JSON.stringify(entry)}\n`);
process.exit(bad.length ? 1 : 0);
