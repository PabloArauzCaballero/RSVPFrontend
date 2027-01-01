// L1 (acceso) live walkthrough: Chromium (Playwright) → Expo web → Kong → identity (Postgres, Redis) with IDENTITY_LOGIN_REQUIRES_DEVICE_CODE=true.
// The e-mailed codes are read from identity's outbox (Notification need not run). Prints one PASS/FAIL line per check; exits 1 on the first failure.
//
// How to run it (docs/progress/l1-acceso-fe-2026-11-30.md):
//   1. RSVPBackend at the L1 branch: build identity (`./gradlew bootJar` in apps/identity-service) and start
//      `IDENTITY_LOGIN_REQUIRES_DEVICE_CODE=true docker compose up -d postgres redis rabbitmq kong identity-service` (Kong on :8000).
//   2. Here: `CI=1 EXPO_PUBLIC_API_URL=http://localhost:8000 npx expo start --web --port 8081` (8081 is one of Kong's local CORS origins).
//   3. `RSVP_BACKEND_DIR=../RSVPBackend node scripts/live/l1-acceso-live.mjs` (screenshots in L1_SHOTS_DIR, default /tmp/l1-acceso-live).
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const OUT = `${process.env.L1_SHOTS_DIR ?? "/tmp/l1-acceso-live"}/`; mkdirSync(OUT, { recursive: true });
const APP = process.env.L1_APP_URL ?? "http://localhost:8081", API = process.env.L1_API_URL ?? "http://localhost:8000";
const BACKEND = process.env.RSVP_BACKEND_DIR ?? "../RSVPBackend";
const EMAIL = `l1-${Date.now()}@example.test`, OLD = "una frase vieja y larga", NEW = "una frase nueva y larga";
const sql = (q) => execFileSync("docker", ["compose", "-f", `${BACKEND}/compose.yaml`, "exec", "-T", "postgres", "psql", "-U", "postgres", "-d", "identity_db", "-tAc", q], { encoding: "utf8" }).trim();
const lastCode = (type) => sql(`SELECT payload->>'code' FROM outbox_event WHERE event_type='${type}' AND payload->>'email'='${EMAIL}' ORDER BY event_sequence DESC LIMIT 1`);
const ok = (label, cond) => { console.log(`${cond ? "PASS" : "FAIL"} ${label}`); if (!cond) { process.exitCode = 1; throw new Error(label); } };
// Kong limits the credential routes to 10 per minute per IP (A1): honour Retry-After instead of reading the limit as a failure.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function post(path, body, headers = {}) {
  for (;;) {
    const reply = await fetch(API + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    if (reply.status !== 429) return reply;
    const wait = Number(reply.headers.get("retry-after") ?? "60");
    console.log(`(Kong rate limit: waiting ${wait} s)`);
    await sleep((wait + 1) * 1000);
  }
}
/** The browser steps cannot retry by themselves: start each block with a fresh minute of Kong's per-IP budget. */
const freshMinute = async () => { console.log("(waiting 61 s for a fresh Kong minute)"); await sleep(61_000); };

const reg = await post("/identity/auth/register", { email: EMAIL, password: OLD, role: "HOST", termsVersion: "2026-11" });
ok(`account created through Kong (${reg.status})`, reg.status === 201);
const otherSession = await (await post("/identity/auth/login", { email: EMAIL, password: OLD })).json();
ok("a session on «another device» exists before the reset", typeof otherSession.refreshToken === "string");

const unknown = await post("/identity/auth/password-recovery/code", { email: `nadie-${Date.now()}@example.test` });
const known = await post("/identity/auth/password-recovery/code", { email: EMAIL });
ok(`same 202 for an unknown and a known address (${unknown.status}/${known.status})`, unknown.status === 202 && known.status === 202 && (await unknown.text()) === (await known.text()));
const verifyUnknown = await post("/identity/auth/password-recovery/code/verify", { email: `nadie@example.test`, code: "123456" });
ok(`a code for an address without account is the same 422 (${verifyUnknown.status})`, verifyUnknown.status === 422);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-BO", timezoneId: "America/La_Paz" });
const page = await ctx.newPage();
await page.goto(`${APP}/login`);
await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
await page.getByTestId("recover-email").fill(EMAIL);
await page.getByTestId("recover-submit").click();
await page.getByTestId("recover-code").waitFor();
await page.screenshot({ path: `${OUT}1-codigo.png` });
ok("the code step opened (resend waits 60 s)", await page.getByRole("link", { name: "Pedir otro código" }).getAttribute("aria-disabled") === "true");
await page.getByLabel("Código de 6 dígitos").fill(lastCode("identity.password-recovery.code-requested.v1") === "000000" ? "111111" : "000000");
await page.getByText("El código es incorrecto o venció. Revísalo o pide uno nuevo.").waitFor();
ok("a wrong code shows the neutral message", true);
await page.getByLabel("Código de 6 dígitos").fill(lastCode("identity.password-recovery.code-requested.v1"));
await page.getByTestId("recover-password").waitFor();
await page.getByTestId("recover-password").fill(NEW);
await page.getByTestId("recover-password-confirm").fill(NEW + "x");
await page.getByText("Las contraseñas no coinciden.").waitFor();
await page.screenshot({ path: `${OUT}2-no-coinciden.png` });
ok("the mismatch is said while typing", true);
await page.getByTestId("recover-password-confirm").fill(NEW);
await page.getByText("Las contraseñas coinciden.").waitFor();
await page.getByTestId("recover-reset-submit").click();
await page.waitForURL((url) => !url.pathname.startsWith("/recuperar"), { timeout: 30000 });
await page.screenshot({ path: `${OUT}3-dentro.png` });
ok(`signed in after the reset (now at ${new URL(page.url()).pathname})`, true);
await freshMinute();
const oldLogin = await post("/identity/auth/login", { email: EMAIL, password: OLD });
ok(`the old password stops working (${oldLogin.status})`, oldLogin.status === 401);
const otherRefresh = await post("/identity/auth/refresh", { refreshToken: otherSession.refreshToken });
ok(`the other device's session ended (${otherRefresh.status})`, otherRefresh.status === 401);
ok("the reset proved the e-mail", sql(`SELECT email_verified_at IS NOT NULL FROM identity_user WHERE email='${EMAIL}'`) === "t");

