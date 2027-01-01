// The «Marca el lugar en el mapa» dialog in the exported web of apps/universal, against the repo's contract mock, with axe.
//   node docs/progress/evidence/v-m-mapa/dialog.mjs <app url> <out dir> [light|dark]
//   Env: W (width, 390), H (height, 844), LOC (es-BO | en-US), BACKEND=3.17 (the search answers like provider-catalog 3.17: 422 to country/city),
//        CHROMIUM_PATH (a Chrome binary), SHOTS=0 (no screenshots).
import { createRequire } from 'node:module';
import { routeTestTiles } from './tile.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { default: AxeBuilder } = await import(require.resolve('@axe-core/playwright'));
const [,, base, outDir, scheme = 'light'] = process.argv;
const width = Number(process.env.W ?? 390); const height = Number(process.env.H ?? 844); const locale = process.env.LOC ?? 'es-BO';
const old = process.env.BACKEND === '3.17';
const ID = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
const SCZ = [
  { id: 'way/101', name: 'Avenida Mutualista', label: 'Avenida Mutualista, Equipetrol Norte, Santa Cruz de la Sierra, Bolivia', lat: -17.7601, lng: -63.1590, osmType: 'way', osmId: 101 },
  { id: 'way/102', name: 'Avenida Mutualista', label: 'Avenida Mutualista, Barrio Hamacas, Santa Cruz de la Sierra, Bolivia', lat: -17.7550, lng: -63.1702, osmType: 'way', osmId: 102 },
  { id: 'node/103', name: 'Mutualista', label: 'Mutualista, 3er anillo, Santa Cruz de la Sierra, Bolivia', lat: -17.7712, lng: -63.1655, osmType: 'node', osmId: 103 },
];
const BOLIVIA = [{ id: 'way/101', name: 'Avenida Mutualista', label: 'Avenida Mutualista, Equipetrol Norte, Santa Cruz de la Sierra, Bolivia', lat: -17.7601, lng: -63.1590, osmType: 'way', osmId: 101 }];
// Unsigned host token, like apps/universal/playwright.config.ts: the app only reads claims from it and the mock accepts any well-formed bearer.
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const TOKEN = `${b64({ alg: 'none' })}.${b64({ sub: 'u-host', roles: ['HOST'], organizationIds: ['o-1'], exp: 4102444800 })}.x`;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: true, locale });
const page = await context.newPage();
await page.addInitScript((lang) => { try { localStorage.setItem('rsvp.locale', lang); } catch { /* the app falls back to the browser language */ } }, locale);
const searches = [];
// The web keeps the refresh token in an httpOnly cookie and restores the session with a silent refresh: answered here with that token.
await page.route('**/identity/auth/refresh', (r) => r.fulfill({ json: { accessToken: TOKEN, expiresIn: 3600, tokenType: 'Bearer' } }));
await routeTestTiles(page);
// Stand-in for provider-catalog: 3.18.0 gives Santa Cruz rows when asked with the celebration's country and city; 3.17 refuses both
// parameters exactly like its geo-routes.ts (422 INVALID_QUERY, details.parameters) and searches Bolivia without them.
await page.route('**/providers/geo/search?**', (r) => {
  const p = new URL(r.request().url()).searchParams; searches.push(Object.fromEntries(p));
  const unknown = [...p.keys()].filter((key) => !['q', 'lang', ...(old ? [] : ['country', 'city'])].includes(key));
  if (unknown.length) return r.fulfill({ status: 422, contentType: 'application/problem+json', json: { type: 'https://rsvp.example/problems/INVALID_QUERY', title: `Unknown query parameters: ${unknown.join(', ')}.`, status: 422, code: 'INVALID_QUERY', details: { parameters: unknown } } });
  return r.fulfill({ json: { items: p.get('city') === 'santa-cruz' ? SCZ : BOLIVIA, attribution: '© OpenStreetMap contributors' } });
});
// The mock's celebration has no city: this one is in Santa Cruz.
await page.route(`**/celebrations/${ID}`, async (r) => { if (r.request().method() !== 'GET') return r.continue(); const res = await r.fetch(); const body = await res.json(); body.content = { ...body.content, city: 'Santa Cruz de la Sierra' }; return r.fulfill({ response: res, json: body }); });
const shot = (name) => (process.env.SHOTS === '0' ? undefined : page.screenshot({ path: `${outDir}/${name}-${width}x${height}-${locale}-${scheme}${old ? '-be317' : ''}.png` }));
const axe = async (step) => {
  const result = await new AxeBuilder({ page }).include('[data-testid=map-picker]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  return { step, violations: result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, target: v.nodes[0]?.target?.join(' ') })) };
};
await page.goto(`${base}/editor/general?c=${ID}`, { waitUntil: 'networkidle' });
await page.getByText(locale === 'en-US' ? 'Mark on the map' : 'Marcar en el mapa', { exact: true }).first().click();
await page.getByTestId('map-picker').waitFor();
await page.waitForSelector('.leaflet-tile-loaded');
await page.waitForTimeout(600);
await shot('dialogo-abierto');
const axeRuns = [await axe('abierto')];
await page.getByTestId('map-search').fill('Av. Mutualista');
await page.getByTestId('map-search-go').click();
await page.getByTestId('map-search-result-0').waitFor();
await page.waitForTimeout(900);
await shot('dialogo-resultados');
axeRuns.push(await axe('resultados'));
const many = await page.getByTestId('map-search-result-1').count();
if (many) { await page.getByTestId('map-search-result-1').click(); await page.waitForTimeout(900); await shot('dialogo-elegido-2'); axeRuns.push(await axe('elegido')); }
const geometry = await page.evaluate(() => {
  const r = (el) => el && el.getBoundingClientRect();
  const canvas = r(document.querySelector('[data-testid=map-canvas]'));
  const pin = r(document.querySelector('[data-testid=map-pin]'));
  const dialogBox = r(document.querySelector('[data-testid=map-picker]'));
  const zoom = [...document.querySelectorAll('.leaflet-control-zoom a')].map((a) => ({ label: a.getAttribute('aria-label'), size: [a.getBoundingClientRect().width, a.getBoundingClientRect().height] }));
  return {
    viewport: [innerWidth, innerHeight], dialog: dialogBox && [dialogBox.top, dialogBox.bottom],
    canvas: canvas && [canvas.left, canvas.top, canvas.width, canvas.height],
    pinTip: pin && [pin.left + pin.width / 2, pin.bottom], canvasCentre: canvas && [canvas.left + canvas.width / 2, canvas.top + canvas.height / 2],
    credits: document.querySelectorAll('.leaflet-control-attribution').length,
    zoom,
    current: [...document.querySelectorAll('[data-testid^=map-search-result-][aria-current=true]')].map((e) => e.getAttribute('data-testid')),
    hint: document.querySelector('[data-testid=map-picker]')?.innerText.split('\n').find((line) => /Santa Cruz|OpenStreetMap/.test(line)),
  };
});
console.log(JSON.stringify({ width, height, locale, scheme, backend: old ? '3.17' : '3.18', searches, geometry, axe: axeRuns }, null, 1));
await browser.close();
