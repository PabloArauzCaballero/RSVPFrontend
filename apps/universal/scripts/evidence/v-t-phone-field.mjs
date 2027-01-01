#!/usr/bin/env node
/**
 * V-T · Evidence of the phone field (V1–V4) on the host's «Agregar invitado» form, in a real Chromium at iPhone width.
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/evidence/v-t-phone-field.mjs --base http://localhost:8320 --api http://localhost:8320/api --out <dir>
 *
 * The app is the exported web build (`EXPO_PUBLIC_API_URL=/api expo export --platform web`: a release build only accepts https or
 * same-origin, as behind the web image's nginx), served by any static server that passes `/api/*` to the contract mock
 * (scripts/visual-mock.ts). The mock has no Identity, so the browser answers the web session refresh and `GET /users/me` with a
 * host (`page.route`); every guest call goes to the mock. It proves the screen and the request body the app sends, NOT the
 * integration with the real Guest service (see docs/progress/v-t-telefono-pais.md for that limit).
 *
 * For light and dark at 390×844 it records: the empty form (Bolivia chosen), the country sheet open, the search by code, the number
 * typed short with no message while typing, the message after leaving the field, and the saved guest; plus the POST body.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const arg = (name, fallback) => { const index = process.argv.indexOf(`--${name}`); return index > 0 ? process.argv[index + 1] : fallback; };
const BASE = arg("base", "http://localhost:8320");
const API = arg("api", "http://localhost:8320/api");
const OUT = arg("out", "v-t-evidence");
const CELEBRATION = arg("celebration", "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6");
const THEMES = ["light", "dark"];
const NOW = "2026-11-20T12:00:00.000Z";
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const TOKEN = `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST"], organizationIds: ["o-1"], email_verified: true, exp: 4102444800 })}.x`;
const ME = { id: "u-host", email: "ana@example.test", roles: ["HOST"], emailVerified: true, profile: { givenName: "Ana", familyName: "Rojas", phone: null, country: "BO", city: "La Paz", locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false }, createdAt: NOW, updatedAt: NOW };

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const report = [];
for (const theme of THEMES) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, locale: "es-BO", hasTouch: true, isMobile: true });
  await context.route(`${API}/identity/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/refresh")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: TOKEN, expiresIn: 3600 }) });
    if (path.endsWith("/users/me")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(ME) });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [] }) });
  });
  const page = await context.newPage();
  const posts = [];
  page.on("request", (request) => { if (request.method() === "POST" && /\/guests\/celebrations\/[^/]+\/guests$/.test(new URL(request.url()).pathname)) posts.push(request.postDataJSON()); });
  const shot = async (name) => { const file = join(OUT, `${name}-${theme}-390x844.png`); await page.screenshot({ path: file }); return file; };
  const id = (testId) => page.locator(`[data-testid="${testId}"]`);

  await page.goto(`${BASE}/invitados/nuevo?c=${CELEBRATION}`);
  await id("guest-phone").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(600);
  const country = await id("guest-phone-country").getAttribute("aria-label");
  await id("guest-phone").scrollIntoViewIfNeeded();
  const empty = await shot("1-formulario-bolivia");

  await id("guest-phone-country").click();
  await id("guest-phone-country-search").waitFor();
  await page.waitForTimeout(300);
  const firstOptions = await page.locator('[role="radio"]').evaluateAll((nodes) => nodes.slice(0, 4).map((node) => node.getAttribute("aria-label")));
  const open = await shot("2-select-abierto");
  await id("guest-phone-country-search").fill("+54");
  await page.waitForTimeout(200);
  const searched = await page.locator('[role="radio"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  const search = await shot("3-select-buscar-codigo");
  await id("guest-phone-country-search").fill("bol");
  await page.locator('[data-testid="guest-phone-country-option-BO"]').click();
  await page.waitForTimeout(200);

  await page.getByLabel("Nombre", { exact: true }).fill("Luz Mamani");
  await id("guest-phone").click();
  await id("guest-phone").pressSequentially("7737723", { delay: 30 });
  const typingHasError = await page.getByText("Revisa el número: faltan o sobran dígitos.").count();
  const typing = await shot("4-escribiendo-sin-error");
  await page.getByLabel("Acompañantes permitidos").click();
  await page.waitForTimeout(200);
  await id("guest-phone").scrollIntoViewIfNeeded();
  const blurHasError = await page.getByText("Revisa el número: faltan o sobran dígitos.").count();
  const blurred = await shot("5-error-al-salir");

  await id("guest-phone").click();
  await id("guest-phone").press("End");
  await id("guest-phone").pressSequentially("2", { delay: 30 });
  await id("save-guest").click();
  const success = page.getByText(/ya está en tu lista/).first();
  await success.waitFor({ timeout: 15_000 });
  await success.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  const saved = await shot("6-guardado");

  report.push({ theme, viewport: "390x844", countryButton: country, firstOptions, searchPlus54: searched, typingHasError, blurHasError, posts, shots: [empty, open, search, typing, blurred, saved] });
  await context.close();
}
await browser.close();
writeFileSync(join(OUT, "resultado.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report.map(({ shots, ...rest }) => rest), null, 2));
