// El nombre de la pestaña «Proveedores para mi evento» (es-BO) / «Vendors for my event» (en-US): la entrada al final de la invitación, la pestaña del navegador
// (<title>) y el encabezado de la página. Chrome real, seo-web de producción (`next start`) y el servicio provider-catalog REAL (PostgreSQL 16) para el mercado;
// la invitación pública la sirve la API de pruebas del repositorio (scripts/fixture-api.mjs) porque celebration-site no corre aquí.
//   MERCADO_WEB=http://127.0.0.1:3101 MERCADO_CELEBRATION=fixture-ana-y-luis MERCADO_OUT=<carpeta> CHROMIUM_PATH=<chrome> node apps/seo-web/e2e/mercado-nombre-pestana.mjs
// Imprime una línea JSON por comprobación y termina con código distinto de 0 si alguna falla. Datos sintéticos; no escribe secretos.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const WEB = process.env.MERCADO_WEB ?? 'http://127.0.0.1:3100';
const SLUG = process.env.MERCADO_CELEBRATION ?? 'fixture-ana-y-luis';
const OUT = process.env.MERCADO_OUT ?? 'mercado-evidencia';
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => { results.push(Boolean(ok)); process.stdout.write(`${JSON.stringify({ name, ok: Boolean(ok), detail })}\n`); };
const NAMES = { 'es-BO': 'Proveedores para mi evento', 'en-US': 'Vendors for my event' };

const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
try {
  for (const [label, viewport] of [['360', { width: 360, height: 800 }], ['1280', { width: 1280, height: 900 }]]) {
    for (const lang of ['es-BO', 'en-US']) {
      const expected = NAMES[lang];
      const context = await browser.newContext({ viewport, locale: lang, deviceScaleFactor: 1 });
      const page = await context.newPage();
      const tag = `${label}px ${lang}`;
      if (lang === 'es-BO') {
        // La entrada vive en la invitación, que se sirve en el idioma de la celebración (la de pruebas está en es-BO): desde ella se llega a la pestaña.
        await page.goto(`${WEB}/c/${SLUG}`, { waitUntil: 'networkidle' });
        const entry = page.locator('a[data-testid="nav-providers"]');
        check(`${tag}: la pestaña de la barra de la invitación se llama «${expected}»`, (await entry.textContent()) === expected, await entry.textContent());
        await entry.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${OUT}/${label}-${lang}-entrada.png` });
        await entry.click();
        await page.waitForURL(/\/proveedores/);
      } else {
        await page.goto(`${WEB}/c/${SLUG}/proveedores?lang=${lang}`, { waitUntil: 'networkidle' });
      }
      check(`${tag}: la pestaña del navegador (<title>) empieza por «${expected}»`, (await page.title()).startsWith(`${expected} · `), await page.title());
      check(`${tag}: el encabezado de la página es «${expected}»`, (await page.locator('h1').textContent()) === expected, await page.locator('h1').textContent());
      check(`${tag}: la dirección no lleva token ni invitado`, !/token|guest/i.test(page.url()), page.url());
      check(`${tag}: sin desborde horizontal`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
      await page.screenshot({ path: `${OUT}/${label}-${lang}-pestana.png` });
      await context.close();
    }
  }
} finally { await browser.close(); }
const failed = results.filter((ok) => !ok).length;
process.stdout.write(`${JSON.stringify({ checks: results.length, failed })}\n`);
process.exit(failed ? 1 : 0);
