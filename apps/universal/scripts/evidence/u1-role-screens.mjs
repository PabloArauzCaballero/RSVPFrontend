#!/usr/bin/env node
/**
 * U1 · Visual sweep of the provider, organizer and administrator screens on a phone (Chromium, real browser).
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/evidence/u1-role-screens.mjs --base http://localhost:8312 --api http://localhost:28301 \
 *     --out <dir> [--label after] [--only provider,admin] [--skip-account]
 *
 * The app runs with `expo start --web` against the contract mock (scripts/visual-mock.ts). The mock has no identity, provider or
 * admin endpoints, so this script answers those in the browser (`page.route`) with fixed, contract-shaped data and a session of the
 * role under test (the web refresh call). It is NOT the real backend: it proves layout (nothing cut, 44 pt targets, one bottom bar,
 * light and dark), never the integration. Any API path nobody answers gets an empty list (`{ items: [] }`), so a screen shows its
 * empty or error state, which is part of what it must draw without cutting.
 *
 * For each role × screen × size × theme it records: horizontal overflow of the page, visible tap targets under 44×44 px, the bottom
 * bar's labels and which one is current, and a screenshot.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const arg = (name, fallback) => { const index = process.argv.indexOf(`--${name}`); return index > 0 ? process.argv[index + 1] : fallback; };
const BASE = arg("base", "http://localhost:8312");
const API = arg("api", "http://localhost:28301");
const OUT = arg("out", "u1-evidence");
const LABEL = arg("label", "after");
const ONLY = arg("only", "");
/** `--skip-account`: the base branch has no `/…/cuenta` screens (the «before» sweep). */
const SKIP_ACCOUNT = process.argv.includes("--skip-account");
/** `--match <text>`: only the screens whose path contains it; `--full`: full-page screenshots (the whole Profile). */
const MATCH = arg("match", "");
const FULL = process.argv.includes("--full");
const SIZES = [{ name: "390x844", width: 390, height: 844 }, { name: "375x667", width: 375, height: 667 }];
const THEMES = ["light", "dark"];

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = (sub, roles) => `${b64({ alg: "none" })}.${b64({ sub, roles, organizationIds: ["o-1"], email_verified: true, exp: 4102444800 })}.x`;
const NOW = "2026-11-20T12:00:00.000Z";
const me = (id, email, roles, givenName, familyName) => ({ id, email, roles, emailVerified: true, profile: { givenName, familyName, phone: null, country: "BO", city: "La Paz", locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false }, createdAt: NOW, updatedAt: NOW });
const PROVIDER = { id: "p-1", slug: "flores-del-valle", name: "Flores del Valle", status: "VERIFIED", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz", version: 3, ownerId: "u-provider" };

const ROLES = {
  provider: {
    session: token("u-provider", ["PROVIDER"]), me: me("u-provider", "luz@example.test", ["PROVIDER"], "Luz", "Mamani"),
    screens: ["/portal", "/portal/servicios", "/portal/agenda", "/portal/cotizaciones", "/portal/leads", "/portal/metricas", "/portal/perfil", "/portal/documentos", "/portal/destinos", "/portal/cuenta", "/portal/cuenta/datos", "/portal/cuenta/contrasena", "/portal/cuenta/dispositivos", "/portal/cuenta/eliminar-cuenta"]
  },
  organizer: {
    session: token("u-provider", ["PLANNER", "PROVIDER"]), me: me("u-provider", "org@example.test", ["PLANNER", "PROVIDER"], "Ana", "Quispe"),
    screens: ["/portal", "/portal/cuenta"]
  },
  admin: {
    session: token("u-admin", ["ADMIN"]), me: me("u-admin", "root@example.test", ["ADMIN"], "Rosa", "Flores"),
    screens: ["/admin/verificacion", "/admin/moderacion", "/admin/denuncias", "/admin/productos", "/admin/categorias", "/admin/geografia", "/admin/tipos-evento", "/admin/templates", "/admin/usuarios", "/admin/organizaciones", "/admin/partners", "/admin", "/admin/metricas", "/admin/operacion", "/admin/cuenta", "/admin/cuenta/datos", "/admin/cuenta/contrasena", "/admin/cuenta/dispositivos", "/admin/cuenta/eliminar-cuenta"]
  }
};

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function answer(route, role) {
  const request = route.request();
  const url = new URL(request.url());
  const path = url.pathname;
  const method = request.method();
  if (path === "/identity/auth/refresh") return json(route, { accessToken: role.session, expiresIn: 3600 });
  if (path === "/identity/users/me" && method === "GET") return json(route, role.me);
  if (path === "/identity/auth/devices" && method === "GET") return json(route, { items: [{ id: "d-1", label: "Chrome · Windows", current: true, lastUsedAt: NOW, createdAt: NOW }] });
  if (path === "/providers/mine") return json(route, { items: [PROVIDER] });
  if (path === "/providers/p-1" && method === "GET") return json(route, PROVIDER);
  if (path === "/providers/p-1/metrics") return json(route, { providerId: "p-1", from: url.searchParams.get("from") ?? NOW, to: url.searchParams.get("to") ?? NOW, totals: { impressions: 120, clicks: 18, validLeads: 6, invalidLeads: 1, ctr: 0.15 }, rows: [] });
  // Everything else: the contract mock when it knows the path, an empty list otherwise.
  try {
    const response = await route.fetch();
    if (response.status() !== 404) return route.fulfill({ response });
  } catch { /* the mock is down: fall through */ }
  if (method === "GET") return json(route, { items: [], total: 0 });
  return json(route, { title: "Not available in the evidence mock", status: 503 }, 503);
}

/** Runs in the page: what a person would see cut or too small. */
function inspect() {
  const doc = document.documentElement;
  const overflow = Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth;
  const small = [];
  for (const node of document.querySelectorAll('a, button, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="radio"], [role="checkbox"], input, textarea, select')) {
    const box = node.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    const style = getComputedStyle(node);
    if (style.visibility === "hidden" || style.display === "none") continue;
    if (box.bottom < 0 || box.top > window.innerHeight * 4) continue;
    if (box.height < 44 || box.width < 44) small.push({ label: (node.getAttribute("aria-label") || node.textContent || node.tagName).trim().slice(0, 60), w: Math.round(box.width), h: Math.round(box.height) });
  }
  const cut = [];
  for (const node of document.querySelectorAll("div[dir], div")) {
    const box = node.getBoundingClientRect();
    if (box.width > 0 && box.right > window.innerWidth + 1 && getComputedStyle(node).overflowX === "visible" && !node.closest('[style*="overflow"]')) cut.push(Math.round(box.right));
    if (cut.length > 5) break;
  }
  const navs = [...document.querySelectorAll('[role="navigation"]')];
  const bar = navs.at(-1);
  const tabs = bar ? [...bar.querySelectorAll('[role="link"], a, [role="button"]')].map((tab) => ({ label: tab.textContent.trim(), current: tab.getAttribute("aria-current") })) : [];
  const h1 = document.querySelector('[role="heading"][aria-level="1"], h1');
  return { overflow, small, cutRight: cut.length, tabs, title: h1?.textContent?.trim() ?? null };
}

// CHROMIUM_PATH: a system Chromium when the pinned Playwright has not downloaded its own (as in playwright.states.shared.ts).
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const report = [];
mkdirSync(OUT, { recursive: true });
for (const [roleName, role] of Object.entries(ROLES)) {
  if (ONLY && !ONLY.split(",").includes(roleName)) continue;
  for (const size of SIZES) {
    for (const theme of THEMES) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: theme, locale: "es-BO", deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await context.route(`${API}/**`, (route) => answer(route, role));
      const page = await context.newPage();
      for (const screen of role.screens.filter((path) => !(SKIP_ACCOUNT && path.includes("/cuenta")) && (!MATCH || path.endsWith(MATCH)))) {
        await page.goto(`${BASE}${screen}`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector('[role="heading"][aria-level="1"]', { timeout: 60_000 }).catch(() => undefined);
        await page.waitForTimeout(1200);
        const found = await page.evaluate(inspect);
        // The page scrolls inside the app's own ScrollView, so a full-page shot needs a taller window (same width, same layout).
        if (FULL) { await page.setViewportSize({ width: size.width, height: 2000 }); await page.waitForTimeout(600); }
        const file = `${LABEL}${FULL ? "-full" : ""}-${roleName}-${screen.replace(/^\//, "").replace(/\//g, "_") || "root"}-${size.name}-${theme}.png`;
        await page.screenshot({ path: join(OUT, file), fullPage: FULL });
        if (FULL) await page.setViewportSize({ width: size.width, height: size.height });
        report.push({ label: LABEL, role: roleName, screen, size: size.name, theme, file, ...found });
        process.stdout.write(`${roleName} ${screen} ${size.name} ${theme}: overflow=${found.overflow} small=${found.small.length} tabs=${found.tabs.map((tab) => `${tab.label}${tab.current ? "*" : ""}`).join("|")}\n`);
      }
      await context.close();
    }
  }
}
await browser.close();
writeFileSync(join(OUT, `${LABEL}-report.json`), JSON.stringify(report, null, 2));
