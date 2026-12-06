// V-P (FE #292) · «Proveedores para tu evento» on the host's Inicio: axe-core of the repo (node_modules/axe-core, 4.14) and the swipe hint, measured in the
// browser. For every width, scheme and language it checks:
//   - axe (wcag2a, wcag2aa, wcag21a, wcag21aa) on the whole page with the section in view: no critical or serious finding (label-content-name-mismatch included);
//   - each card of the two rows: no aria-label, so its accessible name is its visible text (WCAG 2.5.3);
//   - the hint «Desliza para ver más» is pointed to (aria-describedby) by every card of a row that really slides (scrollWidth > clientWidth) and by none of a
//     row whose cards all fit, and the text it points to is the hint.
// Exit 1 on any failure. Read only: it never writes to the backend.
//
// Against the real backend (TEST), a host of test signed in by the app's own login:
//   APP=http://localhost:8310 CELEBRATION=<id> EMAIL=<host> PASSWORD=<password> CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
//     node apps/universal/scripts/evidence/v-p-home-axe.mjs
// Against the contract mock (yarn workspace @rsvp/universal test:visual servers, VISUAL_REUSE_SERVERS=1), with a fixed catalogue answered by the browser:
//   STUB=1 node apps/universal/scripts/evidence/v-p-home-axe.mjs
// Options: WIDTHS (390,1280) · SCHEMES (light,dark) · LOCALES (es-BO,en-US) · OUT=<file.json> · SHOTS=<dir> (390×844 screenshots of the section).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const AXE_SOURCE = readFileSync(axePath, "utf8");
const AXE_VERSION = JSON.parse(readFileSync(require.resolve("axe-core/package.json"), "utf8")).version;
const MOCK_CELEBRATION_ID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";

const APP = process.env.APP ?? "http://localhost:8310";
const STUB = process.env.STUB === "1";
const CELEBRATION = process.env.CELEBRATION ?? (STUB ? MOCK_CELEBRATION_ID : undefined);
if (!CELEBRATION) throw new Error("CELEBRATION=<id> is required against a real backend (STUB=1 uses the mock's celebration).");
const WIDTHS = (process.env.WIDTHS ?? "390,1280").split(",").map(Number);
const SCHEMES = (process.env.SCHEMES ?? "light,dark").split(",");
const LOCALES = (process.env.LOCALES ?? "es-BO,en-US").split(",");
const HINT = { "es-BO": "Desliza para ver más", "en-US": "Swipe to see more" };
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** The fixed catalogue of STUB=1: five categories (they do not fit at 390, they do at 1280) and two paid providers with an uploaded cover. */
const PHOTO = readFileSync(new URL("../../assets/icon.png", import.meta.url));
const STUB_CATEGORIES = [["VENUE", "salones", "Salones de eventos", 4], ["PHOTOGRAPHY", "fotografia", "Fotografía", 3], ["CATERING", "catering", "Catering y banquetes", 2], ["MUSIC", "musica", "Música y DJ", 2], ["DECOR", "decoracion", "Decoración", 1]]
  .map(([code, slug, name, count], index) => ({ code, slug, name, order: index + 1, count }));
const card = (slug, name, category) => ({ listingId: `l-${slug}`, providerId: `p-${slug}`, providerSlug: slug, providerName: name, name: `${name} · oferta`, category, sponsored: true, city: "Cochabamba", department: "Cochabamba", verified: true, imageUrl: `https://media.v-p.test/${slug}.png` });
const STUB_CARDS = [card("foto-andina", "Foto Andina", "PHOTOGRAPHY"), card("salon-real", "Salón Real del Valle", "VENUE")];

