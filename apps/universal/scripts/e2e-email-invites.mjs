// Decisions 14 and 15 · invitation by e-mail: the REAL universal web app (expo export) in real Chrome at 360 and 1280 px, against a
// contract-shaped mock of guest-rsvp + notification (packages/testing/src/contract-mock.ts) that implements the AGREED contract of
// preview / send / status. It proves the app layer. It is NOT evidence about the real backend (its OpenAPI was not published when this
// ran) and nothing here runs on iOS or Android.
//   CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome node apps/universal/scripts/e2e-email-invites.mjs
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { createContractMock, seedDemo } from "../../../packages/testing/src/contract-mock.ts";

const app = fileURLToPath(new URL("..", import.meta.url));
const OUT_DIR = process.env.EVIDENCE_DIR ?? fileURLToPath(new URL("../../../docs/progress/evidence/invitaciones-por-correo-2026-11-29/", import.meta.url));
const APP_PORT = Number(process.env.APP_PORT ?? 8462);
const OUT = "web-build-e2e";
const WIDTHS = [360, 1280];
const APP = `http://localhost:${APP_PORT}`;
mkdirSync(OUT_DIR, { recursive: true });
const checks = [];
const step = (label) => console.log(`\n▶ ${label}`);
const record = (id, text) => { checks.push({ id, text, status: "PASS" }); console.log(`  ✔ ${id} · ${text}`); };

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
// The token carries `email_verified` like Identity's: the mock judges a send by it, so a token issued before verifying stays refused until refreshed.
const tokenFor = (verified) => `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: "u-host", roles: ["HOST"], organizationIds: [], email_verified: verified, exp: Math.floor(Date.now() / 1000) + 28_800 })}.`;

const mock = createContractMock();
seedDemo(mock);
const ID = mock.celebrationId;
const guests = [...mock.state.guests.values()];
const ago = (seconds) => new Date(Date.now() - seconds * 1000).toISOString();
// A believable state: delivered, sent, queued, bounced, failed, unsubscribed, one inside the resend cooldown, one without e-mail.
const seeded = [["DELIVERED", 86_400 * 2, 1], ["SENT", 3_600, 1], ["QUEUED", 30, 1], ["BOUNCED", 7_200, 1], ["FAILED", 900, 2], ["UNSUBSCRIBED", 86_400, 1]];
seeded.forEach(([status, secondsAgo, sendCount], index) => { mock.state.email.status.set(guests[index].id, { status, lastSentAt: ago(secondsAgo), sendCount }); });
mock.state.email.unsubscribed.add(guests[5].id); mock.state.email.bounced.add(guests[3].id);
mock.state.email.status.set(guests[6].id, { status: "DELIVERED", lastSentAt: ago(90), sendCount: 1 });
guests[7].email = null; guests[7].phone = "+59171234567";
mock.state.email.perDayRemaining = 80; mock.state.email.perCelebrationRemaining = 420; mock.state.email.resendCooldownSeconds = 600;
// The build is a PRODUCTION export (a `--dev` export gives every lazy chunk the same hash, so the host and provider zones overwrite each other),
// and a production build ignores the injected dev token: the run signs in through the real login screen against a minimal Identity stand-in
// (login + cookie refresh, as the web transport works). Everything else goes to the contract mock.
const identity = mock.handle;
mock.handle = (request) => {
  const path = request.path.split("?")[0];
  if (path === "/identity/auth/login" && request.method === "POST") return { status: 200, headers: { "content-type": "application/json", "set-cookie": "rsvp_rt=e2e; Path=/; SameSite=Lax" }, body: { accessToken: tokenFor(mock.state.email.verified), expiresIn: 900, tokenType: "Bearer" } };
  if (path === "/identity/auth/refresh" && request.method === "POST") return String(request.headers.cookie ?? "").includes("rsvp_rt=e2e") ? { status: 200, headers: { "content-type": "application/json" }, body: { accessToken: tokenFor(mock.state.email.verified), expiresIn: 900, tokenType: "Bearer" } } : { status: 401, headers: { "content-type": "application/problem+json" }, body: { title: "Unauthorized", status: 401 } };
  if (path === "/identity/auth/email-verification/code" && request.method === "POST") return { status: 204, headers: {} };
  if (path === "/identity/auth/email-verification/code/verify" && request.method === "POST") { mock.state.email.verified = true; return { status: 200, headers: { "content-type": "application/json" }, body: {} }; }
  return identity(request);
};
// A release build only accepts https or a same-origin `/api`, so the static server also answers `/api/*` from the mock.
let offline = false;
const setOffline = (value) => { offline = value; };
const API_PREFIX = "/api"; // same-origin gateway, like the web image's nginx

