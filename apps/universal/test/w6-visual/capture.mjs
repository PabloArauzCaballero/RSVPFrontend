// W6 · captures the WhatsApp screens of the host and the guest (detail, picker, opened, no phone, not published, list, queue, «Mis
// mensajes», editor, guest → host, publish, «Comprobando…», a blocked tab; W6-8: add or change a guest's number) at 390×844 light and dark in es-BO and en-US, plus 360/768/1280
// for the list and «Mis mensajes», with axe, a check that nothing pressable sits outside the screen and that no hint is read twice (loose text),
// into docs/progress/evidence/w6-invitar-whatsapp/. Test-only: run from apps/universal with
//   node test/w6-visual/capture.mjs [--chromium /opt/pw-browsers/chromium] [--out <dir>] [--scenes list,queue-picker]
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const arg = (name) => { const at = process.argv.indexOf(name); return at === -1 ? undefined : process.argv[at + 1]; };
// --out <dir> writes elsewhere (e.g. a «before» run on the base branch); --scenes a,b runs only those scenes.
const out = arg("--out") ? `${arg("--out").replace(/\/$/, "")}/` : fileURLToPath(new URL("../../../../docs/progress/evidence/w6-invitar-whatsapp/", import.meta.url));
const only = arg("--scenes")?.split(",");
const executablePath = arg("--chromium");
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
  // PF-2 · the edit being checked: «Comprobando…» with axe while guest-rsvp has not answered (&slow=1).
  { name: "picker-checking", view: "detail", query: "&slow=1", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-remind").click(); await page.getByTestId("guest-whatsapp-picker-confirming").waitFor({ timeout: 20000 }); await page.getByTestId("guest-whatsapp-picker-edit-open").click(); await page.getByTestId("guest-whatsapp-picker-edit").fill("Hola {nombre}, ¿vienes? {enlace}"); await page.getByTestId("guest-whatsapp-picker-confirming").waitFor(); } },
  // PF-2 · the browser blocks the tab: «No pudimos abrir WhatsApp» with the text, never «Abierto».
  { name: "blocked", view: "detail", query: "&block=1", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-invite").click(); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); await page.getByTestId("guest-whatsapp-picker-open").click(); await page.getByTestId("guest-whatsapp-picker-fallback-status").waitFor(); } },
  { name: "no-phone", view: "detail-nophone", wait: "guest-whatsapp-no-phone" },
  // W6-8 (guest-rsvp 1.17.0) · «Agregar número» / «Cambiar número»: the field open with the focus, the error on save without a number, the
  // result announced with the WhatsApp actions back, and the change with its note about the old chat. Run alone with
  //   --scenes no-phone,add-phone,add-phone-required,add-phone-saved,change-phone --out ../../docs/progress/evidence/w6-8-telefono-invitado
  { name: "add-phone", view: "detail-nophone", wait: "whatsapp-add-phone", steps: async (page) => { await page.getByTestId("whatsapp-add-phone").click(); await page.getByTestId("guest-phone-editor").waitFor(); await page.getByTestId("guest-phone-editor").scrollIntoViewIfNeeded(); } },
  { name: "add-phone-required", view: "detail-nophone", wait: "whatsapp-add-phone", steps: async (page) => { await page.getByTestId("whatsapp-add-phone").click(); await page.getByTestId("guest-phone-save").click(); await page.getByTestId("guest-phone-editor").scrollIntoViewIfNeeded(); } },
  { name: "add-phone-saved", view: "detail-nophone", wait: "whatsapp-add-phone", steps: async (page) => { await page.getByTestId("whatsapp-add-phone").click(); await page.getByTestId("guest-phone").fill("71234567"); await page.getByTestId("guest-phone-save").click(); await page.getByTestId("guest-phone-saved").waitFor(); await page.getByTestId("whatsapp-change-phone").waitFor(); await page.getByTestId("guest-whatsapp").scrollIntoViewIfNeeded(); } },
  { name: "change-phone", view: "detail", wait: "whatsapp-change-phone", steps: async (page) => { await page.getByTestId("whatsapp-change-phone").click(); await page.getByTestId("guest-phone-change-note").waitFor(); await page.getByTestId("guest-phone-editor").scrollIntoViewIfNeeded(); } },
  { name: "not-published", view: "detail-notpublished", wait: "guest-whatsapp", steps: async (page) => { await page.getByTestId("whatsapp-invite").click(); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); await page.getByTestId("guest-whatsapp-picker-open").click(); await page.getByTestId("guest-whatsapp-picker-fallback").waitFor(); await page.getByTestId("guest-whatsapp-picker-close").click(); await page.getByTestId("guest-whatsapp-problem").waitFor(); } },
  { name: "list", view: "list", wait: "whatsapp-queue-invite", sizes: true },
  { name: "queue-picker", view: "list", wait: "whatsapp-queue-invite", steps: async (page) => { await page.getByTestId("whatsapp-queue-invite").click(); await page.getByTestId("whatsapp-queue-picker-confirmed").waitFor(); } },
  { name: "queue-next", view: "list", wait: "whatsapp-queue-invite", steps: async (page) => { await page.getByTestId("whatsapp-queue-invite").click(); await page.getByTestId("whatsapp-queue-picker-confirmed").waitFor(); await page.getByTestId("whatsapp-queue-picker-open").click(); await page.getByTestId("whatsapp-queue-opened").waitFor(); await leaveAndReturn(page); await page.getByTestId("whatsapp-queue-next").waitFor(); } },
  { name: "queue-done", view: "list", wait: "whatsapp-queue-invite", steps: async (page) => { await page.getByTestId("whatsapp-queue-invite").click(); await page.getByTestId("whatsapp-queue-picker-confirmed").waitFor(); await page.getByTestId("whatsapp-queue-picker-open").click(); await page.getByTestId("whatsapp-queue-opened").waitFor(); await leaveAndReturn(page); await page.getByTestId("whatsapp-queue-next").click(); await page.getByTestId("whatsapp-queue-open").click(); await page.getByTestId("whatsapp-queue-next").click(); await page.getByTestId("whatsapp-queue-done").waitFor(); } },
  { name: "messages", view: "messages", wait: "message-create", sizes: true },
  { name: "messages-editor", view: "messages", wait: "message-create", steps: async (page) => { await page.getByTestId("message-create").click(); await page.getByTestId("message-name").fill("Recordatorio cálido"); await page.getByTestId("message-text-es-BO").fill("Hola {nombre}, ¿vienes a {celebracion}? Confirma aquí: {enlace}"); } },
  { name: "guest-to-host", view: "rsvp", wait: "host-contact-whatsapp", locales: ["es-BO", "en-US", "pt-BR"] },
  // W6-4 · Publicar: «Compartir por WhatsApp» next to copy, and its fallback when the browser refuses (&block=1).
  { name: "publish", view: "publish", wait: "share-whatsapp", steps: async (page) => { await page.getByTestId("share-whatsapp").scrollIntoViewIfNeeded(); } },
  { name: "publish-fallback", view: "publish", query: "&block=1", wait: "share-whatsapp", steps: async (page) => { await page.getByTestId("share-whatsapp").click(); await page.getByTestId("share-whatsapp-fallback-status").waitFor(); } }
];
const SIZES = [[360, 740], [768, 1024], [1280, 800]];
/**
 * axe results already registered in bugs/catalogo (RSVPBackend, docs/bugs/CATALOGO.md). Each one names its row; remove it with the fix.
 * W6-11: `SwitchRow` (packages/ui) names the switch with its label and shows the hint INSIDE the control, so the rule (which compares the
 * whole visible text) flags «Mostrar en buscadores» although the name starts with the visible label. Older than W6; not a guest row.
 */
