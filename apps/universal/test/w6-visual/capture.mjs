// W6 · captures the WhatsApp screens of the host and the guest (detail, picker, opened, no phone, not published, list, queue, «Mis
// mensajes», editor, guest → host) at 390×844 light and dark in es-BO and en-US, plus 360/768/1280 for the list and «Mis mensajes», with axe,
// into docs/progress/evidence/w6-invitar-whatsapp/. Test-only: run from apps/universal with
//   node test/w6-visual/capture.mjs [--chromium /opt/pw-browsers/chromium]
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const out = fileURLToPath(new URL("../../../../docs/progress/evidence/w6-invitar-whatsapp/", import.meta.url));
const flag = process.argv.indexOf("--chromium");
const executablePath = flag === -1 ? undefined : process.argv[flag + 1];
const LOCALES = ["es-BO", "en-US"];
const SCHEMES = ["light", "dark"];
const leaveAndReturn = async (page) => page.evaluate(() => {
  const set = (state) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state }); document.dispatchEvent(new Event("visibilitychange")); };
  set("hidden"); set("visible");
});
/** Each scene: the harness view, then the steps that bring the screen to the state captured. */
const SCENES = [
  { name: "detail", view: "detail", wait: "guest-whatsapp" },
  { name: "picker", view: "detail", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-invite").click(); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); } },
  { name: "picker-edit", view: "detail", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-remind").click(); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); await page.getByTestId("guest-whatsapp-picker-edit-open").click(); } },
  { name: "opened", view: "detail", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-invite").click(); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); await page.getByTestId("guest-whatsapp-picker-open").click(); await page.getByTestId("guest-whatsapp-picker-fallback-status").waitFor(); } },
  { name: "opened-status", view: "detail", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-invite").click(); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); await page.getByTestId("guest-whatsapp-picker-open").click(); await page.getByTestId("guest-whatsapp-picker-fallback-status").waitFor(); await leaveAndReturn(page); await page.getByTestId("guest-whatsapp-picker-close").click(); await page.getByTestId("guest-whatsapp-status").waitFor(); } },
  { name: "no-phone", view: "detail-nophone", wait: "guest-whatsapp-no-phone" },
  { name: "not-published", view: "detail-notpublished", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-invite").click(); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); await page.getByTestId("guest-whatsapp-picker-open").click(); await page.getByTestId("guest-whatsapp-picker-fallback").waitFor(); await page.getByTestId("guest-whatsapp-picker-close").click(); await page.getByTestId("guest-whatsapp-problem").waitFor(); } },
  { name: "list", view: "list", wait: "whatsapp-queue-actions", sizes: true },
  { name: "queue-picker", view: "list", wait: "whatsapp-queue-actions", steps: async (page) => { await page.getByTestId("whatsapp-queue-invite").click(); await page.getByTestId("whatsapp-queue-picker-confirmed").waitFor(); } },
  { name: "queue-next", view: "list", wait: "whatsapp-queue-actions", steps: async (page) => { await page.getByTestId("whatsapp-queue-invite").click(); await page.getByTestId("whatsapp-queue-picker-confirmed").waitFor(); await page.getByTestId("whatsapp-queue-picker-open").click(); await page.getByTestId("whatsapp-queue-opened").waitFor(); await leaveAndReturn(page); await page.getByTestId("whatsapp-queue-next").waitFor(); } },
  { name: "queue-done", view: "list", wait: "whatsapp-queue-actions", steps: async (page) => { await page.getByTestId("whatsapp-queue-invite").click(); await page.getByTestId("whatsapp-queue-picker-confirmed").waitFor(); await page.getByTestId("whatsapp-queue-picker-open").click(); await page.getByTestId("whatsapp-queue-opened").waitFor(); await leaveAndReturn(page); await page.getByTestId("whatsapp-queue-next").click(); await page.getByTestId("whatsapp-queue-open").click(); await page.getByTestId("whatsapp-queue-next").click(); await page.getByTestId("whatsapp-queue-done").waitFor(); } },
  { name: "messages", view: "messages", wait: "message-create", sizes: true },
  { name: "messages-editor", view: "messages", wait: "message-create", steps: async (page) => { await page.getByTestId("message-create").click(); await page.getByTestId("message-name").fill("Recordatorio cálido"); await page.getByTestId("message-text-es-BO").fill("Hola {nombre}, ¿vienes a {celebracion}? Confirma aquí: {enlace}"); } },
  { name: "guest-to-host", view: "rsvp", wait: "host-contact-whatsapp", locales: ["es-BO", "en-US", "pt-BR"] }
];
const SIZES = [[360, 740], [768, 1024], [1280, 800]];

await mkdir(out, { recursive: true });
const server = await createServer({ configFile: fileURLToPath(new URL("./vite.config.ts", import.meta.url)), server: { port: 4796, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const report = [];
const shot = async (scene, locale, scheme, width, height) => {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, locale, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const name = `w6-${scene.name}-${locale}-${scheme}-${width}x${height}.png`;
  try {
    await page.goto(`http://localhost:4796/?view=${scene.view}&locale=${locale}`);
    await page.getByTestId(scene.wait).first().waitFor({ timeout: 20000 });
    if (scene.steps) await scene.steps(page);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}${name}`, fullPage: false });
    const axe = await new AxeBuilder({ page }).analyze();
    const serious = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
    report.push({ name, scene: scene.name, locale, scheme, width, height, violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((node) => node.target.join(" ")) })), seriousOrCritical: serious.length, pageErrors: errors });
  } catch (error) {
    report.push({ name, scene: scene.name, locale, scheme, width, height, failed: String(error).split("\n")[0], pageErrors: errors, seriousOrCritical: 0 });
  } finally {
    await context.close();
  }
};
try {
  for (const scene of SCENES) for (const scheme of SCHEMES) for (const locale of scene.locales ?? LOCALES) {
    await shot(scene, locale, scheme, 390, 844);
    if (scene.sizes && locale === "es-BO") for (const [width, height] of SIZES) await shot(scene, locale, scheme, width, height);
  }
} finally {
  await browser.close();
  await server.close();
}
await writeFile(`${out}axe-report.json`, `${JSON.stringify({ date: new Date().toISOString(), reducedMotion: "reduce", results: report }, null, 2)}\n`);
const bad = report.filter((entry) => entry.failed || entry.seriousOrCritical > 0 || entry.pageErrors.length > 0);
process.stdout.write(`[w6-visual] ${report.length} captures, ${bad.length} failed or with serious/critical axe results or page errors\n`);
for (const entry of bad) process.stdout.write(`${JSON.stringify(entry)}\n`);
process.exit(bad.length ? 1 : 0);