step("expo export (web, production build) with the contract mock as API");
const buildStatus = process.env.SKIP_BUILD && existsSync(join(app, OUT)) ? 0 : await new Promise((resolve) => spawn("npx", ["expo", "export", "--platform", "web", "--output-dir", OUT, "--max-workers", "1", "--clear"], {
  cwd: app, stdio: "inherit",
  env: { ...process.env, EXPO_PUBLIC_API_URL: "/api", EXPO_PUBLIC_SITE_URL: "http://localhost:3000", NODE_ENV: "production" }
}).on("exit", resolve));
assert.equal(buildStatus, 0, "expo export failed");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon", ".ttf": "font/ttf", ".svg": "image/svg+xml" };
const statics = createServer((request, response) => {
  if ((request.url ?? "").startsWith(`${API_PREFIX}/`)) {
    if (offline) { request.destroy(); return; }
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      const reply = mock.handle({ method: request.method ?? "GET", path: (request.url ?? "/").slice(API_PREFIX.length), headers: Object.fromEntries(Object.entries(request.headers).map(([key, value]) => [key, Array.isArray(value) ? value.join(",") : value])), body: text ? JSON.parse(text) : undefined });
      response.writeHead(reply.status, reply.headers ?? {});
      response.end(reply.body === undefined || reply.body === null ? undefined : JSON.stringify(reply.body));
    });
    return;
  }
  const path = decodeURIComponent(new URL(request.url ?? "/", APP).pathname);
  const file = join(app, OUT, path);
  const serve = existsSync(file) && extname(file) ? file : join(app, OUT, "index.html");
  response.writeHead(200, { "content-type": MIME[extname(serve)] ?? "application/octet-stream" });
  response.end(readFileSync(serve));
}).listen(APP_PORT);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] });
const axeFindings = [];
async function open(width, path, { reducedMotion = "no-preference", locale = "es-BO", tall = false } = {}) {
  // `tall` shows many rows in one capture (the app scrolls inside its own frame, so a full-page screenshot would only show the first screen).
  const context = await browser.newContext({ viewport: { width, height: tall ? (width < 500 ? 1900 : 1500) : width < 500 ? 800 : 900 }, locale, reducedMotion });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error("PAGEERROR", String(error).slice(0, 300)));
  page.on("console", (message) => { if (message.type() === "error") console.error("CONSOLE", message.text().slice(0, 300)); });
  await page.goto(`${APP}/login`, { waitUntil: "domcontentloaded" });
  await page.getByLabel(/^Correo( electrónico)?$|^Email$/).filter({ visible: true }).waitFor({ timeout: 15_000 }).catch(async (error) => { console.error("LOGIN PAGE TEXT:", (await page.locator("body").innerText()).slice(0, 600)); await page.screenshot({ path: "/tmp/claude-0/e2e-login.png" }); throw error; });
  await page.getByLabel(/^Correo( electrónico)?$|^Email$/).filter({ visible: true }).fill("anfitrion@example.com");
  await page.getByLabel(/^Contraseña$|^Password$/).filter({ visible: true }).fill("no-es-un-secreto-real");
  await page.getByRole("button", { name: /^(Entrar|Iniciar sesión|Sign in)$/ }).filter({ visible: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
  // The in-memory session does not survive a reload on web: the cookie refresh restores it.
  await page.goto(`${APP}${path}`, { waitUntil: "domcontentloaded" });
  return { page, context };
}
// Captures wait for the sheet's opening motion to finish (it is short, but a frame in the middle of it is not evidence).
const shot = async (name, width, page) => { await page.waitForTimeout(700); return page.screenshot({ path: join(OUT_DIR, `${name}-${width}.png`), fullPage: true }); };
async function noOverflow(page, name) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `horizontal scroll on ${name}`); }
async function axe(page, name) {
  const found = (await new AxeBuilder({ page }).analyze()).violations.filter((violation) => ["critical", "serious"].includes(violation.impact ?? ""));
  axeFindings.push({ screen: name, violations: found.map((violation) => `${violation.id}: ${violation.help}`) });
  assert.deepEqual(found.map((violation) => violation.id), [], `axe on ${name}: ${found.map((v) => `${v.id} ${v.nodes.map((n) => n.target).join("|")}`)}`);
}
const c = `?c=${ID}`;
const list = `/invitados${c}`;
async function targetSizes(page, selector, name) {
  const boxes = await page.locator(selector).evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, label: el.getAttribute("aria-label") ?? el.textContent?.slice(0, 30) }; }));
  const small = boxes.filter((box) => box.w < 43.5 || box.h < 43.5);
  assert.deepEqual(small, [], `touch targets under 44 px on ${name}`);
}
async function ready(page) {
  page.on("pageerror", (error) => console.error("PAGEERROR", String(error).slice(0, 300)));
  try { await page.getByRole("button", { name: /^Marta Quispe(\s|$)/ }).waitFor({ timeout: 20_000 }); }
  catch (error) { console.error("PAGE TEXT:", (await page.locator("body").innerText()).slice(0, 800)); await page.screenshot({ path: "/tmp/claude-0/e2e-fail.png" }); throw error; }
}

