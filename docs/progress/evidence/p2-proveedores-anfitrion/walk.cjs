// P2 walk in real Chromium against the local stack (real provider-catalog + contract mock for the rest). Screenshots + checks per viewport and scheme.
// node walk.cjs <outDir> [label]
const { chromium } = require(`${process.env.RSVP_FRONTEND ?? process.cwd()}/node_modules/playwright`);
const { default: AxeBuilder } = require(`${process.env.RSVP_FRONTEND ?? process.cwd()}/node_modules/@axe-core/playwright`);
const fs = require('node:fs');
const out = process.argv[2]; const label = process.argv[3] ?? 'despues';
fs.mkdirSync(out, { recursive: true });
const BASE = process.env.WEB ?? 'http://localhost:8312';
const C = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
const VIEWPORTS = [{ name: '390x844', width: 390, height: 844 }, { name: '375x667', width: 375, height: 667 }];
const SCHEMES = ['light', 'dark'];
const results = [];
const vis = (page, id) => page.locator(`[data-testid="${id}"]:visible`).first();

async function checks(page, where) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  // Every interactive control the screen draws must be at least 44 x 44 (WCAG 2.5.5 AAA target / iOS HIG); listed when smaller.
  const small = await page.evaluate(() => [...document.querySelectorAll('[role=button],button,a[href],[role=link],input,select,textarea,[role=tab]')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44) && getComputedStyle(el).visibility !== 'hidden'; })
    .map((el) => `${el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? el.textContent?.slice(0, 30)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`));
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => `${v.id}(${v.nodes.length})`);
  results.push({ where, overflow, small, serious });
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const vp of VIEWPORTS) for (const scheme of SCHEMES) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'es-BO', isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const tag = `${vp.name}-${scheme}`;
    const shot = async (name) => (await page.waitForTimeout(900), page.screenshot({ path: `${out}/${label}-${name}-${tag}.png` }));
    // 1. Inicio with the section.
    await page.goto(`${BASE}/inicio?c=${C}`);
    const section = vis(page, 'home-providers');
    await section.waitFor({ timeout: 90_000 });
    await vis(page, 'home-providers-row').waitFor({ timeout: 30_000 });
    await section.scrollIntoViewIfNeeded();
    await shot('inicio-seccion');
    await checks(page, `inicio ${tag}`);
    // 2. Full screen from a category of the row.
    await vis(page, 'home-category-PHOTOGRAPHY').click();
    await vis(page, 'host-providers-filters').waitFor();
    await page.locator('[data-testid^="host-provider-"]:visible').first().waitFor();
    await shot('lista-fotografia');
    await checks(page, `lista ${tag}`);
    // Whole of Bolivia, every category.
    await page.goto(`${BASE}/evento/proveedores?c=${C}&ciudad=bolivia`);
    await vis(page, 'host-providers-count').waitFor();
    await shot('lista-bolivia');
    // 3. The sheet.
    await page.locator('[data-testid^="host-view-provider-foto-altiplano"]:visible').first().click();
    await vis(page, 'host-provider-sheet').waitFor();
    await page.waitForTimeout(500);
    await shot('ficha');
    await checks(page, `ficha ${tag}`);
    await vis(page, 'host-provider-contact').scrollIntoViewIfNeeded();
    await shot('ficha-contacto');
    // 4. Quote: filled in from the celebration; send it.
    await vis(page, 'host-provider-quote').click();
    await vis(page, 'host-quote-form').waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=host-quote-email]')].some((el) => el.value) !== '', null, { timeout: 15_000 }).catch(() => undefined);
    await shot('cotizar');
    await checks(page, `cotizar ${tag}`);
    await page.locator('[data-testid="host-quote-items"]:visible').getByText('Cobertura completa de boda', { exact: false }).first().click();
    if (vp.name === '390x844' && scheme === 'light') {
      await vis(page, 'host-quote-name').fill('Ana Quispe');
      await vis(page, 'host-quote-email').fill(`ana.${Date.now()}@example.com`);
    }
    await vis(page, 'host-quote-submit').click();
    const sent = await vis(page, 'host-quote-sent').waitFor({ timeout: 15_000 }).then(() => true, () => false);
    await shot(sent ? 'cotizacion-enviada' : 'cotizacion-error');
    // 5. Mis cotizaciones.
    await page.goto(`${BASE}/evento/cotizaciones?c=${C}`);
    await page.locator('[data-testid^="my-quote-"]:visible, [data-testid=my-quotes-empty]:visible, [data-testid=my-quotes-error]:visible').first().waitFor({ timeout: 30_000 });
    await shot('mis-cotizaciones');
    await checks(page, `mis-cotizaciones ${tag}`);
    results.push({ where: `envio ${tag}`, sent });
    // 6. The preview no longer offers to leave for the browser.
    await page.goto(`${BASE}/preview?c=${C}`);
    await page.locator('[data-testid=preview-mobile]:visible').waitFor({ timeout: 60_000 });
    results.push({ where: `vista-previa ${tag}`, browserButton: await page.locator('[data-testid=open-guest-providers]').count() });
    await page.evaluate(() => { const m = document.querySelector('[role=main]'); if (m) m.scrollTop = m.scrollHeight; });
    await shot('vista-previa-sin-boton');
    await context.close();
  }
  await browser.close();
  fs.writeFileSync(`${out}/${label}-checks.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 1));
})().catch((error) => { console.error(error); process.exit(1); });