const KNOWN = [{ rule: "label-content-name-mismatch", testID: "search-indexing-switch", catalog: "W6-11" }];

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
    await page.goto(`http://localhost:4796/?view=${scene.view}&locale=${locale}${scene.query ?? ""}`);
    await page.getByTestId(scene.wait).first().waitFor({ timeout: 20000 });
    if (scene.steps) await scene.steps(page);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}${name}`, fullPage: false });
    // Nothing the person can press may sit outside the screen (W6-2: a nested row once pushed «Recordar a los pendientes» to 618 px of 390).
    const offscreen = await page.evaluate(() => [...document.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"], [role="radio"]')]
      .map((node) => ({ node, box: node.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.height > 0 && (box.left < -1 || box.right > window.innerWidth + 1))
      .map(({ node, box }) => `${node.getAttribute("data-testid") ?? node.textContent?.slice(0, 40)} [${Math.round(box.left)}, ${Math.round(box.right)}]`));
    // A hint tied with `aria-describedby` is said once, as the control's description: never also as loose text in the accessibility
    // tree (W6-10; the hidden node is `aria-hidden`). Counted in Chromium's own tree, the one screen readers walk.
    const hints = await page.evaluate(() => [...new Set([...document.querySelectorAll("[aria-describedby]")].flatMap((node) => node.getAttribute("aria-describedby").split(" ")).map((id) => document.getElementById(id))
      // Only the out-of-sight hint texts (`VISUALLY_HIDDEN`): a visible text a control points to (a field's error) is meant to be read as itself too.
      .filter((node) => node && getComputedStyle(node).opacity === "0" && node.getBoundingClientRect().width <= 1).map((node) => node.textContent?.trim()).filter(Boolean))]);
    const cdp = await context.newCDPSession(page);
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const looseHints = nodes.filter((node) => !node.ignored && node.role?.value === "StaticText" && hints.includes(node.name?.value?.trim())).map((node) => node.name.value);
    // `label-content-name-mismatch` (WCAG 2.5.3) is «experimental» in axe 4.x and off by default; on, it caught the guest rows (W6-10).
    const axe = await new AxeBuilder({ page }).options({ rules: { "label-content-name-mismatch": { enabled: true } } }).analyze();
    // A node already registered in bugs/catalogo is still reported (under `known`), but does not fail the run; anything else does.
    // axe cuts attribute values in `node.html` at 20 characters, so the node's test id is read from the page through its selector.
    const testIDs = new Map();
    for (const node of axe.violations.flatMap((v) => v.nodes)) testIDs.set(node, await page.evaluate((selector) => document.querySelector(selector)?.getAttribute("data-testid") ?? null, node.target[0]));
    const knownOf = (violation, node) => KNOWN.find((entry) => entry.rule === violation.id && testIDs.get(node) === entry.testID)?.catalog;
    const known = axe.violations.flatMap((v) => v.nodes.filter((node) => knownOf(v, node)).map((node) => ({ id: v.id, impact: v.impact, catalog: knownOf(v, node), target: node.target.join(" ") })));
    const serious = axe.violations.filter((violation) => (violation.impact === "critical" || violation.impact === "serious") && violation.nodes.some((node) => !knownOf(violation, node)));
    report.push({ name, scene: scene.name, locale, scheme, width, height, offscreen, looseHints, violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((node) => node.target.join(" ")) })), known, seriousOrCritical: serious.length, pageErrors: errors });
  } catch (error) {
    report.push({ name, scene: scene.name, locale, scheme, width, height, failed: String(error).split("\n")[0], pageErrors: errors, seriousOrCritical: 0 });
  } finally {
    await context.close();
  }
};
try {
  for (const scene of SCENES.filter((entry) => !only || only.includes(entry.name))) for (const scheme of SCHEMES) for (const locale of scene.locales ?? LOCALES) {
    await shot(scene, locale, scheme, 390, 844);
    if (scene.sizes && locale === "es-BO") for (const [width, height] of SIZES) await shot(scene, locale, scheme, width, height);
  }
} finally {
  await browser.close();
  await server.close();
}
await writeFile(`${out}axe-report.json`, `${JSON.stringify({ date: new Date().toISOString(), reducedMotion: "reduce", results: report }, null, 2)}\n`);
const bad = report.filter((entry) => entry.failed || entry.seriousOrCritical > 0 || entry.pageErrors.length > 0 || (entry.offscreen?.length ?? 0) > 0 || (entry.looseHints?.length ?? 0) > 0);
process.stdout.write(`[w6-visual] ${report.length} captures, ${bad.length} failed, with something off-screen, a hint read twice, serious/critical axe results or page errors\n`);
for (const entry of bad) process.stdout.write(`${JSON.stringify(entry)}\n`);
process.exit(bad.length ? 1 : 0);