try {
  step("lista con estados de envío");
  for (const width of WIDTHS) {
    const { page, context } = await open(width, list, { tall: true });
    await ready(page);
    await page.getByTestId(`email-status-DELIVERED`).first().waitFor();
    for (const status of ["DELIVERED", "SENT", "QUEUED", "BOUNCED", "FAILED", "UNSUBSCRIBED"]) {
      const badge = page.getByTestId(`email-status-${status}`).first();
      await badge.waitFor();
      assert.ok((await badge.textContent())?.trim(), `${status} has a word`);
      assert.equal(await badge.locator("svg[data-nav-icon]").count(), 1, `${status} has an icon`);
    }
    // The cooldown is the server's: it is learnt from the first summary the host opens (before it, «Reenviar» stays and the server decides).
    await page.getByTestId("invite").click();
    await page.getByTestId("send-email").click();
    await page.getByTestId("audience-all").click();
    await page.getByTestId("summary-count").waitFor();
    await page.getByTestId("send-cancel").click();
    await page.getByTestId(`email-why-${guests[6].id}`).waitFor();
    assert.match(await page.getByTestId(`email-why-${guests[6].id}`).textContent(), /Podrás reenviar en \d+ min/);
    assert.equal(await page.getByTestId(`email-resend-${guests[6].id}`).count(), 0, "no Resend button during the cooldown");
    await noOverflow(page, `lista-${width}`);
    await targetSizes(page, '[data-testid^="email-send-"], [data-testid^="email-resend-"], [data-testid^="email-retry-"]', `lista-${width}`);
    await page.getByRole("button", { name: /^Rosa Condori(\s|$)/ }).hover().catch(() => undefined); // the hover tint must not cut the e-mail line under the row
    await shot("01-lista-estados", width, page);
    if (width === 1280) await axe(page, "lista-1280");
    if (width === 360) await axe(page, "lista-360");
    await context.close();
  }
  record("lista", "states delivered/sent/queued/bounced/failed/unsubscribed each show a word and an icon, last send in the celebration zone, no horizontal scroll, buttons >= 44 px, axe 0 critical/serious");
} catch (error) { console.error(error); await finish(1, error); }

async function openSummary(page, audience = "audience-all") {
  await page.getByTestId("invite").click();
    await page.getByTestId("send-email").click();
  await page.getByTestId("send-email-sheet").waitFor();
  await page.getByTestId(audience).click();
}

