// M5 · walks the welcome in the real Expo web app (Chromium) and records the launch curtain and the swipe.
// node recorrido.cjs <outDir> <tag> [baseUrl]. Writes PNGs, WEBM videos and recorrido-<tag>.json (targets, routes, frame timing).
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const TAG = process.argv[3] || 'pasada';
const BASE = process.argv[4] || 'http://localhost:8411';
const exe = process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium';
fs.mkdirSync(OUT, { recursive: true });

const box = async (page, id) => { const b = await page.getByTestId(id).boundingBox(); return b && { w: Math.round(b.width), h: Math.round(b.height) }; };
/** Counts animation frames while `action` runs: average fps and frames slower than 20 ms (a dropped 60 fps frame). */
async function frames(page, action) {
  await page.evaluate(() => { window.__f = []; const tick = (t) => { window.__f.push(t); if (window.__on) requestAnimationFrame(tick); }; window.__on = true; requestAnimationFrame(tick); });
  await action();
  return page.evaluate(() => { window.__on = false; const f = window.__f; const d = f.slice(1).map((t, i) => t - f[i]); const total = f[f.length - 1] - f[0]; return { frames: f.length, ms: Math.round(total), fps: Math.round((d.length / total) * 1000), slow: d.filter((x) => x > 20).length, worstMs: Math.round(Math.max(...d)) }; });
}

(async () => {
  const browser = await chromium.launch({ executablePath: exe });
  const report = { tag: TAG, runs: [] };
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'es-BO', colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${BASE}/bienvenida`, { waitUntil: 'networkidle' });
    await page.getByTestId('welcome-next').waitFor({ timeout: 60000 });
    const run = { scheme, w, pages: [], targets: {}, errors };
    run.targets.skip = await box(page, 'welcome-skip');
    run.targets.next = await box(page, 'welcome-next');
    for (let i = 1; i <= 5; i += 1) {
      await page.waitForTimeout(400);
      const file = `${TAG}-pagina${i}-${w}-${scheme}.png`;
      await page.screenshot({ path: `${OUT}/${file}` });
      const status = await page.getByRole('status').textContent();
      const dots = await page.getByTestId('welcome-dots').getAttribute('aria-label');
      run.pages.push({ i, file, status, dots });
      if (i < 5) await page.getByTestId('welcome-next').click();
    }
    run.targets.register = await box(page, 'welcome-register');
    run.targets.signIn = await box(page, 'welcome-sign-in');
    run.skipOnLast = await page.getByTestId('welcome-skip').count();
    await page.getByTestId('welcome-register').click();
    await page.waitForURL('**/registro', { timeout: 15000 });
    run.registerGoesTo = new URL(page.url()).pathname;
    await page.goto(`${BASE}/bienvenida`, { waitUntil: 'networkidle' });
    await page.getByTestId('welcome-skip').click();
    await page.waitForURL('**/login', { timeout: 15000 });
    run.skipGoesTo = new URL(page.url()).pathname;
    await ctx.close();
    report.runs.push(run);
  }

  // Swipe with a finger (touch scroll gesture) on a phone, motion on: video + frame timing.
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, locale: 'es-BO', colorScheme: scheme, reducedMotion: 'no-preference', recordVideo: { dir: OUT, size: { width: 390, height: 844 } } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/bienvenida`, { waitUntil: 'networkidle' });
    await page.getByTestId('welcome-next').waitFor({ timeout: 60000 });
    await page.waitForTimeout(800);
    const cdp = await ctx.newCDPSession(page);
    // A finger: touchStart, moves every 16 ms, touchEnd. `from`→`to` in px; `hold` stops before lifting (mid-swipe frame).
    const drag = async (from, to, hold) => {
      const at = (x) => [{ x, y: 600 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) });
      const step = from > to ? -18 : 18;
      for (let x = from + step; step < 0 ? x >= to : x <= to; x += step) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(x) }); await page.waitForTimeout(16); }
      if (hold) await hold();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(650);
    };
    const timing = await frames(page, async () => { for (let i = 0; i < 4; i += 1) await drag(340, 40); });
    const status = await page.getByRole('status').textContent();
    await drag(40, 330, () => page.screenshot({ path: `${OUT}/${TAG}-a-mitad-de-deslizar-390-${scheme}.png` }));
    await page.screenshot({ path: `${OUT}/${TAG}-tras-deslizar-390-${scheme}.png` });
    const statusBack = await page.getByRole('status').textContent();
    const video = page.video();
    await ctx.close();
    const path = `${OUT}/${TAG}-deslizar-390-${scheme}.webm`;
    await video.saveAs(path); await video.delete();
    report[`swipe-${scheme}`] = { timing, statusAfterFourSwipes: status, statusAfterOneBack: statusBack, video: path.split('/').pop() };
  }

  // Launch curtain (dev demo /arranque replays the native curtain): motion on, then Reduce Motion.
  for (const [scheme, motion] of [['light', 'no-preference'], ['dark', 'no-preference'], ['light', 'reduce']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'es-BO', colorScheme: scheme, reducedMotion: motion, recordVideo: { dir: OUT, size: { width: 390, height: 844 } } });
    const page = await ctx.newPage();
    const start = Date.now();
    await page.goto(`${BASE}/arranque?listo=250`, { waitUntil: 'networkidle' });
    await page.getByTestId('welcome-next').waitFor({ timeout: 60000 });
    await page.waitForTimeout(1500);
    const clickAt = (Date.now() - start) / 1000;
    const seq = [];
    let timing;
    timing = await frames(page, async () => {
      await page.getByTestId('boot-replay').click({ force: true });
      const t0 = Date.now();
      while (Date.now() - t0 < 1300) {
        const phase = await page.evaluate(() => { const n = document.querySelector('[data-testid^="boot-curtain"]'); return n ? n.getAttribute('data-testid') : 'gone'; });
        seq.push({ ms: Date.now() - t0, phase });
        await page.waitForTimeout(30);
      }
    });
    const gone = seq.find((s) => s.phase === 'gone');
    const video = page.video();
    await ctx.close();
    const path = `${OUT}/${TAG}-arranque-390-${scheme}-${motion}.webm`;
    await video.saveAs(path); await video.delete();
    report[`boot-${scheme}-${motion}`] = { clickAtSeconds: clickAt, goneAfterMs: gone ? gone.ms : null, phases: [...new Set(seq.map((s) => s.phase))], timing, video: path.split('/').pop() };
  }
  await browser.close();
  fs.writeFileSync(`${OUT}/recorrido-${TAG}.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 1).slice(0, 6000));
})();
