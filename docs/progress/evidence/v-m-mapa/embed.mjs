// /mapa/incrustado (the page the iPhone's WebView loads) in Chromium at 390 px.
//   node docs/progress/evidence/v-m-mapa/embed.mjs "<url of seo-web>/mapa/incrustado?..." out.png [light|dark]   (H=844 for the height)
import { createRequire } from 'node:module';
import { routeTestTiles } from './tile.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [,, url, out, scheme = 'light'] = process.argv;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: Number(process.env.H ?? 520) }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true });
await routeTestTiles(page);
await page.addInitScript(() => { window.ReactNativeWebView = { postMessage: (m) => (window.__sent ??= []).push(m) }; });
await page.goto(url);
await page.waitForSelector('.leaflet-tile-loaded');
await page.waitForTimeout(800);
await page.screenshot({ path: out });
const info = await page.evaluate(() => {
  const tip = document.querySelector('.map-embed-pin, .celebration-map-pin')?.getBoundingClientRect();
  const a = document.querySelector('.leaflet-control-attribution'); const c = document.querySelector('.celebration-map'); const pin = document.querySelector('.map-embed-pin');
  const r = (e) => e && JSON.stringify(e.getBoundingClientRect());
  return { tip: tip && [tip.left + tip.width / 2, tip.bottom], attribution: a && getComputedStyle(a).fontSize, attrRect: r(a), map: r(c), pin: r(pin), sent: window.__sent };
});
console.log(JSON.stringify(info));
await browser.close();
