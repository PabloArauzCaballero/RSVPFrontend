// Capturas del diálogo «Marca el lugar en el mapa» en la web exportada de apps/universal (390×844), contra el mock de contratos del repo.
import { createRequire } from 'node:module';
import { tile } from './tile.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [,, base, outDir, scheme = 'light'] = process.argv;
const ID = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
const SCZ = [
  { id: 'way/101', name: 'Avenida Mutualista', label: 'Avenida Mutualista, Equipetrol Norte, Santa Cruz de la Sierra, Bolivia', lat: -17.7601, lng: -63.1590, osmType: 'way', osmId: 101 },
  { id: 'way/102', name: 'Avenida Mutualista', label: 'Avenida Mutualista, Barrio Hamacas, Santa Cruz de la Sierra, Bolivia', lat: -17.7550, lng: -63.1702, osmType: 'way', osmId: 102 },
  { id: 'node/103', name: 'Mutualista', label: 'Mutualista, 3er anillo, Santa Cruz de la Sierra, Bolivia', lat: -17.7712, lng: -63.1655, osmType: 'node', osmId: 103 },
];
const BR = [{ id: 'way/202', name: 'Rua Mutualista', label: 'Rua Mutualista, São Paulo, Brasil', lat: -23.5, lng: -46.6, osmType: 'way', osmId: 202 }];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: true, locale: process.env.LOC ?? 'es-BO' });
const searches = [];
const TOKEN = (await import('node:fs')).readFileSync('/tmp/claude-0/token.txt', 'utf8').trim();
// The web keeps the refresh token in an httpOnly cookie and restores the session with a silent refresh: answered here with the visual gate's unsigned host token.
await page.route('**/identity/auth/refresh', (r) => r.fulfill({ json: { accessToken: TOKEN, expiresIn: 3600, tokenType: 'Bearer' } }));
await page.route('**/providers/geo/map-config', (r) => r.fulfill({ json: { tileUrl: 'https://tiles.test/{z}/{x}/{y}.png', attribution: '© OpenStreetMap contributors', maxZoom: 19, searchEnabled: true } }));
await page.route('https://tiles.test/**', async (r) => { const [z, x, y] = new URL(r.request().url()).pathname.replace('.png', '').split('/').slice(1); r.fulfill({ contentType: 'image/png', body: await tile(z, x, y) }); });
// Stand-in for provider-catalog 3.18.0: Bolivian rows only when the search carries the celebration's country and city (as the backend's city step).
await page.route('**/providers/geo/search?**', (r) => { const p = new URL(r.request().url()).searchParams; searches.push(Object.fromEntries(p)); r.fulfill({ json: { items: p.get('country') === 'BO' && p.get('city') === 'santa-cruz' ? SCZ : BR, attribution: '© OpenStreetMap contributors' } }); });
// The mock's celebration has no city: this one is in Santa Cruz (the host's profile says La Paz, the celebration wins).
await page.route(`**/celebrations/${ID}`, async (r) => { if (r.request().method() !== 'GET') return r.continue(); const res = await r.fetch(); const body = await res.json(); body.content = { ...body.content, city: 'Santa Cruz de la Sierra' }; r.fulfill({ response: res, json: body }); });
await page.goto(`${base}/editor/general?c=${ID}`, { waitUntil: 'networkidle' });
await page.getByText('Marcar en el mapa', { exact: true }).first().click();
const dialog = page.getByTestId('map-picker');
await dialog.waitFor();
await page.waitForSelector('.leaflet-tile-loaded');
await page.waitForTimeout(600);
await page.screenshot({ path: `${outDir}/dialogo-abierto-${scheme}.png` });
const input = page.getByTestId('map-search');
await input.fill('Av. Mutualista');
await page.getByTestId('map-search-go').click();
await page.getByTestId('map-search-result-0').waitFor();
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/dialogo-resultados-${scheme}.png` });
await page.getByTestId('map-search-result-1').click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/dialogo-elegido-2-${scheme}.png` });
const geometry = await page.evaluate(() => {
  const r = (el) => el && el.getBoundingClientRect();
  const canvas = r(document.querySelector('[data-testid=map-canvas]'));
  const tiles = [...document.querySelectorAll('.leaflet-tile-loaded')].map(r);
  const pin = r(document.querySelector('[data-testid=map-pin]'));
  const dialogBox = r(document.querySelector('[data-testid=map-picker]'));
  const credit = document.querySelector('.leaflet-control-attribution');
  return {
    viewport: [innerWidth, innerHeight], dialog: dialogBox && [dialogBox.top, dialogBox.bottom],
    canvas: canvas && [canvas.left, canvas.top, canvas.width, canvas.height],
    tilesCoverCanvas: canvas && tiles.length > 0 && Math.min(...tiles.map((t) => t.top)) <= canvas.top && Math.max(...tiles.map((t) => t.bottom)) >= canvas.bottom && Math.min(...tiles.map((t) => t.left)) <= canvas.left && Math.max(...tiles.map((t) => t.right)) >= canvas.right,
    pinTip: pin && [pin.left + pin.width / 2, pin.bottom], canvasCentre: canvas && [canvas.left + canvas.width / 2, canvas.top + canvas.height / 2],
    credits: document.querySelectorAll('.leaflet-control-attribution').length + [...document.querySelectorAll('a')].filter((a) => a.textContent.trim() === '© OpenStreetMap').length,
    creditFont: credit && getComputedStyle(credit).fontSize,
    chosen: [...document.querySelectorAll('[aria-selected=true]')].map((e) => e.getAttribute('aria-label')),
  };
});
console.log(JSON.stringify({ searches, geometry }, null, 1));
await browser.close();
