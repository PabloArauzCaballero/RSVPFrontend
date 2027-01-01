// Usage: node capture.cjs <outDir> <phase: antes|despues>
const { chromium } = require('playwright');
const path = require('path');
const [outDir, phase] = process.argv.slice(2);
const targets = [
  { surface: 'web', base: 'http://localhost:3311', locales: ['es-BO', 'en-US', 'pt-BR'] },
  { surface: 'app', base: 'http://localhost:8311', locales: ['es-BO', 'en-US'] },
];
const ANCHOR = { 'es-BO': 'El anfitrión puede usar el teléfono de un invitado', 'en-US': "The host can use a guest's phone number", 'pt-BR': 'El anfitrión puede usar el teléfono de un invitado' };
const GUEST = { 'es-BO': 'Escribir por WhatsApp', 'en-US': 'Write on WhatsApp', 'pt-BR': 'Escribir por WhatsApp' };
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const target of targets) for (const locale of target.locales) for (const scheme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, locale, extraHTTPHeaders: { 'Accept-Language': locale } });
    const page = await context.newPage();
    await page.goto(`${target.base}/privacidad`, { waitUntil: 'networkidle', timeout: 240000 });
    const item = page.getByText(ANCHOR[locale], { exact: false }).first();
    await item.waitFor({ timeout: 120000 });
    await item.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -120));
    await page.waitForTimeout(400);
    const file = path.join(outDir, `${phase}-privacidad-${target.surface}-${locale}-${scheme}.png`);
    await page.screenshot({ path: file });
    const guestLines = await page.getByText(GUEST[locale], { exact: false }).count();
    const scrollWidth = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
    const htmlLang = await page.evaluate(() => document.documentElement.lang);
    report.push({ surface: target.surface, locale, scheme, htmlLang, guestToHostLine: guestLines, scrollWidth, file: path.basename(file) });
    await context.close();
  }
  await browser.close();
  console.log(JSON.stringify(report, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
