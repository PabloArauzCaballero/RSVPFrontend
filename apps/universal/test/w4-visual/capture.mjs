// W4 · captures the provider portal screens of W4 (Mis mensajes, Cotizaciones, Ofertas, the product summary) at 390×844 in light and dark,
// es-BO and en-US (plus 360, 768 and 1280 for «Mis mensajes», and a pt-BR quote), with axe, into docs/progress/evidence/w4-portal-mensajes/.
// Test-only, against the contract mock (never the real backend). Run from apps/universal with
//   node test/w4-visual/capture.mjs [--chromium /opt/pw-browsers/chromium]
// `--set w4-8` captures instead the W4-8 states («Revisa tu número de WhatsApp», provider-catalog 3.20.0 `whatsappReadable: false`) into
// docs/progress/evidence/w4-8-whatsapp-ilegible/, so each set keeps its own captures and axe report.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const setFlag = process.argv.indexOf("--set");
const set = setFlag === -1 ? "w4" : process.argv[setFlag + 1];
if (set !== "w4" && set !== "w4-8") throw new Error(`unknown --set ${set} (w4 or w4-8)`);
const out = fileURLToPath(new URL(`../../../../docs/progress/evidence/${set === "w4-8" ? "w4-8-whatsapp-ilegible" : "w4-portal-mensajes"}/`, import.meta.url));
const flag = process.argv.indexOf("--chromium");
const executablePath = flag === -1 ? undefined : process.argv[flag + 1];
const tid = (id) => `[data-testid="${id}"]`;

/** Each state: the harness view, what to do before the capture, and what must be on screen. */
const STATES = [
  { name: "mensajes-lista", view: "messages", ready: tid("message-own") },
  { name: "mensajes-cargando", view: "messages-loading", ready: '[aria-busy="true"], [role="progressbar"], main' },
  { name: "mensajes-error-red", view: "messages-error", ready: 'text=/Reintentar|Try again/' },
  { name: "mensajes-vacio", view: "messages-empty", ready: tid("message-own-empty") },
  { name: "mensajes-editor-base", view: "messages", select: "PROVIDER_REPLY_QUOTE", steps: [tid("message-base-done.provider.reply.quote.basica")], ready: tid("message-editor") },
  { name: "mensajes-variable-desconocida", view: "messages", select: "PROVIDER_REPLY_THANKS", steps: [tid("message-add")], fill: [[tid("message-name"), "Gracias"], [tid("message-text"), "Gracias {cliente} por {oferta}"]], after: [tid("message-save")], ready: 'text=/\\{oferta\\}/' },
  { name: "mensajes-selector-abierto", view: "messages", select: "PROVIDER_REPLY_QUOTE", steps: [tid("message-base-done.provider.reply.quote.basica"), tid("message-try")], ready: '[role="dialog"]', dialog: true },
  { name: "cotizacion-responder", view: "quotes", steps: [tid("quote-toggle-q-1")], ready: tid("quote-whatsapp-q-1") },
  { name: "cotizacion-selector-vista-previa", view: "quotes", steps: [tid("quote-toggle-q-1"), tid("quote-reply-whatsapp-q-1")], ready: tid("quote-picker-q-1-preview"), dialog: true },
  { name: "cotizacion-abierto-en-whatsapp", view: "quotes", steps: [tid("quote-toggle-q-1"), tid("quote-reply-whatsapp-q-1"), tid("quote-picker-q-1-open")], ready: tid("quote-picker-q-1-fallback-status"), dialog: true, popup: true },
  { name: "cotizacion-sin-whatsapp", view: "quotes-none", steps: [tid("quote-toggle-q-1")], ready: tid("quote-no-whatsapp-q-1") },
  { name: "servicio-nuevo-mensaje", view: "services", steps: [tid("offer-new"), tid("template-own")], ready: tid("template-text") },
  { name: "servicio-editar-contacto", view: "services", steps: [tid("listing-contact-5e0f2d3d-0000-4000-8000-0000000000aa")], ready: tid("service-contact-5e0f2d3d-0000-4000-8000-0000000000aa") },
  { name: "servicio-mensaje-otros-idiomas", view: "services-locales", steps: [tid("listing-contact-5e0f2d3d-0000-4000-8000-0000000000aa"), tid("template-own")], ready: tid("template-kept") },
  { name: "producto-vista-previa-mensaje", view: "product", ready: tid("preview-message") }
];
/** W4-8: the service and the product whose stored WhatsApp cannot be read (the harness's offers carry `whatsappReadable: false`). */
const SERVICE_ID = "5e0f2d3d-0000-4000-8000-0000000000aa";
const STATES_W48 = [
  { name: "ofertas-whatsapp-ilegible", view: "services-unreadable", ready: tid(`listing-whatsapp-unreadable-${SERVICE_ID}-fix`) },
  // `focused`: the capture keeps the scroll the app left (no scrollIntoViewIfNeeded) and fails unless the WhatsApp field has the focus and is
  // not covered (the hit test at its centre lands on the field itself, not on the «Nueva oferta» bar fixed at the bottom edge).
  { name: "servicio-corregir-numero", view: "services-unreadable", steps: [tid(`listing-whatsapp-unreadable-${SERVICE_ID}-fix`)], ready: tid(`service-whatsapp-${SERVICE_ID}`), focused: true },
  { name: "producto-resumen-whatsapp-ilegible", view: "product-unreadable", ready: tid("summary-whatsapp-unreadable-fix") },
  { name: "producto-contacto-whatsapp-ilegible", view: "product-contact-unreadable", ready: tid("product-whatsapp") }
];
const LOCALES = ["es-BO", "en-US"];
const SCHEMES = ["light", "dark"];
const EXTRA_SIZES = [[360, 740], [768, 1024], [1280, 800]];
const EXTRA_STATES = set === "w4-8" ? ["ofertas-whatsapp-ilegible"] : ["mensajes-lista", "mensajes-editor-base"];
const ALL_STATES = set === "w4-8" ? STATES_W48 : STATES;