await page.goto(`${APP}/perfil/dispositivos`);
await page.getByRole("list", { name: "Tus dispositivos de confianza" }).waitFor({ timeout: 30000 });
await page.screenshot({ path: `${OUT}4-dispositivos.png` });
const rows = await page.getByRole("listitem").allTextContents();
ok(`the browser that reset is remembered and marked «Este dispositivo»: ${JSON.stringify(rows)}`, rows.length === 1 && /Chrome · Linux/.test(rows[0]) && /Este dispositivo/.test(rows[0]));

await freshMinute();
// A second, unknown browser: the code is asked, with «Recordar este dispositivo» ticked.
const ctx2 = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, locale: "es-BO", timezoneId: "America/La_Paz", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1" });
const p2 = await ctx2.newPage();
await p2.goto(`${APP}/login`);
await p2.getByTestId("login-email").fill(EMAIL);
await p2.getByTestId("login-password").fill(NEW);
await p2.getByTestId("login-submit").click();
await p2.getByTestId("login-code").waitFor();
ok("a new browser is asked for the code", true);
ok("«Recordar este dispositivo» is ticked", await p2.getByRole("checkbox", { name: "Recordar este dispositivo" }).getAttribute("aria-checked") === "true");
await p2.screenshot({ path: `${OUT}5-codigo-dispositivo.png` });
await p2.getByLabel("Código de 6 dígitos").fill(lastCode("identity.login.device-code-requested.v1"));
await p2.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
await p2.goto(`${APP}/perfil/dispositivos`);
await p2.getByRole("list", { name: "Tus dispositivos de confianza" }).waitFor({ timeout: 30000 });
await p2.screenshot({ path: `${OUT}6-dos-dispositivos.png` });
const rows2 = await p2.getByRole("listitem").allTextContents();
ok(`both are listed and this one («Safari · iPhone») comes first, marked: ${JSON.stringify(rows2)}`, rows2.length === 2 && /Safari · iPhone/.test(rows2[0]) && /Este dispositivo/.test(rows2[0]) && !/Este dispositivo/.test(rows2[1]));

await freshMinute();
// Sign out and in again in the first browser: no code (trusted), the cookie token rotated, and the device is still listed.
await ctx.clearCookies({ name: "rsvp_refresh" });
await page.goto(`${APP}/login`);
await page.getByTestId("login-email").fill(EMAIL);
await page.getByTestId("login-password").fill(NEW);
await page.getByTestId("login-submit").click();
await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
ok("the remembered browser signs in again without a code", true);
await page.goto(`${APP}/login`).catch(() => undefined);
await ctx.clearCookies({ name: "rsvp_refresh" });
await page.goto(`${APP}/login`);
await page.getByTestId("login-email").fill(EMAIL);
await page.getByTestId("login-password").fill(NEW);
await page.getByTestId("login-submit").click();
await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });
ok("and a third time (the rotated token is the one presented: no replay, no revocation)", sql(`SELECT count(*) FROM account_security_event e JOIN identity_user u ON u.id=e.user_id WHERE u.email='${EMAIL}' AND e.event_type='trusted-device.replay-suspected'`) === "0");

// Remove the other device with confirmation.
await page.goto(`${APP}/perfil/dispositivos`);
await page.getByRole("list", { name: "Tus dispositivos de confianza" }).waitFor({ timeout: 30000 });
const iphone = page.getByRole("button", { name: "Quitar Safari · iPhone" });
await iphone.click();
await page.getByText("¿Quitar Safari · iPhone?").waitFor();
await page.screenshot({ path: `${OUT}7-confirmar-quitar.png` });
await page.getByTestId("device-confirm-remove").click();
await page.getByText("Quitamos el dispositivo.").waitFor();
const rows3 = await page.getByRole("listitem").allTextContents();
ok(`after confirming, only this browser is left: ${JSON.stringify(rows3)}`, rows3.length === 1 && /Chrome · Linux/.test(rows3[0]));
await page.screenshot({ path: `${OUT}8-quitado.png` });
await browser.close();
