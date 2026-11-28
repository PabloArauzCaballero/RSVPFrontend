// Fotos y logos de proveedores que el público no debe ver sin aprobación: la página tolera su ausencia (la inicial del proveedor, nunca una imagen rota) y no depende de
// direcciones que el medio responde 403. Recorre la pestaña «Proveedores para mi evento» y la ficha de tres proveedores del servicio provider-catalog REAL
// (PostgreSQL 16), con un gateway local que solo cambia las direcciones de las imágenes (e2e/fixtures/provider-media-gateway.mjs; lo explica allí).
//   gateway:  UPSTREAM=http://127.0.0.1:8000 FIXTURE=http://127.0.0.1:28100 PORT=8010 node apps/seo-web/e2e/fixtures/provider-media-gateway.mjs
//   recorrido: MERCADO_WEB=http://127.0.0.1:3104 MERCADO_CELEBRATION=fixture-ana-y-luis MERCADO_OUT=<carpeta> CHROMIUM_PATH=<chrome> node apps/seo-web/e2e/proveedor-imagenes-sin-aprobar.mjs
// Imprime una línea JSON por comprobación y termina con código distinto de 0 si alguna falla. Datos sintéticos; no escribe secretos.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const WEB = process.env.MERCADO_WEB ?? 'http://127.0.0.1:3100';
const SLUG = process.env.MERCADO_CELEBRATION ?? 'fixture-ana-y-luis';
const OUT = process.env.MERCADO_OUT ?? 'mercado-evidencia';
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => { results.push(Boolean(ok)); process.stdout.write(`${JSON.stringify({ name, ok: Boolean(ok), detail })}\n`); };
const broken = (page) => page.evaluate(() => [...document.images].filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.getAttribute('src')));
const settle = async (page) => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(800); };

const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
try {
  for (const [label, viewport] of [['360', { width: 360, height: 800 }], ['1280', { width: 1280, height: 900 }]]) {
    const context = await browser.newContext({ viewport, locale: 'es-BO', deviceScaleFactor: 1 });
    const page = await context.newPage();

    // 1 · La pestaña: tres tarjetas (con fotos aprobada, no aprobada y sin foto).
    await page.goto(`${WEB}/c/${SLUG}/proveedores`, { waitUntil: 'networkidle' });
    await settle(page);
    const cards = page.locator('.mkt-card');
    check(`${label}px pestaña: hay tres tarjetas`, (await cards.count()) === 3, String(await cards.count()));
    const media = async (name) => cards.filter({ hasText: name }).locator('.mkt-card__media');
    const approved = await media('Banquetes Andinos');
    check(`${label}px pestaña: la foto aprobada se ve cargada`, (await approved.locator('img').count()) === 1 && (await approved.locator('img').evaluate((image) => image.naturalWidth > 0)));
    const denied = await media('Luz y Sonido Cbba');
    check(`${label}px pestaña: la foto no aprobada (403) es la inicial del proveedor, sin imagen rota`, (await denied.locator('img').count()) === 0 && (await denied.locator('.monogram').count()) === 1);
    const plain = await media('Fotos del Valle');
    check(`${label}px pestaña: sin foto también es la inicial`, (await plain.locator('img').count()) === 0 && (await plain.locator('.monogram').count()) === 1);
    check(`${label}px pestaña: ninguna imagen rota en la página`, (await broken(page)).length === 0, JSON.stringify(await broken(page)));
    check(`${label}px pestaña: sin desborde horizontal`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.screenshot({ path: `${OUT}/${label}-pestana.png`, fullPage: true });

    // 2 · Las fichas.
    const hrefs = {};
    for (const name of ['Banquetes Andinos', 'Luz y Sonido Cbba', 'Fotos del Valle']) hrefs[name] = await cards.filter({ hasText: name }).locator('h2 a').getAttribute('href');
    const open = async (name) => { await page.goto(`${WEB}${hrefs[name]}`, { waitUntil: 'networkidle' }); await settle(page); };

    await open('Banquetes Andinos');
    check(`${label}px ficha con todo aprobado: portada y logo cargados`, (await page.locator('.partner-hero__media img').evaluate((image) => image.naturalWidth > 0)) && (await page.locator('img.partner-logo').evaluate((image) => image.naturalWidth > 0)));
    check(`${label}px ficha con todo aprobado: la galería deja solo la foto que carga`, (await page.locator('.partner-gallery li').count()) === 1, String(await page.locator('.partner-gallery li').count()));
    check(`${label}px ficha con todo aprobado: ninguna imagen rota`, (await broken(page)).length === 0, JSON.stringify(await broken(page)));
    await page.screenshot({ path: `${OUT}/${label}-ficha-aprobada.png`, fullPage: true });

    await open('Luz y Sonido Cbba');
    check(`${label}px ficha sin nada aprobado: la portada es la inicial`, (await page.locator('.partner-hero__media img').count()) === 0 && (await page.locator('.partner-hero__media .monogram').count()) === 1);
    check(`${label}px ficha sin nada aprobado: el logo es la inicial (decorativa, el nombre sigue escrito)`, (await page.locator('img.partner-logo').count()) === 0 && (await page.locator('.partner-logo--initial[aria-hidden="true"]').count()) === 1 && (await page.locator('h1').textContent()) === 'Luz y Sonido Cbba');
    check(`${label}px ficha sin nada aprobado: no queda sección de galería vacía`, (await page.locator('#partner-gallery').count()) === 0 && (await page.locator('.partner-gallery').count()) === 0);
    check(`${label}px ficha sin nada aprobado: ninguna imagen rota y sin desborde`, (await broken(page)).length === 0 && (await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)), JSON.stringify(await broken(page)));
    await page.screenshot({ path: `${OUT}/${label}-ficha-sin-aprobar.png`, fullPage: true });

    await open('Fotos del Valle');
    check(`${label}px ficha sin imágenes: inicial en la portada, sin logo ni galería`, (await page.locator('.partner-hero__media .monogram').count()) === 1 && (await page.locator('img.partner-logo, .partner-logo--initial').count()) === 0 && (await page.locator('.partner-gallery').count()) === 0);
    await context.close();
  }
} finally { await browser.close(); }
const failed = results.filter((ok) => !ok).length;
process.stdout.write(`${JSON.stringify({ checks: results.length, failed })}\n`);
process.exit(failed ? 1 : 0);
