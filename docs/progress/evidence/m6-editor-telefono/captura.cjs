// M6 · the design editor as the app's web view shows it: the page loads with the app's explicit signal (the script the app
// injects before the page loads) and the web view's bridge, at the web view's real free area (390x620, iPhone SE 375x560).
// Usage: CHROMIUM_PATH=/opt/pw-browsers/chromium node captura.cjs <outDir> <tag> [onlyCombo]
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2]; const TAG = process.argv[3] || 'antes'; const only = process.argv[4];
const DOC = JSON.parse(fs.readFileSync('/home/user/RSVPFrontend/apps/universal/e2e/fixtures/design-document.json', 'utf8'));
const C = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
const APP = 'http://localhost:8310';
let draft = 1;
const record = () => ({ id: 'd-1', kind: 'CELEBRATION', celebrationId: C, name: 'Mi invitación', draftVersion: draft, publishedVersion: null, hasUnpublishedChanges: false, document: DOC, createdAt: '2026-11-29T00:00:00Z', updatedAt: '2026-11-29T00:00:00Z' });
const box = (page, sel) => page.evaluate((s) => { const l = document.querySelector(s); if (!l) return null; const b = l.getBoundingClientRect(); if (!b.height) return null; return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width) }; }, sel);
const small = (page) => page.evaluate(() => [...document.querySelectorAll('button, select, input:not([type=checkbox]):not([type=radio]), a, [role=tab], [role=radio]')].filter((n) => { const b = n.getBoundingClientRect(); const st = getComputedStyle(n); return b.width > 0 && b.height > 0 && st.visibility !== 'hidden' && b.bottom > 0 && b.top < innerHeight && (b.height < 43.5 || b.width < 43.5); }).map((n) => `${(n.getAttribute('aria-label') || n.textContent || n.type || '').trim().slice(0, 24)} ${Math.round(n.getBoundingClientRect().width)}x${Math.round(n.getBoundingClientRect().height)}`));
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 620], [375, 560]]) {
    if (only && only !== `${w}-${scheme}`) continue;
    const base = `${OUT}/${TAG}-${w}x${h}-${scheme}`;
    const report = { viewport: `${w}x${h}`, scheme, picker: {}, editor: {} };
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'es-BO', colorScheme: scheme, reducedMotion: 'reduce' });
    // The app's web view: its bridge and the app's explicit signal, both present before the page's own scripts run.
    await ctx.addInitScript(() => { window.__posted = []; window.ReactNativeWebView = { postMessage: (d) => window.__posted.push(d) }; window.__RSVP_EMBEDDED__ = 'app'; });
    const errors = [];
    // 1 · No design yet: «Elige tu plantilla».
    {
      const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      await page.route('**/media/**', (route) => { const u = route.request().url(); return /designs/.test(u) ? route.fulfill({ status: 404, json: { type: 'about:blank', title: 'Not found', status: 404 } }) : route.continue(); });
      await page.goto(`${APP}/diseno?c=${C}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(5000);
      await page.screenshot({ path: `${base}-01-elige-plantilla.png` });
      report.picker.webShell = await page.getByTestId('persistent-shell').count();
      report.picker.preview = await box(page, '[data-testid="picker-preview"], [aria-label^="Vista previa"], [aria-label*="preview"]');
      report.picker.thumbnails = await page.locator('[data-testid="picker-card"] img, [data-testid="picker-card"] [data-thumb]').count();
      report.picker.cards = await page.locator('[data-testid="picker-card"]').count();
      report.picker.small = await small(page);
      report.picker.hScroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.close();
    }
    // 2 · With a design: the editor.
    {
      const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(String(e)));
      const saves = [];
      await page.route('**/media/**', async (route) => {
        const req = route.request(); const url = req.url();
        if (/versions/.test(url) && req.method() === 'GET') return route.fulfill({ json: { items: [], nextBefore: null } });
        if (/designs\/d-1\/draft/.test(url) && req.method() === 'PUT') { draft += 1; saves.push(Date.now()); return route.fulfill({ json: { ...record(), draftVersion: draft } }); }
        return /design/.test(url) ? route.fulfill({ json: record() }) : route.continue();
      });
      await page.goto(`${APP}/diseno?c=${C}`, { waitUntil: 'networkidle' });
      await page.locator('.de-shell').waitFor({ timeout: 60000 });
      await page.waitForTimeout(5000);
      await page.screenshot({ path: `${base}-02-editor-abre.png` });
      const e = report.editor;
      e.webShell = await page.getByTestId('persistent-shell').count();
      e.webBack = await page.getByTestId('design-back').count();
      e.bar = await box(page, '.de-bar');
      e.preview = await box(page, '[data-testid="live-preview"]');
      e.toolbar = await box(page, '.de-tabs');
      e.previewShare = e.preview ? +(e.preview.h / h).toFixed(2) : null;
      e.smallOpen = await small(page);
      const tab = (name) => page.getByRole('tab', { name, exact: true });
      e.tools = {};
      for (const [n, name] of [['03', 'Plantilla'], ['04', 'Colores'], ['06', 'Letras'], ['07', 'Fotos'], ['08', 'Textos'], ['09', 'Secciones'], ['10', 'Estilo'], ['11', 'Publicar']]) {
        if (await tab(name).count()) { if ((await tab(name).getAttribute('aria-selected')) !== 'true') await tab(name).click(); }
        else if (name === 'Publicar' && (await page.getByTestId('open-publish').count())) await page.getByTestId('open-publish').click();
        else { e.tools[name] = 'missing'; continue; }
        await page.waitForTimeout(900); // the invitation settles at its new size before the picture
        await page.screenshot({ path: `${base}-${n}-${name.toLowerCase()}.png` });
        const sheet = await box(page, '.de-sheet:not([hidden])');
        const pv = await box(page, '[data-testid="live-preview"]');
        e.tools[name] = { sheet, sheetShare: sheet ? +(sheet.h / h).toFixed(2) : null, preview: pv, small: await small(page) };
        if (name === 'Colores') {
          const colour = page.locator('.de-tabpanel:not([hidden]) input[type="color"]').first();
          await colour.scrollIntoViewIfNeeded();
          await colour.evaluate((node) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(node, '#aa3366'); node.dispatchEvent(new Event('input', { bubbles: true })); node.dispatchEvent(new Event('change', { bubbles: true })); });
          await page.waitForTimeout(900);
          await page.screenshot({ path: `${base}-05-color-cambiado.png` });
          e.statusAfterColour = await page.getByTestId('save-status').innerText();
        }
        if (name === 'Textos') {
          // The keyboard: the web view's visible height shrinks (≈ 290 pt keyboard + bar); the field being typed must stay in view.
          const field = page.locator('.de-tabpanel:not([hidden]) input[type="text"], .de-tabpanel:not([hidden]) textarea').first();
          if (await field.count()) {
            await field.tap();
            await page.setViewportSize({ width: w, height: h - 290 });
            await page.waitForTimeout(700);
            await field.fill('Ana & Luis · nos casamos');
            await page.waitForTimeout(500);
            await page.screenshot({ path: `${base}-08b-texto-con-teclado.png` });
            e.keyboard = { field: await field.boundingBox().then((b) => b && { top: Math.round(b.y), bottom: Math.round(b.y + b.height) }), visibleHeight: h - 290 };
            e.keyboard.fieldVisible = Boolean(e.keyboard.field && e.keyboard.field.top >= 0 && e.keyboard.field.bottom <= h - 290);
            await page.setViewportSize({ width: w, height: h });
            await page.waitForTimeout(500);
          }
        }
      }
      const undo = page.getByRole('button', { name: /Deshacer/ });
      e.undoEnabled = (await undo.count()) ? await undo.isEnabled() : null;
      await page.waitForTimeout(2500);
      e.status = await page.getByTestId('save-status').innerText();
      e.saves = saves.length;
      e.hScroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      e.posted = await page.evaluate(() => window.__posted);
      await page.close();
    }
    report.errors = errors;
    fs.writeFileSync(`${base}-metrics.json`, JSON.stringify(report, null, 2));
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
