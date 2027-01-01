#!/usr/bin/env node
/**
 * V-T · More evidence of the phone field (review of #289, points 5, 8 and 10): widths, English, axe, the sheet's last row and the
 * public site's quote form. Same setup as `v-t-phone-field.mjs` (exported web build + contract mock; Identity answered in the browser).
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/evidence/v-t-phone-field-more.mjs --base http://localhost:8320 \
 *     --api http://localhost:8320/api --out <dir> [--seo http://localhost:3120 --seo-slug salon-del-sol]
 *
  * App, «Agregar invitado»: at 360×800, 768×1024 and 1280×800 (light and dark) the form and the open sheet; at 390×844 in en-US the form, the
 * sheet and the error after leaving the field; axe (wcag2a/aa, wcag21a/aa) on the closed form, the open sheet and the error state;
 * and the sheet scrolled to its last country with its bottom margin measured. With `--seo`, the public quote form at 390×844 (light
 * and dark): closed, panel open and the error after leaving the number. It proves layout and accessibility against the mock, NOT
 * the integration with the real backend.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "playwright";

const arg = (name, fallback) => { const index = process.argv.indexOf(`--${name}`); return index > 0 ? process.argv[index + 1] : fallback; };
const BASE = arg("base", "http://localhost:8320");
const API = arg("api", "http://localhost:8320/api");
const OUT = arg("out", "v-t-evidence");
const SEO = arg("seo", "");
const SEO_SLUG = arg("seo-slug", "salon-del-sol");
const CELEBRATION = arg("celebration", "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6");
const NOW = "2026-11-20T12:00:00.000Z";
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const TOKEN = `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST"], organizationIds: ["o-1"], email_verified: true, exp: 4102444800 })}.x`;
const me = (locale) => ({ id: "u-host", email: "ana@example.test", roles: ["HOST"], emailVerified: true, profile: { givenName: "Ana", familyName: "Rojas", phone: null, country: "BO", city: "La Paz", locale, timeZone: "America/La_Paz", marketingOptIn: false }, createdAt: NOW, updatedAt: NOW });

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});

/** axe on the page as it is now: only critical and serious violations are listed (the gate's rule). */
async function axe(page) {
  if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ content: AXE });
  const result = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }));
  return result.violations.filter((violation) => ["critical", "serious"].includes(violation.impact)).map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.map((node) => node.target.join(" ")).slice(0, 5) }));
}

async function appContext({ width, height, theme, locale }) {
  const mobile = width < 800;
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: theme, locale, hasTouch: mobile, isMobile: mobile });
  await context.route(`${API}/identity/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/refresh")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: TOKEN, expiresIn: 3600 }) });
    if (path.endsWith("/users/me")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(me(locale)) });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [] }) });
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/invitados/nuevo?c=${CELEBRATION}`);
  await page.locator('[data-testid="guest-phone"]').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(600);
  return { context, page, id: (testId) => page.locator(`[data-testid="${testId}"]`) };
}

const report = { app: [], english: null, axe: [], lastRow: [], seo: [] };

// 360 and 1280, light and dark: the closed form and the open sheet.
for (const [width, height] of [[360, 800], [768, 1024], [1280, 800]]) {
  for (const theme of ["light", "dark"]) {
    const { context, page, id } = await appContext({ width, height, theme, locale: "es-BO" });
    await id("guest-phone").scrollIntoViewIfNeeded();
    const size = `${width}x${height}`;
    const closed = join(OUT, `7-formulario-${theme}-${size}.png`);
    await page.screenshot({ path: closed });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await id("guest-phone-country").click();
    await id("guest-phone-country-search").waitFor();
    await page.waitForTimeout(300);
    const open = join(OUT, `8-select-abierto-${theme}-${size}.png`);
    await page.screenshot({ path: open });
    report.app.push({ size, theme, horizontalOverflow: overflow, shots: [closed, open].map((file) => file.split("/").pop()) });
    await context.close();
  }
}

