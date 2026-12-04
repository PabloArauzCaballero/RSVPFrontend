// Test tile: a light street-grid with its z/x/y written on it, served as SVG (no image library needed). Clearly not OpenStreetMap:
// it only shows where the map paints. Real OSM tiles are blocked in the cloud session and are not needed to measure the layout.
export function tile(z, x, y) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#f2efe9"/>
  <path d="M0 64H256M0 192H256M64 0V256M192 0V256" stroke="#ffffff" stroke-width="10"/><path d="M0 128H256M128 0V256" stroke="#fcd6a4" stroke-width="14"/>
  <rect x="140" y="140" width="40" height="40" fill="#c8e6c0"/><rect x="0.5" y="0.5" width="255" height="255" fill="none" stroke="#d9d3c7"/>
  <text x="8" y="22" font-family="sans-serif" font-size="13" fill="#8a8170">tile de prueba ${Number(z)}/${Number(x)}/${Number(y)}</text></svg>`;
}

/** Answers every request of the test tile server (`https://tiles.test/{z}/{x}/{y}.png`) with the SVG tile. */
export async function routeTestTiles(page) {
  await page.route('**/providers/geo/map-config', (r) => r.fulfill({ json: { tileUrl: 'https://tiles.test/{z}/{x}/{y}.png', attribution: '© OpenStreetMap contributors', maxZoom: 19, searchEnabled: true } }));
  await page.route('https://tiles.test/**', (r) => { const [z, x, y] = new URL(r.request().url()).pathname.replace('.png', '').split('/').slice(1); return r.fulfill({ contentType: 'image/svg+xml', body: tile(z, x, y) }); });
}
