// Captures the editor flow in the real Expo web app against the contract mock (design endpoints routed to a fixture).
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const TAG = process.argv[3] || 'antes';
const DOC = JSON.parse(fs.readFileSync('/home/user/RSVPFrontend/apps/universal/e2e/fixtures/design-document.json', 'utf8'));
const C = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
let draft = 1;
const record = () => ({ id: 'd-1', kind: 'CELEBRATION', celebrationId: C, name: 'Mi invitación', draftVersion: draft, publishedVersion: null, hasUnpublishedChanges: false, document: DOC, createdAt: '2026-11-29T00:00:00Z', updatedAt: '2026-11-29T00:00:00Z' });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'es-BO', colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/media/**', async (route) => {
      const req = route.request(); const url = req.url();
      if (/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } });
      if (/designs\/d-1\/draft/.test(url) && req.method() === 'PUT') { draft += 1; return route.fulfill({ json: { ...record(), draftVersion: draft } }); }
      return /design/.test(url) ? route.fulfill({ json: record() }) : route.continue();
    });
    const base = `${OUT}/${TAG}-${w}-${scheme}`;
    const t0 = Date.now();
    await page.goto(`http://localhost:8310/diseno?c=${C}`, { waitUntil: 'networkidle' });
    await page.locator('.de-shell').waitFor({ timeout: 60000 });
    await page.waitForTimeout(6000);
    const loadMs = Date.now() - t0;
    await page.screenshot({ path: `${base}-01-abre.png` });
    await page.screenshot({ path: `${base}-02-completo.png`, fullPage: true });
    // Scroll the inner scroller to show panel
    const sc = page.getByTestId('design-editor-scroll');
    const metrics = await page.evaluate(() => {
      const r = (s) => { const n = document.querySelector(s); if (!n) return null; const b = n.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
      const sc = document.querySelector('[data-testid="design-editor-scroll"]');
      return { bar: r('.de-bar'), side: r('.de-side'), stage: r('.de-stage'), live: r('[data-testid="live-preview"]'), panel: r('.de-panel'), scrollH: sc ? sc.scrollHeight : null, small: [...document.querySelectorAll('.de-shell button, .de-shell select, .de-shell input, .de-shell a')].filter((n) => { const b = n.getBoundingClientRect(); return b.width > 0 && (b.height < 44 || b.width < 44); }).length };
    });
    // first color input position
    const colour = page.locator('.de-panel input[type="color"]').first();
    await colour.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${base}-03-colores.png` });
    const colourY = await colour.evaluate((n) => n.getBoundingClientRect().y);
    const liveVisibleWhileEditing = await page.evaluate(() => { const l = document.querySelector('[data-testid="live-preview"]'); if (!l) return false; const b = l.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; });
    await colour.evaluate((n) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(n, '#aa3366'); n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${base}-04-color-cambiado.png` });
    const fonts = page.locator('.de-panel select').filter({ has: page.locator('option', { hasText: 'Playfair' }) }).first();
    if (await fonts.count()) { await fonts.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${base}-05-fuentes.png` }); }
    const sections = page.locator('.de-sections').first();
    if (await sections.count()) { await sections.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${base}-06-secciones.png` }); }
    const publish = page.locator('.de-publish');
    if (await publish.count()) { await publish.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${base}-07-publicar.png` }); }
    await sc.evaluate((n) => { n.scrollTop = 0; });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${base}-08-guardado.png` });
    const status = await page.getByTestId('save-status').innerText();
    fs.writeFileSync(`${base}-metrics.json`, JSON.stringify({ loadMs, metrics, colourY, liveVisibleWhileEditing, status, errors }, null, 2));
    await ctx.close();
  }
  // templates screen and picker
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'es-BO', colorScheme: 'light', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(`http://localhost:8310/templates?c=${C}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/${TAG}-${w}-light-09-plantillas.png`, fullPage: true });
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