// English at 390×844: the labels, the sheet and the error come from en-US.
{
  const { context, page, id } = await appContext({ width: 390, height: 844, theme: "light", locale: "en-US" });
  const country = await id("guest-phone-country").getAttribute("aria-label");
  await id("guest-phone").scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(OUT, "9-formulario-en-US-light-390x844.png") });
  await id("guest-phone-country").click();
  await id("guest-phone-country-search").waitFor();
  await page.waitForTimeout(300);
  const firstOptions = await page.locator('[role="radio"]').evaluateAll((nodes) => nodes.slice(0, 4).map((node) => node.getAttribute("aria-label")));
  await page.screenshot({ path: join(OUT, "10-select-abierto-en-US-light-390x844.png") });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  await id("guest-phone").click();
  await id("guest-phone").pressSequentially("7737723", { delay: 20 });
  await page.locator('[data-testid="guest-phone-country"]').focus();
  await page.waitForTimeout(200);
  const error = await page.locator('[role="alert"]').allTextContents();
  await id("guest-phone").scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(OUT, "11-error-en-US-light-390x844.png") });
  report.english = { countryButton: country, firstOptions, errorAfterLeaving: error };
  await context.close();
}

// axe and the sheet's last row, at 390×844 in light and dark.
for (const theme of ["light", "dark"]) {
  const { context, page, id } = await appContext({ width: 390, height: 844, theme, locale: "es-BO" });
  const closed = await axe(page);
  await id("guest-phone").click();
  await id("guest-phone").pressSequentially("7737723", { delay: 20 });
  await page.getByLabel("Acompañantes permitidos").click();
  await page.waitForTimeout(200);
  const describedBy = await id("guest-phone").getAttribute("aria-describedby");
  const describedText = describedBy ? await page.locator(`[id="${describedBy}"]`).textContent() : null;
  const withError = await axe(page);
  await id("guest-phone-country").click();
  await id("guest-phone-country-search").waitFor();
  await page.waitForTimeout(300);
  const open = await axe(page);
  report.axe.push({ theme, size: "390x844", closedForm: closed, errorState: withError, openSheet: open, numberDescribedBy: describedText });

  // Scroll the list to its end: the last country must be whole above the sheet's bottom margin (V37).
  await page.locator('[data-testid="guest-phone-country-option-ZW"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const measure = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="guest-phone-country-panel"]');
    const last = document.querySelector('[data-testid="guest-phone-country-option-ZW"]');
    const p = panel.getBoundingClientRect();
    const l = last.getBoundingClientRect();
    return { panelBottom: Math.round(p.bottom), lastRowBottom: Math.round(l.bottom), lastRowHeight: Math.round(l.height), paddingBottom: getComputedStyle(panel).paddingBottom, viewport: window.innerHeight };
  });
  const shot = join(OUT, `12-lista-al-final-${theme}-390x844.png`);
  await page.screenshot({ path: shot });
  report.lastRow.push({ theme, ...measure, shot: shot.split("/").pop() });
  await context.close();
}

// The public site's quote form (seo-web, `PhoneInput`).
if (SEO) {
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, locale: "es-BO", hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(`${SEO}/p/${SEO_SLUG}/cotizar`);
    const number = page.locator("#phone");
    await number.waitFor({ timeout: 60_000 });
    await number.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const closedShot = join(OUT, `13-seo-cotizar-${theme}-390x844.png`);
    await page.screenshot({ path: closedShot });
    const closed = await axe(page);
    const countryButton = page.getByRole("button", { name: /Código de país/ }).or(page.getByRole("combobox", { name: /Código de país/ })).first();
    const countryName = await countryButton.getAttribute("aria-label") ?? await countryButton.textContent();
    await countryButton.click();
    await page.waitForTimeout(300);
    const openShot = join(OUT, `14-seo-cotizar-select-${theme}-390x844.png`);
    await page.screenshot({ path: openShot });
    const open = await axe(page);
    await page.keyboard.press("Escape");
    await number.fill("7737723");
    await number.blur();
    await page.waitForTimeout(200);
    await number.scrollIntoViewIfNeeded();
    const errorShot = join(OUT, `15-seo-cotizar-error-${theme}-390x844.png`);
    await page.screenshot({ path: errorShot });
    const error = await page.locator('[role="alert"]').allTextContents();
    const hidden = await page.locator('input[type="hidden"][name="phone"]').inputValue();
    const withError = await axe(page);
    await number.fill("77377232");
    await number.blur();
    const savedValue = await page.locator('input[type="hidden"][name="phone"]').inputValue();
    report.seo.push({ theme, countryButton: countryName, errorAfterLeaving: error, hiddenWhileIncomplete: hidden, hiddenAfter77377232: savedValue, axe: { closed, open, withError }, shots: [closedShot, openShot, errorShot].map((file) => file.split("/").pop()) });
    await context.close();
  }
}

await browser.close();
writeFileSync(join(OUT, "resultado-mas.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