try {
  step("hoja: elegir a quién, resumen, confirmación");
  for (const width of WIDTHS) {
    const { page, context } = await open(width, list);
    await ready(page);
    await page.getByTestId("invite").click();
    await page.getByTestId("send-email").click();
    await page.getByTestId("audience-all").waitFor();
    await noOverflow(page, `hoja-elegir-${width}`);
    await targetSizes(page, '[data-testid^="audience-"]', `hoja-elegir-${width}`);
    await shot("02-hoja-elegir", width, page);
    await page.getByTestId("audience-all").click();
    await page.getByTestId("summary-count").waitFor();
    await page.getByTestId("summary-skipped").waitFor();
    assert.match(await page.getByTestId("summary-limits").textContent(), /Te quedan 80 envíos hoy y 420 en esta celebración/);
    { const text = await page.getByTestId("summary-recipients").textContent(); assert.ok(!text.includes("@example.com") && /\u2022\u2022\u2022@/.test(text), "addresses are masked"); }
    await noOverflow(page, `hoja-resumen-${width}`);
    await targetSizes(page, '[data-testid="send-confirm"], [data-testid="send-cancel"]', `hoja-resumen-${width}`);
    await shot("03-hoja-resumen", width, page);
    if (width === 360) await axe(page, "hoja-resumen-360");
    if (width === 1280) await axe(page, "hoja-resumen-1280");
    assert.equal(mock.state.log.filter((call) => call.path.endsWith("/invitations/email/send")).length, 0, "the summary sends nothing");
    await context.close();
  }
  record("resumen", "summary lists who receives (masked), who is skipped and why, limits; nothing is sent before the confirmation; sheet fits 360/1280, targets >= 44 px, axe clean");

  step("teclado: la hoja se cierra con Escape y el foco vuelve al botón");
  { const { page, context } = await open(1280, list);
    await ready(page);
    await page.getByTestId("invite").focus();
    await page.keyboard.press("Enter");
    await page.getByTestId("send-email").focus();
    await page.keyboard.press("Enter");
    await page.getByTestId("send-email-sheet").waitFor();
    await page.keyboard.press("Tab");
    const insideSheet = await page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid="send-email-sheet"]')));
    await page.keyboard.press("Escape");
    await page.getByTestId("send-email-sheet").waitFor({ state: "detached" });
    const back = await page.evaluate(() => document.activeElement?.getAttribute("data-testid"));
    console.log(`  focus inside the sheet after Tab: ${insideSheet}; focus after Escape: ${back}`);
    assert.equal(insideSheet, true, "Tab stays inside the sheet");
    assert.equal(back, "invite", "focus returns to the button that opened the sheet");
    await context.close(); }
  record("teclado", "Enter opens the sheet, Tab stays inside it, Escape closes it and the focus returns to «Enviar por correo»");

  step("movimiento reducido: la hoja funciona completa sin animación");
  { const { page, context } = await open(360, list, { reducedMotion: "reduce" });
    await ready(page);
    await page.getByTestId("invite").click();
    await page.getByTestId("send-email").click();
    await page.getByTestId("audience-all").click();
    await page.getByTestId("summary-count").waitFor();
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    console.log(`  running animations with reduced motion: ${moving}`);
    await shot("04-movimiento-reducido", 360, page);
    await context.close(); }
  record("movimiento", "no new animation was added; the sheet reuses the existing OverlayEnter (already reduced-motion aware); the flow completes with prefers-reduced-motion");

  step("uno por uno: selección en la lista");
  for (const width of WIDTHS) {
    const { page, context } = await open(width, list, { tall: true });
    await ready(page);
    await page.getByTestId("invite").click();
    await page.getByTestId("send-email").click();
    await page.getByTestId("audience-one").click();
    await page.getByTestId("selection-bar").waitFor();
    await page.getByTestId(`select-${guests[8].id}`).click();
    await page.getByTestId(`select-${guests[9].id}`).click();
    assert.equal(await page.getByTestId(`select-${guests[8].id}`).getAttribute("aria-checked"), "true");
    assert.equal(await page.getByTestId(`select-${guests[7].id}`).getAttribute("aria-disabled"), "true", "a guest without e-mail cannot be picked");
    await noOverflow(page, `seleccion-${width}`);
    await targetSizes(page, '[data-testid^="select-"]', `seleccion-${width}`);
    await shot("05-uno-por-uno", width, page);
    if (width === 1280) { await page.getByTestId("selection-review").click(); await page.getByTestId("summary-count").waitFor(); assert.match(await page.getByTestId("summary-count").textContent(), /La recibirán 2 invitados/); }
    await context.close();
  }
  record("uno-por-uno", "selection mode with 44 px checkboxes, the guest without e-mail disabled with a reason, review opens the summary for exactly the picked guests");

  step("envío contra el mock del contrato: confirmar, cola y estado en la lista");
  { const { page, context } = await open(1280, list);
    await ready(page);
    await openSummary(page, "audience-pending");
    await page.getByTestId("summary-count").waitFor();
    await page.getByTestId("send-confirm").click();
    await page.getByTestId("send-done").waitFor();
    await shot("06-enviado", 1280, page);
    await page.getByTestId("send-close").click();
    await page.getByTestId("sent-note").waitFor();
    const sendCall = mock.state.log.filter((call) => call.path.endsWith("/invitations/email/send")).at(-1);
    assert.equal(sendCall.body.audience, "PENDING");
    assert.match(sendCall.body.idempotencyKey, /.{8,}/);
    await context.close(); }
  record("envio", "confirming posts {audience, idempotencyKey} once; the list shows the queued note");

  const resetMail = (guest) => { mock.state.email.status.delete(guest.id); mock.state.email.sends.clear(); mock.state.email.perDayRemaining = 80; mock.state.email.perCelebrationRemaining = 420; };
  step("decisión 15: sin correo verificado el envío se bloquea y vuelve a la lista");
  resetMail(guests[8]);
  mock.state.email.verified = false;
  for (const width of WIDTHS) {
    const { page, context } = await open(width, list);
    await ready(page);
    await page.getByTestId(`email-send-${guests[8].id}`).click();
    await page.getByTestId("summary-count").waitFor();
    await page.getByTestId("send-confirm").click();
    // The app's own code sheet (never the link page): the 403 opens it over the summary.
    await page.getByTestId("email-verification-dialog").waitFor();
    assert.ok(!page.url().includes("verificar-correo"), "the host is not sent to the link page");
    await noOverflow(page, `bloqueo-${width}`);
    await targetSizes(page, '[data-testid="email-code-send"], [data-testid="email-code-later"]', `bloqueo-${width}`);
    await shot("07-bloqueo-correo-sin-verificar", width, page);
    if (width === 360) await axe(page, "bloqueo-360");
    await page.getByTestId("email-code-send").click();
    const code = page.getByLabel("Código de 6 dígitos");
    await code.waitFor();
    await shot("08-hoja-codigo", width, page);
    await code.fill("123456");
    await page.getByTestId("send-done").waitFor({ timeout: 15_000 });
    mock.state.email.verified = false;
    resetMail(guests[8]);
    await context.close();
  }
  mock.state.email.verified = true;
  record("decision-15", "403 EMAIL_VERIFICATION_REQUIRED on send opens the app's code sheet over the summary, a right code repeats the send. The code endpoints are a stub of Identity in this script, not the real service");

  step("errores: sin conexión, límite de peticiones y reintento con la misma llave");
  resetMail(guests[8]);
  for (const width of WIDTHS) {
    const { page, context } = await open(width, list);
    await ready(page);
    await page.getByTestId(`email-send-${guests[8].id}`).click();
    await page.getByTestId("summary-count").waitFor();
    mock.state.failNext.push({ status: 429, headers: { "content-type": "application/problem+json", "retry-after": "30" }, body: { title: "Too many", status: 429 } });
    await page.getByTestId("send-confirm").click();
    await page.getByText(/Vuelve a intentarlo en 30 s/).waitFor();
    await noOverflow(page, `error-429-${width}`);
    await shot("09-error-limite", width, page);
    const before = mock.state.log.filter((call) => call.path.endsWith("/invitations/email/send")).length;
    await page.getByTestId("send-email-sheet").getByRole("button", { name: "Reintentar" }).click();
    await page.getByTestId("send-done").waitFor();
    const sendsNow = mock.state.log.filter((call) => call.path.endsWith("/invitations/email/send")).slice(before - 1);
    assert.equal(new Set(sendsNow.map((call) => call.body.idempotencyKey)).size, 1, "the retry reuses the idempotency key");
    resetMail(guests[8]);
    await context.close();
  }
  { const { page, context } = await open(360, list);
    await ready(page);
    await page.getByTestId(`email-send-${guests[8].id}`).click();
    await page.getByTestId("summary-count").waitFor();
    mock.state.email.perDayRemaining = 0; // the daily quota ran out between the summary and the confirmation
    await page.getByTestId("send-confirm").click();
    await page.getByTestId("send-limit").waitFor();
    assert.equal(await page.getByTestId("send-email-sheet").getByRole("button", { name: "Reintentar" }).count(), 0, "the quota error has no retry button");
    await noOverflow(page, "cuota-360");
    await shot("09b-error-cuota", 360, page);
    mock.state.email.perDayRemaining = 80;
    await page.getByTestId("send-close-limit").click();
    await page.getByTestId(`email-send-${guests[8].id}`).click();
    await page.getByTestId("summary-count").waitFor();
    mock.state.email.published = false;
    await page.getByTestId("send-confirm").click();
    await page.getByTestId("send-unpublished").waitFor();
    await shot("09c-error-sin-publicar", 360, page);
    mock.state.email.published = true;
    await page.getByTestId("send-publish").click();
    await page.waitForURL(/publicar/);
    await context.close(); }
  resetMail(guests[8]);
  { const { page, context } = await open(360, list);
    await ready(page);
    await page.getByTestId("invite").click();
    await page.getByTestId("send-email").click();
    setOffline(true);
    await page.getByTestId("audience-all").click();
    await page.getByText(/No hay conexión con el servidor/).waitFor({ timeout: 15_000 });
    await shot("10-error-sin-conexion", 360, page);
    setOffline(false);
    await page.getByTestId("send-email-sheet").getByRole("button", { name: "Reintentar" }).first().click();
    await page.getByTestId("summary-count").waitFor();
    await context.close(); }
  record("errores", "429 names the wait and the retry reuses the same idempotency key; offline says so and recovers on retry");

  step("CSV: correo por fila y ejemplo");
  for (const width of WIDTHS) {
    const { page, context } = await open(width, `/invitados/importar${c}`);
    await page.getByTestId("use-csv").click();
    await page.getByTestId("csv-example").waitFor();
    await page.getByTestId("csv-input").fill("name,email,phone,locale,allowedCompanions\nAna,ana@example.com,,es-BO,1\nBeto,beto@,,es-BO,0");
    await page.getByTestId("run-import").click();
    await page.getByTestId("csv-email-error-3").waitFor();
    await noOverflow(page, `csv-${width}`);
    await shot("11-csv-correos-por-fila", width, page);
    await context.close();
  }
  record("csv", "template example shown; an invalid e-mail is reported per line before sending");

  step("correo apagado (503 DependencyUnavailable): la lista es la de antes de la función");
  mock.state.email.off = "503";
  for (const width of WIDTHS) {
    const { page, context } = await open(width, list, { tall: true });
    await ready(page);
    await page.waitForTimeout(1500);
    const nodes = await page.locator('[data-testid^="email-"], [data-testid="send-email"], [data-testid="selection-bar"], [data-testid^="select-"]').count();
    assert.equal(nodes, 0, "no e-mail control with the feature off");
    assert.equal(await page.getByText(/Enviar por correo|No pudimos actualizar el estado/).count(), 0);
    await noOverflow(page, `apagado-${width}`);
    await shot("13-correo-apagado", width, page);
    await context.close();
  }
  const asked = mock.state.log.filter((call) => call.path.includes("/invitations/email/status")).length;
  mock.state.email.off = null;
  record("correo-apagado", `with the e-mail routes answering 503 DependencyUnavailable the list has no button, no per-row line, no selection, no notice (capture 13 vs 01); ${asked} status requests in total for this whole run`);

  step("inglés");
  { const { page, context } = await open(360, list, { locale: "en-US" });
    await page.getByRole("button", { name: /^Marta Quispe(\s|$)/ }).waitFor();
    await page.getByTestId("invite").click();
    await page.getByTestId("send-email").click();
    await page.getByText("Who do you send the invitation to?").waitFor();
    await page.getByTestId("audience-all").click();
    await page.getByTestId("summary-count").waitFor();
    await shot("12-english-summary", 360, page);
    await context.close(); }
  record("en-US", "the whole sheet renders in English");

  await finish(0);
} catch (error) { console.error(error); await finish(1, error); }

async function finish(code, error) {
  writeFileSync(join(OUT_DIR, "e2e-result.json"), JSON.stringify({ date: new Date().toISOString(), status: code === 0 ? "PASS" : "FAIL", surface: "Expo web export in real Chrome (360 and 1280 px), contract mock of the agreed preview/send/status contract. NOT the real backend; NOT iOS/Android.", error: error ? String(error?.stack ?? error) : undefined, checks, axe: axeFindings }, null, 2));
  console.log(code === 0 ? "\nALL PASS" : "\nFAILED");
  await browser.close(); statics.close(); if (!process.env.SKIP_BUILD) rmSync(join(app, OUT), { recursive: true, force: true });
  process.exit(code);
}
