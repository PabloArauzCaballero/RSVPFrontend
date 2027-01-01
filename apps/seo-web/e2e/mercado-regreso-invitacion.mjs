// La ficha del proveedor abierta desde la pestaña «Proveedores para mi evento» ofrece el regreso a la invitación (es-BO y en-US, a 360 y 1280 px de ancho).
// Chrome real, seo-web de producción (`next start`) y el servicio provider-catalog REAL (PostgreSQL 16) para el mercado y la ficha; la invitación pública la sirve la
// API de pruebas del repositorio (scripts/fixture-api.mjs) porque celebration-site no corre aquí.
//   MERCADO_WEB=http://127.0.0.1:3102 MERCADO_CELEBRATION=fixture-ana-y-luis MERCADO_OUT=<carpeta> CHROMIUM_PATH=<chrome> node apps/seo-web/e2e/mercado-regreso-invitacion.mjs
// Imprime una línea JSON por comprobación y termina con código distinto de 0 si alguna falla. Datos sintéticos; no escribe secretos.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const WEB = process.env.MERCADO_WEB ?? 'http://127.0.0.1:3100';
const SLUG = process.env.MERCADO_CELEBRATION ?? 'fixture-ana-y-luis';
const OUT = process.env.MERCADO_OUT ?? 'mercado-evidencia';
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => { results.push(Boolean(ok)); process.stdout.write(`${JSON.stringify({ name, ok: Boolean(ok), detail })}\n`); };
const TEXT = { 'es-BO': 'Volver a la invitación', 'en-US': 'Back to the invitation' };

const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
try {
  for (const [label, viewport] of [['360', { width: 360, height: 800 }], ['1280', { width: 1280, height: 900 }]]) {
    for (const lang of ['es-BO', 'en-US']) {
      const tag = `${label}px ${lang}`;
      const context = await browser.newContext({ viewport, locale: lang, deviceScaleFactor: 1 });
      const page = await context.newPage();
      // Camino del invitado: la pestaña del evento y de ahí la ficha de un proveedor.
      await page.goto(`${WEB}/c/${SLUG}/proveedores?lang=${lang}`, { waitUntil: 'networkidle' });
      const card = page.locator('.mkt-card h2 a').first();
      const provider = await card.getAttribute('href');
      await card.click();
      await page.waitForURL(/\/p\//);
      const back = page.getByTestId('partner-back-to-invitation');
      await back.waitFor({ timeout: 10_000 }).catch(() => undefined);
      check(`${tag}: la ficha ${provider} ofrece el regreso a la invitación`, (await back.count()) === 1);
      if ((await back.count()) === 1) {
        check(`${tag}: el texto está en el idioma de la página («${TEXT[lang]}»)`, (await back.textContent()) === TEXT[lang], await back.textContent());
        check(`${tag}: el enlace es solo /c/{slug}?lang=… (sin invitado, token ni consulta)`, (await back.getAttribute('href')) === `/c/${SLUG}?lang=${lang}`, await back.getAttribute('href'));
        const box = await back.boundingBox();
        check(`${tag}: el objetivo táctil mide 44 px de alto (tolerancia de subpíxel) y está a la vista`, box && box.height >= 43.5 && box.y >= 0 && box.y + box.height <= viewport.height, JSON.stringify(box));
        check(`${tag}: sin desborde horizontal`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
        await back.focus();
        const focus = await back.evaluate((element) => { const style = getComputedStyle(element); return { outline: style.outlineStyle, width: style.outlineWidth }; });
        check(`${tag}: el foco por teclado se ve (contorno)`, focus.outline !== 'none' && focus.width !== '0px', JSON.stringify(focus));
        await page.screenshot({ path: `${OUT}/${label}-${lang}-ficha.png` });
        await page.keyboard.press('Enter');
        await page.waitForURL((url) => url.pathname === `/c/${SLUG}`, { timeout: 15_000 }).catch(() => undefined);
        check(`${tag}: con Enter se vuelve a la invitación`, new URL(page.url()).pathname === `/c/${SLUG}` && new URL(page.url()).search === `?lang=${lang}`, page.url());
        check(`${tag}: lo que se abre es la invitación (con la pestaña de proveedores en su barra)`, (await page.locator('a[data-testid="nav-providers"]').count()) === 1);
        await page.screenshot({ path: `${OUT}/${label}-${lang}-invitacion.png` });
      }
      await context.close();
      // Control: la misma ficha sin haber pasado por la pestaña (enlace compartido, buscador): sin regreso.
      const direct = await browser.newContext({ viewport, locale: lang, deviceScaleFactor: 1 });
      const other = await direct.newPage();
      await other.goto(`${WEB}${provider}`, { waitUntil: 'networkidle' });
      await other.waitForTimeout(500);
      check(`${tag}: control, sin haber venido de la pestaña no hay enlace de regreso`, (await other.getByTestId('partner-back-to-invitation').count()) === 0);
      await direct.close();
    }
  }
} finally { await browser.close(); }
const failed = results.filter((ok) => !ok).length;
process.stdout.write(`${JSON.stringify({ checks: results.length, failed })}\n`);
process.exit(failed ? 1 : 0);