async function stub(context) {
  await context.route(/\/providers\/categories\?/, (route) => route.fulfill({ json: { items: STUB_CATEGORIES } }));
  await context.route(/\/providers\?view=host/, (route) => route.fulfill({ json: { items: STUB_CARDS, total: STUB_CARDS.length, page: 1, pageSize: 12 } }));
  await context.route(/^https:\/\/media\.v-p\.test\//, (route) => route.fulfill({ contentType: "image/png", body: PHOTO }));
}

async function login(page) {
  await page.goto(`${APP}/login`);
  await page.getByLabel(/^(Correo electrónico|Correo|Email)$/).filter({ visible: true }).fill(process.env.EMAIL);
  await page.getByLabel(/^(Contraseña|Password)$/).filter({ visible: true }).fill(process.env.PASSWORD);
  await page.getByRole("button", { name: /^(Iniciar sesión|Entrar|Sign in|Log in)$/ }).filter({ visible: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

/** What a row says in the browser: whether it slides, and per card its aria-label, visible text and the text its aria-describedby points to. */
function readRow(testId) {
  const row = document.querySelector(`[data-testid="${testId}"]`);
  if (!row) return null;
  const scroller = [...row.querySelectorAll("div")].find((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX));
  const cards = [...row.querySelectorAll('[role="button"]')].map((el) => {
    const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    return { id: el.dataset.testid, ariaLabel: el.getAttribute("aria-label"), text: el.innerText.replace(/\s+/g, " ").trim(), description: ids.map((id) => document.getElementById(id)?.textContent ?? "<missing>").join(" ") };
  });
  return { slides: scroller ? scroller.scrollWidth > scroller.clientWidth + 1 : false, scrollWidth: scroller?.scrollWidth, clientWidth: scroller?.clientWidth, cards };
}

const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const results = [];
const failures = [];
for (const locale of LOCALES) for (const scheme of SCHEMES) for (const width of WIDTHS) {
  const height = width <= 430 ? 844 : 900;
  const context = await browser.newContext({ viewport: { width, height }, locale, colorScheme: scheme });
  context.setDefaultTimeout(30_000);
  if (STUB) await stub(context);
  await context.addInitScript((lang) => { try { localStorage.setItem("rsvp.locale", lang); } catch { /* storage off: the browser language decides */ } }, locale);
  const page = await context.newPage();
  if (process.env.EMAIL) await login(page);
  await page.goto(`${APP}/inicio?c=${CELEBRATION}`);
  const section = page.getByTestId("home-providers-row").or(page.getByTestId("home-providers-empty")).or(page.getByTestId("home-providers-error")).first();
  await section.waitFor();
  await section.scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(800);

  await page.addScriptTag({ content: AXE_SOURCE });
  const axe = await page.evaluate(async (tags) => {
    const run = await window.axe.run(document, { runOnly: { type: "tag", values: tags } });
    return { version: window.axe.version, violations: run.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) })) };
  }, TAGS);
  const serious = axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  const rows = { categories: await page.evaluate(readRow, "home-providers-row"), featured: await page.evaluate(readRow, "home-featured-row") };

  const label = `${locale} ${scheme} ${width}`;
  if (axe.version !== AXE_VERSION) failures.push(`${label}: axe ${axe.version} in the page, ${AXE_VERSION} in node_modules`);
  for (const v of serious) failures.push(`${label}: axe ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).join(" | ")}`);
  for (const [name, row] of Object.entries(rows)) {
    if (!row) continue;
    for (const c of row.cards) {
      if (c.ariaLabel !== null) failures.push(`${label} ${name} ${c.id}: aria-label «${c.ariaLabel}» instead of its visible text`);
      const expected = row.slides ? HINT[locale] : "";
      if (c.description !== expected) failures.push(`${label} ${name} ${c.id}: description «${c.description}», expected «${expected}» (row ${row.slides ? "slides" : "fits"})`);
    }
  }
  results.push({ locale, scheme, width, height, axe: { version: axe.version, tags: TAGS, critical: axe.violations.filter((v) => v.impact === "critical").length, serious: axe.violations.filter((v) => v.impact === "serious").length, violations: axe.violations }, rows });
  console.log(`${label}: axe ${axe.version} critical+serious=${serious.length} · categories ${rows.categories ? `${rows.categories.cards.length} ${rows.categories.slides ? "slide" : "fit"}` : "-"} · featured ${rows.featured ? `${rows.featured.cards.length} ${rows.featured.slides ? "slide" : "fit"}` : "-"}`);

  if (process.env.SHOTS && width <= 430) {
    mkdirSync(process.env.SHOTS, { recursive: true });
    await page.screenshot({ path: join(process.env.SHOTS, `v-p-inicio-${width}x${height}-${scheme === "dark" ? "oscuro" : "claro"}-${locale}.png`) });
  }
  await context.close();
}
await browser.close();
const report = { date: new Date().toISOString(), app: APP, stub: STUB, axeCore: AXE_VERSION, failures, results };
if (process.env.OUT) writeFileSync(process.env.OUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(failures.length ? `FAIL (${failures.length})\n${failures.join("\n")}` : `OK: ${results.length} pages, 0 critical/serious, hint only where the row slides`);
process.exit(failures.length ? 1 : 0);
