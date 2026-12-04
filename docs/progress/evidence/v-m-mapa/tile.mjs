// Test tile: a light street-grid with its z/x/y written on it. Clearly not OpenStreetMap: only to see where the map paints.
import { createRequire } from 'node:module';
const require = createRequire('/home/user/RSVPFrontend/apps/seo-web/package.json');
const sharp = require('sharp');
export async function tile(z, x, y) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#f2efe9"/>
  <path d="M0 64H256M0 192H256M64 0V256M192 0V256" stroke="#ffffff" stroke-width="10"/><path d="M0 128H256M128 0V256" stroke="#fcd6a4" stroke-width="14"/>
  <rect x="140" y="140" width="40" height="40" fill="#c8e6c0"/><rect x="0.5" y="0.5" width="255" height="255" fill="none" stroke="#d9d3c7"/>
  <text x="8" y="22" font-family="sans-serif" font-size="13" fill="#8a8170">tile de prueba ${z}/${x}/${y}</text></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
