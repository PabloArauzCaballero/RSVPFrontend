// L7 capture walk: the app's «Idiomas» (Expo web, contract mock + auto-translations routed as Celebration 1.15.0 answers) and the
// public invitation (seo-web next dev against l3-proxy.mjs). Chromium (Playwright). Writes PNGs to OUT and prints PASS/FAIL lines.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const axeSource = fs.readFileSync('/home/user/RSVPFrontend/node_modules/axe-core/axe.min.js', 'utf8');
const APP = 'http://localhost:8310'; const SITE = 'http://localhost:3100';
const ID = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
const log = []; const check = (ok, what) => { log.push(`${ok ? 'PASS' : 'FAIL'} ${what}`); if (!ok) process.exitCode = 1; };
const autoBody = (status) => ({ celebrationId: ID, defaultLocale: 'es-BO', enabled: true, locales: [{ locale: 'en-US', status, content: { title: 'Ana and Luis' }, blocks: {}, manualKeys: [], updatedAt: '2026-11-30T20:00:00Z' }] });
async function axe(page, selector) {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async (sel) => (await window.axe.run(document.querySelector(sel) ?? document)).violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id), selector);
}
const noHorizontalScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
(async () => {
  const browser = await chromium.launch();
  for (const [width, height, scheme, status] of [[375, 667, 'light', 'TRANSLATING'], [375, 667, 'dark', 'READY'], [390, 844, 'light', 'READY'], [1280, 900, 'light', 'READY']]) {
    const context = await browser.newContext({ viewport: { width, height }, locale: 'es-BO', colorScheme: scheme, deviceScaleFactor: 2 });
    await context.route(`**/celebrations/${ID}/auto-translations`, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(autoBody(status)) }));
    const page = await context.newPage();
    await page.goto(`${APP}/editor/traducciones?c=${ID}`);
    await page.getByTestId('language-pt-BR').waitFor({ timeout: 120000 });
    await page.waitForTimeout(800);
    const name = `app-idiomas-${width}-${scheme}`;
    await page.screenshot({ path: `${OUT}/${name}.png` });
    check(await noHorizontalScroll(page), `${name}: no horizontal scroll`);
    const state = await page.getByTestId('translation-state-en-US').textContent();
    check(state === (status === 'READY' ? 'Traducido' : 'Traduciendo…'), `${name}: English reads «${state}»`);
    const chip = await page.getByTestId('language-pt-BR').boundingBox();
    check(chip && chip.height >= 44, `${name}: Português chip is ${chip && Math.round(chip.height)} px tall (≥ 44)`);
    const a = await axe(page, 'main'); check(a.length === 0, `${name}: axe critical/serious ${JSON.stringify(a)}`);
    if (width === 375 && scheme === 'light') {
      await page.getByTestId('language-pt-BR').click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/app-idiomas-375-light-pt-marcado.png` });
      const saved = page.waitForRequest((r) => r.method() === 'PATCH' && r.url().includes(`/celebrations/${ID}`));
      await page.getByTestId('save-languages').first().click();
      const body = (await saved).postDataJSON();
      check(JSON.stringify(body) === JSON.stringify({ supportedLocales: ['es-BO', 'en-US', 'pt-BR'], defaultLocale: 'es-BO' }), `PATCH body ${JSON.stringify(body)}`);
    }
    if (width === 375 && scheme === 'dark') {
      await page.getByTestId('translation-correct-en-US').click();
      await page.getByText('Corregir English').waitFor();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/app-corregir-375-dark.png` });
      const placeholder = await page.getByLabel('Nombre').getAttribute('placeholder');
      check(placeholder === 'Ana and Luis', `correction suggests the machine text as placeholder («${placeholder}»)`);
      await page.getByLabel('Nombre').fill('x'.repeat(5001));
      await page.waitForTimeout(300);
      const error = page.getByText(/Quita 1 carácter/);
      await error.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/app-corregir-375-dark-error.png` });
      // The fixed save bar must not cover the field's own error any more (review of #266, 375×667).
      const box = await error.boundingBox();
      const bar = await page.getByTestId('save-translation').first().boundingBox();
      check(box && bar && box.y + box.height <= bar.y, `the inline error (${box && Math.round(box.y + box.height)}) ends above the save button (${bar && Math.round(bar.y)})`);
      check(await noHorizontalScroll(page), 'correction view: no horizontal scroll');
    }
    await context.close();
  }
  // Public invitation.
  for (const [width, scheme, lang] of [[375, 'light', 'pt-BR'], [375, 'dark', 'pt-BR'], [768, 'light', 'en-US'], [1280, 'light', 'pt-BR'], [375, 'light', 'es-BO']]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.goto(`${SITE}/c/ana-y-luis?lang=${lang}`, { waitUntil: 'networkidle', timeout: 180000 });
    const name = `public-${width}-${scheme}-${lang}`;
    await page.screenshot({ path: `${OUT}/${name}.png` });
    const text = await page.locator('body').innerText();
    const want = { 'pt-BR': 'Nos conhecemos em La Paz', 'en-US': 'We met in La Paz', 'es-BO': 'Nos conocimos en La Paz' }[lang];
    check(text.includes(want), `${name}: shows «${want}»`);
    const current = await page.locator('.celebration-languages a[aria-current="true"]').textContent();
    check(current === { 'pt-BR': 'Português', 'en-US': 'English', 'es-BO': 'Español' }[lang], `${name}: switcher marks ${current}`);
    check(await noHorizontalScroll(page), `${name}: no horizontal scroll`);
    const links = await page.locator('.celebration-languages a').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    check(links.every((h) => h >= 44), `${name}: language links ${JSON.stringify(links)} px (≥ 44)`);
    const a = await axe(page, 'body'); check(a.length === 0, `${name}: axe critical/serious ${JSON.stringify(a)}`);
    await context.close();
  }
  await browser.close();
  console.log(log.join('\n'));
})();
