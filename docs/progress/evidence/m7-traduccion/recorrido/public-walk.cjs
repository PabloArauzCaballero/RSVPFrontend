// M7 · public invitation in real Chromium against the real backend through Kong.
const { chromium } = require('playwright');
const fs = require('fs');
const axeSource = fs.readFileSync('/home/user/RSVPFrontend/node_modules/axe-core/axe.min.js', 'utf8');
const { slug } = JSON.parse(fs.readFileSync('flow.json', 'utf8'));
const base = process.env.SEO_URL || 'http://localhost:3100';
const EN = ['Welcome to our wedding', 'A sunny day in Sorata, with the whole family.', 'See the schedule'];
const ES = ['Bienvenidos a nuestra boda', 'Un día de sol en Sorata, con toda la familia.', 'Ver el programa'];
(async () => {
  const browser = await chromium.launch();
  const results = []; let failed = 0;
  for (const width of [360, 768, 1280]) for (const scheme of ['light', 'dark']) for (const lang of ['es-BO', 'en-US']) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, locale: lang, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const url = `${base}/c/${slug}${lang === 'en-US' ? '?lang=en-US' : ''}`;
    const response = await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500); // entrance animations finish; axe measures the settled page (mid-fade text reads as low contrast)
    const body = await page.locator('body').innerText();
    const want = lang === 'en-US' ? EN : ES; const not = lang === 'en-US' ? ES : EN;
    const missing = want.filter((text) => !body.includes(text)); const leaked = not.filter((text) => body.includes(text));
    const heading = page.getByRole('heading', { name: want[0] });
    const headingVisible = await heading.first().isVisible().catch(() => false);
    await page.addScriptTag({ content: axeSource });
    const axe = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })));
    const serious = axe.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    await heading.first().scrollIntoViewIfNeeded().catch(() => undefined);
    await page.screenshot({ path: `shots/public-${width}-${scheme}-${lang}.png` });
    const ok = response.status() === 200 && !missing.length && !leaked.length && headingVisible && !serious.length;
    if (!ok) failed += 1;
    results.push(`${ok ? 'PASS' : 'FAIL'} ${width}px ${scheme} ${lang}: status ${response.status()}, missing ${JSON.stringify(missing)}, other-language ${JSON.stringify(leaked)}, heading visible ${headingVisible}, axe critical/serious ${JSON.stringify(serious)} (all: ${JSON.stringify(axe)})`);
    await context.close();
  }
  await browser.close();
  console.log(results.join('\n'));
  console.log(failed ? `FAILED ${failed}` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