await mkdir(out, { recursive: true });
const server = await createServer({ configFile: fileURLToPath(new URL("./vite.config.ts", import.meta.url)), server: { port: 4794, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const report = [];
const runs = [];
for (const scheme of SCHEMES) for (const locale of LOCALES) for (const state of ALL_STATES) runs.push({ state, scheme, locale, width: 390, height: 844, quoteLocale: locale });
for (const scheme of SCHEMES) for (const [width, height] of EXTRA_SIZES) for (const name of EXTRA_STATES) runs.push({ state: ALL_STATES.find((item) => item.name === name), scheme, locale: "es-BO", width, height, quoteLocale: "es-BO" });
if (set === "w4") for (const scheme of SCHEMES) runs.push({ state: STATES.find((item) => item.name === "cotizacion-selector-vista-previa"), scheme, locale: "es-BO", width: 390, height: 844, quoteLocale: "pt-BR", suffix: "-mensaje-pt-BR" });
const only = process.argv.indexOf("--only");
const selected = only === -1 ? runs : runs.filter((run) => run.state.name === process.argv[only + 1]);
try {
  for (const { state, scheme, locale, width, height, quoteLocale, suffix = "" } of selected) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, locale, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => { if (message.type() === "error" && !/Failed to load resource|404/.test(message.text())) errors.push(message.text()); });
    // «Abrir WhatsApp» opens wa.me in a new tab (react-native-web Linking): the tab is stopped before it loads, so nothing leaves the machine.
    await context.route(/https:\/\/wa\.me\//u, (route) => route.fulfill({ status: 204, body: "" }));
    await page.goto(`http://localhost:4794/?view=${state.view}&locale=${locale}&quoteLocale=${quoteLocale}`);
    await page.evaluate(() => document.fonts.ready);
    if (state.select) { await page.locator(tid("message-case")).waitFor({ timeout: 15000 }); await page.locator(tid("message-case")).selectOption(state.select); }
    for (const step of state.steps ?? []) { await page.locator(step).first().click({ timeout: 15000 }); await page.waitForTimeout(150); }
    for (const [selector, value] of state.fill ?? []) await page.locator(selector).first().fill(value);
    for (const step of state.after ?? []) { await page.locator(step).first().click(); await page.waitForTimeout(150); }
    await page.locator(state.ready).first().waitFor({ timeout: 15000 });
    if (state.focused) {
      await page.waitForFunction((selector) => document.activeElement === document.querySelector(selector), state.ready, { timeout: 15000 }).catch(() => errors.push(`focus: ${state.ready} does not have the focus`));
      await page.waitForTimeout(300);
      const seen = await page.evaluate((selector) => {
        const field = document.querySelector(selector);
        if (!field) return "missing";
        const box = field.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return hit === field || field.contains(hit) ? "visible" : `covered by ${hit ? hit.outerHTML.slice(0, 80) : "nothing (off screen)"}`;
      }, state.ready);
      if (seen !== "visible") errors.push(`focus: ${state.ready} is ${seen}`);
    } else if (!state.dialog) await page.locator(state.ready).first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const name = `${set}-${state.name}${suffix}-${locale}-${scheme}-${width}x${height}.png`;
    await page.screenshot({ path: `${out}${name}` });
    const axe = await new AxeBuilder({ page }).analyze();
    const serious = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
    report.push({ name, state: state.name, locale, quoteLocale, scheme, width, height, violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), seriousOrCritical: serious.length, seriousDetail: serious.map((v) => ({ id: v.id, targets: v.nodes.slice(0, 3).map((node) => node.target.join(" ")) })), pageErrors: errors });
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
await writeFile(`${out}axe-report.json`, `${JSON.stringify({ date: new Date().toISOString(), surface: "Expo web (react-native-web) en Chromium, contra el simulador de contratos", reducedMotion: "reduce", results: report }, null, 2)}\n`);
const bad = report.filter((entry) => entry.seriousOrCritical > 0 || entry.pageErrors.length > 0);
process.stdout.write(`[w4-visual ${set}] ${report.length} captures, ${bad.length} with serious/critical axe results or page errors\n`);
for (const entry of bad) process.stdout.write(`${JSON.stringify({ name: entry.name, serious: entry.seriousDetail, errors: entry.pageErrors.slice(0, 3) })}\n`);
process.exit(bad.length ? 1 : 0);
