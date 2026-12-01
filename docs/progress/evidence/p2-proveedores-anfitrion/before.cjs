const { chromium } = require(`${process.env.RSVP_FRONTEND ?? process.cwd()}/node_modules/playwright`);
const C = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6'; const out = process.argv[2];
(async () => { const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const vp of [{ n: '390x844', w: 390, h: 844 }, { n: '375x667', w: 375, h: 667 }]) for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'es-BO', isMobile: true, hasTouch: true }); const p = await ctx.newPage();
    await p.goto(`http://localhost:8312/inicio?c=${C}`); await p.locator('[data-testid=event-hero]:visible').waitFor({ timeout: 90000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => { const m = document.querySelector('[role=main]'); if (m) m.scrollTop = m.scrollHeight; window.scrollTo(0, document.body.scrollHeight); }); await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/antes-inicio-final-${vp.n}-${scheme}.png` });
    await p.goto(`http://localhost:8312/preview?c=${C}`); const btn = p.locator('[data-testid=open-guest-providers]:visible'); const found = await btn.waitFor({ timeout: 60000 }).then(() => true, () => false);
    if (found) { await btn.scrollIntoViewIfNeeded(); await p.waitForTimeout(800); }
    await p.screenshot({ path: `${out}/antes-vista-previa-boton-navegador-${vp.n}-${scheme}.png` }); console.log(vp.n, scheme, 'button', found);
    await ctx.close(); }
  await b.close(); })();
