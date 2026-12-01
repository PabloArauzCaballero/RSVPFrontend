// L7 · round 2 of the review of #266: «Volver» asks before dropping corrections, changing the main language warns first, the
// correction fields start with the machine's text, the main chip reads «Español · principal», the translation state sits above the
// main language, and the public document around a pt-BR invitation declares pt-BR with a Portuguese frame.
// Same stack as capture.cjs: Expo web (contract mock + auto-translations routed as Celebration 1.15.0) and seo-web next dev against
// l3-proxy.mjs. Chromium (Playwright). Writes PNGs to OUT and prints PASS/FAIL lines.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const axeSource = fs.readFileSync('/home/user/RSVPFrontend/node_modules/axe-core/axe.min.js', 'utf8');
const APP = 'http://localhost:8310'; const SITE = 'http://localhost:3100';
const ID = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
const log = []; const check = (ok, what) => { log.push(`${ok ? 'PASS' : 'FAIL'} ${what}`); if (!ok) process.exitCode = 1; };
const autoBody = { celebrationId: ID, defaultLocale: 'es-BO', enabled: true, locales: [{ locale: 'en-US', status: 'READY', content: { title: 'Ana and Luis' }, blocks: {}, manualKeys: [], updatedAt: '2026-11-30T20:00:00Z' }] };
async function axe(page) {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => (await window.axe.run(document)).violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id));
}
const noHorizontalScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
(async () => {
  const browser = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 }, locale: 'es-BO', colorScheme: scheme, deviceScaleFactor: 2 });
    await context.route(`**/celebrations/${ID}/auto-translations`, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(autoBody) }));
    const patches = [];
    context.on('request', (request) => { if (request.method() === 'PATCH') patches.push(request.postDataJSON()); });
    const page = await context.newPage();
    await page.goto(`${APP}/editor/traducciones?c=${ID}`);
    await page.getByTestId('language-pt-BR').waitFor({ timeout: 180000 });
    await page.waitForTimeout(800);
    const tag = `375-${scheme}`;
    await page.screenshot({ path: `${OUT}/r2-idiomas-${tag}.png` });
    check((await page.getByTestId('language-es-BO').textContent()) === 'Español · principal', `${tag}: main chip reads «Español · principal»`);
    const opacity = await page.getByTestId('language-es-BO').evaluate((el) => getComputedStyle(el.firstElementChild ?? el).opacity);
    check(opacity === '1', `${tag}: main chip is not greyed out (opacity ${opacity})`);
    const status = await page.getByTestId('translation-status').boundingBox();
    check(status && status.y < 667, `${tag}: «Traducción automática» starts above the fold (y=${status && Math.round(status.y)})`);
    check(await noHorizontalScroll(page), `${tag}: no horizontal scroll`);
    const a = await axe(page); check(a.length === 0, `${tag}: axe critical/serious ${JSON.stringify(a)}`);

    // Main language: the warning comes before anything is sent.
    await page.getByRole('radio', { name: 'English' }).click();
    await page.getByTestId('save-languages').first().click();
    await page.getByTestId('main-language-confirm').waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/r2-idioma-principal-${tag}.png` });
    check(patches.length === 0, `${tag}: nothing is sent before confirming the main language`);
    const confirm = await page.getByTestId('main-language-confirm').boundingBox();
    check(confirm && confirm.height >= 44 && confirm.x + confirm.width <= 375, `${tag}: confirm button ${confirm && Math.round(confirm.height)} px tall, inside the screen`);
    await page.getByTestId('main-language-keep').click();
    await page.getByTestId('main-language-confirm').waitFor({ state: 'detached' });
    check(patches.length === 0, `${tag}: «Dejarlo como está» sends nothing`);
    await page.getByRole('radio', { name: 'Español' }).click();

    // Correct: the field holds the machine's text; «Volver» with a change asks first.
    await page.getByTestId('translation-correct-en-US').click();
    await page.getByText('Corregir English').waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/r2-corregir-${tag}.png` });
    const value = await page.getByLabel('Nombre').inputValue();
    check(value === 'Ana and Luis', `${tag}: «Nombre» starts with the machine's text («${value}»)`);
    await page.getByLabel('Nombre').fill('Ana & Luis');
    await page.getByTestId('translation-back').click();
    await page.getByTestId('translation-leave-confirm').waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/r2-volver-${tag}.png` });
    await page.getByTestId('translation-leave-stay').click();
    await page.getByTestId('translation-leave-confirm').waitFor({ state: 'detached' });
    check((await page.getByLabel('Nombre').inputValue()) === 'Ana & Luis', `${tag}: «Seguir corrigiendo» keeps what was typed`);
    await page.getByTestId('translation-back').click();
    await page.getByTestId('translation-leave-confirm').click();
    await page.getByTestId('language-pt-BR').waitFor();
    check(patches.length === 0, `${tag}: «Salir sin guardar» goes back without saving`);
    await context.close();
  }
  // Public invitation in pt-BR: the document and its frame.
  for (const scheme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 }, colorScheme: scheme, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.goto(`${SITE}/c/ana-y-luis?lang=pt-BR`, { waitUntil: 'networkidle', timeout: 180000 });
    const tag = `public-375-${scheme}-pt-BR`;
    await page.screenshot({ path: `${OUT}/r2-${tag}.png`, fullPage: true });
    const lang = await page.evaluate(() => document.documentElement.lang);
    check(lang === 'pt-BR', `${tag}: <html lang="${lang}">`);
    const footer = await page.locator('.site-footer').innerText();
    check(footer.includes('Fornecedores') && !footer.includes('Proveedores'), `${tag}: footer in Portuguese`);
    check((await page.locator('body').innerText()).includes('Nos conhecemos em La Paz'), `${tag}: content in Portuguese`);
    check(await noHorizontalScroll(page), `${tag}: no horizontal scroll`);
    const a = await axe(page); check(a.length === 0, `${tag}: axe critical/serious ${JSON.stringify(a)}`);
    await context.close();
  }
  await browser.close();
  console.log(log.join('\n'));
})();
