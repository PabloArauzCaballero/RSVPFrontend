// La pestaña «Proveedores para mi evento» en la barra de secciones de la invitación: presente solo con la bandera activa y proveedores en el catálogo,
// visible también en las secciones y marcada aria-current="page" en su propia página; en 360 px la barra desplaza de lado (nunca la página).
// Chrome real contra tres `next start` de producción: PESTANA_ON (bandera on, catálogo con proveedores), PESTANA_OFF (bandera off), PESTANA_EMPTY (bandera on, catálogo vacío).
//   PESTANA_ON=http://127.0.0.1:3201 PESTANA_OFF=http://127.0.0.1:3202 PESTANA_EMPTY=http://127.0.0.1:3203 PESTANA_OUT=<carpeta> node apps/seo-web/e2e/proveedores-pestana.mjs
// Una línea JSON por comprobación; termina con código distinto de 0 si alguna falla. Datos sintéticos, sin secretos.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const ON = process.env.PESTANA_ON ?? 'http://127.0.0.1:3201';
const OFF = process.env.PESTANA_OFF ?? 'http://127.0.0.1:3202';
const EMPTY = process.env.PESTANA_EMPTY ?? 'http://127.0.0.1:3203';
const OUT = process.env.PESTANA_OUT ?? 'proveedores-pestana';
const SLUG = process.env.PESTANA_SLUG ?? 'ana-y-luis';
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => { results.push(Boolean(ok)); process.stdout.write(`${JSON.stringify({ name, ok: Boolean(ok), detail })}\n`); };
const TAB = 'nav.celebration-nav a[data-testid="nav-providers"]';

