// usage: node shots.mjs <baseURL> <outDir> <prefix>
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [base, out, prefix] = process.argv.slice(2);
const browser = await chromium.launch();
const cases = [
  { name: "inicio-cabecera", path: "/", lang: "es-BO", full: false },
  { name: "inicio-cabecera-en", path: "/?lang=en-US", lang: "en-US", full: false },
  { name: "proveedores-cabecera-360", path: "/proveedores", lang: "es-BO", full: false, width: 360 },
  { name: "invitacion-pt-cabecera", path: "/c/fixture-ana-y-luis?lang=pt-BR", lang: "pt-BR", full: false },
  { name: "inicio-pie", path: "/", lang: "es-BO", footer: true },
  { name: "inicio-oscuro", path: "/", lang: "es-BO", full: false, dark: true },
  { name: "inicio-letra-grande", path: "/", lang: "es-BO", full: false, zoom: 1.3 },
  { name: "celebracion-no-disponible", path: "/c/no-existe-zz", lang: "es-BO", full: false },
  { name: "pagina-no-existe", path: "/esto-no-existe", lang: "es-BO", full: false },
  { name: "r-error-en", path: "/r/no-es-uuid", lang: "en-US", full: false },
  { name: "r-error-pt", path: "/r/no-es-uuid", lang: "pt-BR", full: false },
  { name: "r-error-es", path: "/r/no-es-uuid", lang: "es-BO", full: false },
  { name: "invitacion-dock", path: "/c/fixture-ana-y-luis", lang: "es-BO", full: false }
];
for (const c of cases) {
  const ctx = await browser.newContext({ viewport: { width: c.width ?? 390, height: 844 }, deviceScaleFactor: 2, locale: c.lang, colorScheme: c.dark ? "dark" : "light", reducedMotion: "reduce", extraHTTPHeaders: { "accept-language": c.lang } });
  const page = await ctx.newPage();
  await page.goto(base + c.path, { waitUntil: "networkidle" });
  if (c.zoom) await page.addStyleTag({ content: `html{font-size:${c.zoom * 100}%}` });
  await page.evaluate(() => document.fonts.ready);
  if (c.footer) await page.locator("footer").scrollIntoViewIfNeeded();
  const meta = await page.evaluate(() => ({ viewport: document.querySelector('meta[name=viewport]')?.getAttribute("content"), lang: document.documentElement.lang, overflow: document.documentElement.scrollWidth > window.innerWidth, h1: document.querySelector("h1")?.textContent, nav: [...document.querySelectorAll(".site-nav a")].filter((a) => a.getClientRects().length && getComputedStyle(a).display !== "none").map((a) => a.textContent) }));
  console.log(c.name, JSON.stringify(meta));
  await page.screenshot({ path: `${out}/${prefix}-${c.name}.png`, fullPage: false });
  await ctx.close();
}
await browser.close();
