// V11 · «Marcar en el mapa» against the real backend (TEST), through proxy-test.mjs. Prints one JSON line per run: the searches the app
// sent (url, status, first labels), what it shows, axe on the dialog and the screenshot's sha256. Evidence only.
//   UNI=<repo>/apps/universal [CITY="Santa Cruz de la Sierra"] [W=390 H=844 LOC=es-BO SCHEME=light] [CHROME_PATH=<chrome>] [BASE=http://localhost:8092]
//   node walk.mjs <email> <password> <celebrationId> <out dir>
// CITY: the test celebration has no city; to leave TEST data untouched, only the browser's copy of GET /celebrations/{id} gets content.city.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const require = createRequire(`${process.env.UNI}/package.json`);
const { chromium } = require('playwright');
const { default: AxeBuilder } = await import(require.resolve('@axe-core/playwright'));
const [,, email, password, celebration, out] = process.argv;
const base = process.env.BASE ?? 'http://localhost:8092';
const W = Number(process.env.W ?? 390);
const H = Number(process.env.H ?? 844);
const scheme = process.env.SCHEME ?? 'light';
const loc = process.env.LOC ?? 'es-BO';
const city = process.env.CITY ?? '';
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, colorScheme: scheme, locale: loc });
const page = await context.newPage();
await page.addInitScript((l) => { try { localStorage.setItem('rsvp.locale', l); } catch { /* the app falls back to the browser language */ } }, loc);
const searches = [];
page.on('response', async (r) => {
  if (!r.url().includes('/providers/geo/search')) return;
  const body = await r.json().catch(() => null);
  searches.push({ url: r.url().replace(base, ''), status: r.status(), first: (body?.items ?? []).slice(0, 3).map((i) => i.label) });
});
if (city) {
  await page.route(`**/celebrations/${celebration}`, async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const res = await r.fetch();
    const body = await res.json();
    body.content = { ...body.content, city };
    return r.fulfill({ response: res, json: body });
  });
}
// Same sign-in as the web app: cookie transport, so the refresh cookie lands on this origin.
await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
const login = await page.evaluate(async ([e, p]) => (await fetch('/api/identity/auth/login', {
  method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-session-transport': 'cookie' }, body: JSON.stringify({ email: e, password: p }),
})).status, [email, password]);
await page.goto(`${base}/editor/general?c=${celebration}`, { waitUntil: 'networkidle' });
await page.getByText(loc === 'en-US' ? 'Mark on the map' : 'Marcar en el mapa', { exact: true }).first().click();
await page.getByTestId('map-picker').waitFor({ timeout: 20000 });
await page.waitForTimeout(1500);
await page.getByTestId('map-search').fill('Av. Mutualista');
await page.getByTestId('map-search-go').click();
await page.getByTestId('map-search-result-0').waitFor({ timeout: 20000 });
await page.waitForTimeout(2500);
const shot = `${out}/test-real-resultados-${W}x${H}-${loc}-${scheme}${city ? '-ciudad' : ''}.png`;
await page.screenshot({ path: shot });
const axe = await new AxeBuilder({ page }).include('[data-testid=map-picker]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
const shown = await page.locator('[data-testid^=map-search-result-]').allInnerTexts();
const sha256 = createHash('sha256').update(await readFile(shot)).digest('hex').slice(0, 16);
console.log(JSON.stringify({
  at: new Date().toISOString(), W, H, loc, scheme, city: city || null, login, searches,
  shown: shown.slice(0, 3).map((s) => s.replace(/\n/g, ' · ')), axe: axe.violations.map((v) => `${v.id}:${v.impact}`), shot: shot.split('/').pop(), sha256,
}));
await browser.close();