const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
try {
  // Ausente con la bandera apagada y con el catálogo vacío, en la portada y en una sección.
  for (const [label, base] of [['bandera off', OFF], ['catálogo vacío', EMPTY]]) {
    const page = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
    for (const path of ['', '/historia']) {
      await page.goto(`${base}/c/${SLUG}${path}`, { waitUntil: 'networkidle' });
      check(`${label}: sin pestaña en /c/${SLUG}${path}`, (await page.locator(TAB).count()) === 0);
      check(`${label}: sin el bloque viejo del pie`, (await page.getByTestId('providers-entry').count()) === 0);
    }
    await page.context().close();
  }
  for (const [vw, viewport] of [['360', { width: 360, height: 800 }], ['1280', { width: 1280, height: 900 }]]) {
    for (const scheme of ['light', 'dark']) {
      const context = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: 1 });
      const page = await context.newPage();
      for (const [name, path, current] of [['portada', '', null], ['historia', '/historia', 'historia'], ['proveedores', '/proveedores?lang=es-BO', 'proveedores']]) {
        const tag = `${vw}px ${scheme} ${name}`;
        await page.goto(`${ON}/c/${SLUG}${path}`, { waitUntil: 'networkidle' });
        const tab = page.locator(TAB);
        check(`${tag}: la pestaña está en la barra`, (await tab.count()) === 1);
        check(`${tag}: el texto es «Proveedores para mi evento»`, (await tab.textContent()) === 'Proveedores para mi evento', await tab.textContent());
        check(`${tag}: el enlace va a /c/${SLUG}/proveedores?lang=es-BO`, (await tab.getAttribute('href')) === `/c/${SLUG}/proveedores?lang=es-BO`, await tab.getAttribute('href'));
        const currentLinks = await page.locator('nav.celebration-nav a[aria-current="page"]').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
        check(`${tag}: una sola página actual`, currentLinks.length === 1, JSON.stringify(currentLinks));
        if (name === 'proveedores') check(`${tag}: la actual es la pestaña`, (await tab.getAttribute('aria-current')) === 'page');
        if (current && name !== 'proveedores') check(`${tag}: la actual es la sección y la pestaña no`, currentLinks[0]?.endsWith(`/${current}`) && (await tab.getAttribute('aria-current')) === null, JSON.stringify(currentLinks));
        check(`${tag}: la página no desplaza de lado`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
        const nav = await page.locator('nav.celebration-nav').first().evaluate((el) => {
          const box = el.getBoundingClientRect(); const style = getComputedStyle(el);
          const links = [...el.querySelectorAll('a')].map((a) => { const r = a.getBoundingClientRect(); return { h: r.height, w: r.width, left: r.left, right: r.right }; });
          const cur = el.querySelector('a[aria-current="page"]')?.getBoundingClientRect();
          return { overflowX: style.overflowX, scrolls: el.scrollWidth > el.clientWidth, scrollbar: el.offsetHeight - el.clientHeight - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth), minH: Math.min(...links.map((l) => l.h)), minW: Math.min(...links.map((l) => l.w)), left: box.left, right: box.right, cur: cur ? { left: cur.left, right: cur.right } : null };
        });
        check(`${tag}: áreas táctiles ≥ 44 px`, nav.minH >= 44 && nav.minW >= 44, JSON.stringify({ minH: nav.minH, minW: nav.minW }));
        if (vw === '360') {
          check(`${tag}: la barra tiene overflow-x:auto y desplaza (${nav.scrolls})`, nav.overflowX === 'auto' && nav.scrolls, JSON.stringify(nav));
          check(`${tag}: sin barra de desplazamiento visible`, nav.scrollbar === 0, String(nav.scrollbar));
          if (name === 'portada') {
            // Descubribilidad: la barra corta tras las secciones, así que hay un indicio (máscara en el borde) que desaparece al llegar al final, donde la pestaña se ve entera.
            const hint = () => page.locator('nav.celebration-nav').first().evaluate((el) => ({ overflow: el.dataset.overflow ?? null, mask: getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage }));
            const before = await hint();
            check(`${tag}: con desborde hay indicio en el borde derecho`, before.overflow === 'end' && before.mask !== 'none', JSON.stringify(before));
            await page.locator('nav.celebration-nav').first().evaluate((el) => { el.scrollLeft = el.scrollWidth; });
            await page.waitForFunction(() => !document.querySelector('nav.celebration-nav')?.dataset.overflow || document.querySelector('nav.celebration-nav').dataset.overflow === 'start');
            const after = await hint();
            const box = await tab.boundingBox(); const bar = await page.locator('nav.celebration-nav').first().boundingBox();
            check(`${tag}: al llegar al final el indicio derecho desaparece y la pestaña se ve entera`, after.overflow === 'start' && box.x >= bar.x - 1 && box.x + box.width <= bar.x + bar.width + 1, JSON.stringify({ after, box, bar }));
            await page.screenshot({ path: `${OUT}/${vw}-${scheme}-portada-barra-al-final.png` });
            await page.locator('nav.celebration-nav').first().evaluate((el) => { el.scrollLeft = 0; });
          }
          if (nav.cur) check(`${tag}: la pestaña actual queda visible en la barra`, nav.cur.left >= nav.left - 1 && nav.cur.right <= nav.right + 1, JSON.stringify({ cur: nav.cur, nav: [nav.left, nav.right] }));
        }
        if (vw === '1280') check(`${tag}: en escritorio no hay indicio de desborde`, (await page.locator('nav.celebration-nav').first().evaluate((el) => el.dataset.overflow ?? null)) === null);
        await page.screenshot({ path: `${OUT}/${vw}-${scheme}-${name}.png` });
      }
      // Desde la invitación, la pestaña lleva a la página de proveedores.
      await page.goto(`${ON}/c/${SLUG}`, { waitUntil: 'networkidle' });
      await page.locator(TAB).scrollIntoViewIfNeeded();
      await page.locator(TAB).click();
      await page.waitForURL(/\/proveedores/);
      check(`${vw}px ${scheme}: tocar la pestaña abre /proveedores`, /\/c\/ana-y-luis\/proveedores\?lang=es-BO$/.test(page.url()), page.url());
      await context.close();
    }
  }
  // Inglés.
  const en = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
  await en.goto(`${ON}/c/${SLUG}/proveedores?lang=en-US`, { waitUntil: 'networkidle' });
  check('en-US: la pestaña dice «Vendors for my event»', (await en.locator(TAB).textContent()) === 'Vendors for my event', await en.locator(TAB).textContent());
} finally { await browser.close(); }
const failed = results.filter((ok) => !ok).length;
process.stdout.write(`${JSON.stringify({ checks: results.length, failed })}\n`);
process.exit(failed ? 1 : 0);
