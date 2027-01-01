// AFTER flow in the real Expo web app against the contract mock (design endpoints routed to the fixture).
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2]; const TAG = process.argv[3] || 'despues';
const only = process.argv[4];
const DOC = JSON.parse(fs.readFileSync('/home/user/RSVPFrontend/apps/universal/e2e/fixtures/design-document.json', 'utf8'));
const C = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
let draft = 1;
const record = () => ({ id: 'd-1', kind: 'CELEBRATION', celebrationId: C, name: 'Mi invitación', draftVersion: draft, publishedVersion: null, hasUnpublishedChanges: false, document: DOC, createdAt: '2026-11-29T00:00:00Z', updatedAt: '2026-11-29T00:00:00Z' });
const inView = (page, sel) => page.evaluate((s) => { const l = document.querySelector(s); if (!l) return null; const b = l.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), visible: b.height > 80 && b.bottom > 0 && b.top < innerHeight }; }, sel);
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  const combos = [];
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1280, 800]]) combos.push([scheme, w, h]);
  for (const [scheme, w, h] of combos) {
    if (only && only !== `${w}-${scheme}`) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'es-BO', colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    const saves = [];
    await page.route('**/media/**', async (route) => {
      const req = route.request(); const url = req.url();
      if (/versions/.test(url) && req.method() === 'GET') return route.fulfill({ json: { items: [], nextBefore: null } });
      if (/designs\/d-1\/draft/.test(url) && req.method() === 'PUT') { draft += 1; saves.push(Date.now()); return route.fulfill({ json: { ...record(), draftVersion: draft } }); }
      return /design/.test(url) ? route.fulfill({ json: record() }) : route.continue();
    });
    const base = `${OUT}/${TAG}-${w}-${scheme}`;
    const t0 = Date.now();
    await page.goto(`http://localhost:8310/diseno?c=${C}`, { waitUntil: 'networkidle' });
    await page.locator('.de-shell').waitFor({ timeout: 60000 });
    await page.waitForTimeout(6000);
    const report = { loadMs: Date.now() - t0, steps: {} };
    await page.screenshot({ path: `${base}-01-abre.png` });
    report.steps.open = await inView(page, '[data-testid="live-preview"]');
    const tab = (name) => page.getByRole('tab', { name, exact: true });
    for (const [n, name] of [['02', 'Plantilla'], ['03', 'Colores'], ['05', 'Letras'], ['06', 'Fotos'], ['07', 'Textos'], ['08', 'Secciones'], ['09', 'Estilo'], ['10', 'Publicar']]) {
      if (!(await tab(name).count())) continue;
      if ((await tab(name).getAttribute('aria-selected')) !== 'true') await tab(name).click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${base}-${n}-${name.toLowerCase()}.png` });
      report.steps[name] = await inView(page, '[data-testid="live-preview"]');
      if (name === 'Colores') {
        const colour = page.locator('.de-tabpanel:not([hidden]) input[type="color"]').first();
        await colour.scrollIntoViewIfNeeded();
        await colour.evaluate((n) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(n, '#aa3366'); n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); });
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${base}-04-color-cambiado.png` });
        report.steps.colourChanged = await inView(page, '[data-testid="live-preview"]');
        report.status1 = await page.getByTestId('save-status').innerText();
      }
    }
    await page.waitForTimeout(2500);
    report.status = await page.getByTestId('save-status').innerText();
    report.saves = saves.length;
    report.scrollOverflow = await page.evaluate(() => { const s = document.querySelector('[data-testid="design-editor-scroll"]'); return s ? s.scrollHeight - s.clientHeight : null; });
    report.hScroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    report.small = await page.evaluate(() => [...document.querySelectorAll('.de-shell button, .de-shell select, .de-shell input:not([type=checkbox]), .de-shell a, .de-shell [role=tab]')].filter((n) => { const b = n.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 44 || b.width < 44); }).map((n) => (n.getAttribute('aria-label') || n.textContent || n.type).slice(0, 30)));
    report.errors = errors;
    fs.writeFileSync(`${base}-metrics.json`, JSON.stringify(report, null, 2));
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
