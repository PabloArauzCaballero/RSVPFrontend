// The «Mensaje para …» picker as the iPhone draws it (build 38 report): 390×844, light and dark, es-BO / en-US / pt-BR, with the native
// css interop's Pressable (vite.native.config.ts), axe on the sheet and the geometry of each option and button (one row, ≥ 44 px).
// Test-only: run from apps/universal with
//   node test/w6-visual/capture-picker.mjs --out <dir> [--chromium /opt/pw-browsers/chromium]
// On the base branch it captures the «antes»; on the fix branch the «después».
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const arg = (name) => { const at = process.argv.indexOf(name); return at === -1 ? undefined : process.argv[at + 1]; };
const out = `${(arg("--out") ?? "picker-captures").replace(/\/$/, "")}/`;
const executablePath = arg("--chromium");
const SCENES = [
  // The default and the confirmed text (simulator).
  { name: "picker", query: "", wait: "guest-whatsapp-picker-confirmed" },
  // guest-rsvp answers 503 (what api-dev answers without GUEST_INVITATION_LINK_KEY): the error line and «Confirmar de nuevo».
  { name: "picker-503", query: "&preview=503", wait: "guest-whatsapp-picker-confirm-error" },
  { name: "picker-disabled", query: "&preview=disabled", wait: "guest-whatsapp-picker-confirm-error" },
  { name: "picker-network", query: "&preview=network", wait: "guest-whatsapp-picker-confirm-error" }
];
const LOCALES = ["es-BO", "en-US", "pt-BR"];
const SCHEMES = ["light", "dark"];

const server = await createServer({ configFile: fileURLToPath(new URL("./vite.native.config.ts", import.meta.url)), server: { port: 5186, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const report = [];
try {
  await mkdir(out, { recursive: true });
  for (const scene of SCENES) for (const locale of LOCALES) for (const scheme of SCHEMES) {
    if (scheme === "dark" && locale !== "es-BO") continue;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
    const page = await context.newPage();
    await page.goto(`http://localhost:5186/?view=detail&locale=${locale}${scene.query}`);
    await page.getByTestId("whatsapp-invite").click();
    await page.getByTestId(scene.wait).waitFor({ timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    const geometry = await page.evaluate(() => {
      const box = (element) => { const rect = element.getBoundingClientRect(); return { width: Math.round(rect.width), height: Math.round(rect.height) }; };
      // One row = the first two children (circle/icon and the label) sit side by side, not one above the other.
      const sideBySide = (element) => { const [a, b] = [...element.children]; if (!a || !b) return null; const ra = a.getBoundingClientRect(); const rb = b.getBoundingClientRect(); return rb.left >= ra.right - 1 && Math.abs((ra.top + ra.bottom) / 2 - (rb.top + rb.bottom) / 2) < 12; };
      const radios = [...document.querySelectorAll('[role="radio"]')].map((element) => ({ name: element.getAttribute("aria-label"), checked: element.getAttribute("aria-checked"), ...box(element), oneRow: sideBySide(element), badgeInside: Boolean(element.querySelector('[data-testid$="default-badge"]')) }));
      const buttons = ["guest-whatsapp-picker-edit-open", "guest-whatsapp-picker-confirm-retry", "guest-whatsapp-picker-close"].flatMap((id) => { const element = document.querySelector(`[data-testid="${id}"]`); return element ? [{ id, ...box(element), oneRow: sideBySide(element), border: getComputedStyle(element).borderTopWidth }] : []; });
      return { radios, buttons, preview: document.querySelector('[data-testid="guest-whatsapp-picker-preview"]')?.textContent ?? "", error: document.querySelector('[data-testid="guest-whatsapp-picker-confirm-error"] [role="alert"]')?.textContent ?? null };
    });
    const axe = await new AxeBuilder({ page }).include('[data-testid="guest-whatsapp-picker"]').analyze();
    const file = `${scene.name}-${locale}-${scheme}.png`;
    await page.screenshot({ path: `${out}${file}` });
    report.push({ scene: scene.name, locale, scheme, file, axe: axe.violations.map((violation) => violation.id), ...geometry });
    await context.close();
  }
  await writeFile(`${out}report.json`, `${JSON.stringify(report, null, 2)}\n`);
} finally {
  await browser.close();
  await server.close();
}
for (const row of report) process.stdout.write(`${row.file}: radios one row ${row.radios.map((radio) => radio.oneRow).join("/")}, buttons ${row.buttons.map((button) => `${button.id.replace("guest-whatsapp-picker-", "")} ${button.height}px row=${button.oneRow} border=${button.border}`).join(", ")}, axe [${row.axe.join(",")}]\n`);
