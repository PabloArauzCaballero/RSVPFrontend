// M5 · captures of the first launch without a session in the real Expo web app (contract mock, no backend data needed).
// node captura.cjs <outDir> <tag> [baseUrl]. Viewports 390x844 and 1280x800, light and dark, es-BO.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const TAG = process.argv[3] || 'antes';
const BASE = process.argv[4] || 'http://localhost:8411';
const ROUTES = (process.env.ROUTES || '/,/login,/bienvenida').split(',');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' });
  const report = [];
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1280, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'es-BO', colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const route of ROUTES) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500);
      const name = route === '/' ? 'raiz' : route.slice(1).replace(/\//g, '-');
      const file = `${OUT}/${TAG}-${name}-${w}-${scheme}.png`;
      await page.screenshot({ path: file });
      report.push({ route, w, scheme, file: file.split('/').pop(), url: page.url().replace(BASE, ''), errors: [...errors] });
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(`${OUT}/${TAG}-reporte.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.map((r) => `${r.route} ${r.w} ${r.scheme} -> ${r.url} errors=${r.errors.length}`), null, 1));
})();
