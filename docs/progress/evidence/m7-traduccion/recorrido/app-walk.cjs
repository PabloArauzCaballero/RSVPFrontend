// M7 · the app (Expo web export) against the real backend through Kong: translate design texts, save, see them in the
// public page (?lang=en-US) and in the app's preview. Only Identity's refresh is answered by the test with an RS256 token
// signed by the key set Celebration, Template/Media and Kong trust (Identity could not be built in this sandbox).
const { chromium } = require('playwright');
const fs = require('fs');
const axeSource = fs.readFileSync('/home/user/RSVPFrontend/node_modules/axe-core/axe.min.js', 'utf8');
const { host } = JSON.parse(fs.readFileSync('tokens.json', 'utf8'));
const { slug, celebrationId } = JSON.parse(fs.readFileSync('flow-ui.json', 'utf8'));
const APP = 'http://localhost:8100'; const SITE = 'http://localhost:3100';
const log = []; const check = (ok, what) => { log.push(`${ok ? 'PASS' : 'FAIL'} ${what}`); if (!ok) process.exitCode = 1; };
async function session(browser, { width, locale, scheme = 'light' }) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, locale, colorScheme: scheme, deviceScaleFactor: 1 });
  await context.route('**/api/identity/auth/refresh', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ accessToken: host, expiresIn: 3600 }) }));
  const page = await context.newPage();
  page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400 && !r.url().includes('/identity/')) log.push(`  note: ${r.request().method()} ${new URL(r.url()).pathname.replace(/[0-9a-f-]{36}/g, '{id}')} -> ${r.status()}`); });
  return { context, page };
}
(async () => {
  const browser = await chromium.launch();
  // 1. The host translates the design texts in the language screen (es-BO app, 360 px).
  {
    const { context, page } = await session(browser, { width: 360, locale: 'es-BO' });
    await page.goto(`${APP}/editor/traducciones?c=${celebrationId}`);
    await page.getByText('Textos del diseño').waitFor({ timeout: 30000 });
    check(await page.getByText('Original: Bienvenidos a nuestra boda').isVisible(), 'the design heading is listed next to its original');
    await page.getByLabel('Título 1').fill('Welcome to our wedding');
    await page.getByLabel('Texto 1').fill('A sunny day in Sorata, with the whole family.');
    await page.getByLabel('Botón 1').fill('x'.repeat(61));
    check(await page.getByText('Quita 1 carácter: el máximo es 60.').isVisible(), 'a label over 60 characters is refused inline');
    await page.getByLabel('Botón 1').fill('See the schedule');
    await page.getByTestId('translation-design-texts').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'shots/app-translations-360-es-BO.png', fullPage: false });
    await page.addScriptTag({ content: axeSource });
    const axe = await page.evaluate(async () => (await window.axe.run(document.querySelector('[data-testid="translation-design-texts"]') ?? document)).violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id));
    check(axe.length === 0, `axe on the design texts: no critical/serious (${JSON.stringify(axe)})`);
    const saved = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/celebrations/${celebrationId}`));
    await page.getByTestId('save-translation').click();
    const response = await saved;
    const body = await response.json();
    check(response.status() === 200, `PATCH through Kong answered ${response.status()}`);
    check(JSON.stringify(body.translations['en-US'].blocks) === JSON.stringify({ 'b-hero': { text: 'Welcome to our wedding' }, 'b-par': { text: 'A sunny day in Sorata, with the whole family.' }, 'b-btn': { label: 'See the schedule' } }), `stored blocks ${JSON.stringify(body.translations['en-US'].blocks)}`);
    check(body.translations['en-US'].title === 'Ana & Luis' && body.translations['en-US'].story === 'We met in La Paz.', 'the other translated texts are kept');
    await context.close();
  }
  // 2. The public page shows them with ?lang=en-US (the celebration was already published: the projection follows the edit).
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await context.newPage();
    let text = '';
    for (let i = 0; i < 20 && !text.includes('Welcome to our wedding'); i += 1) { await page.goto(`${SITE}/c/${slug}?lang=en-US`, { waitUntil: 'networkidle' }); text = await page.locator('body').innerText(); if (!text.includes('Welcome to our wedding')) await page.waitForTimeout(1000); }
    check(text.includes('Welcome to our wedding') && text.includes('See the schedule') && !text.includes('Bienvenidos a nuestra boda'), 'public page ?lang=en-US shows the saved design translation');
    await page.goto(`${SITE}/c/${slug}`, { waitUntil: 'networkidle' });
    const es = await page.locator('body').innerText();
    check(es.includes('Bienvenidos a nuestra boda') && !es.includes('Welcome to our wedding'), 'public page in the default language keeps the design text');
    await context.close();
  }
  // 3. The app's preview, in English and in Spanish.
  for (const [locale, want, not] of [['en-US', 'Welcome to our wedding', 'Bienvenidos a nuestra boda'], ['es-BO', 'Bienvenidos a nuestra boda', 'Welcome to our wedding']]) {
    const { context, page } = await session(browser, { width: 1280, locale });
    await page.goto(`${APP}/preview?c=${celebrationId}`);
    const frame = page.frameLocator('iframe').first();
    let ok = false;
    try { await frame.getByText(want).first().waitFor({ timeout: 30000 }); ok = true; } catch { ok = false; }
    const inner = ok ? await frame.locator('body').innerText() : '';
    check(ok && !inner.includes(not), `app preview (${locale}) shows «${want}» and not «${not}»`);
    if (ok) await frame.getByText(want).first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `shots/app-preview-1280-${locale}.png` });
    await context.close();
  }
  await browser.close();
  console.log(log.join('\n'));
})();
