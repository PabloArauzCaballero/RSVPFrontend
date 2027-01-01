import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const extra = process.argv[2];
const b = await chromium.launch();
for (const [w, lang, zoom] of [[320,"en-US",1],[360,"en-US",1],[360,"es-BO",1],[375,"en-US",1],[390,"en-US",1],[390,"es-BO",1],[390,"en-US",1.3],[360,"es-BO",1.3]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, locale: lang, extraHTTPHeaders: { "accept-language": lang } });
  const p = await ctx.newPage(); await p.goto(`http://localhost:3202/proveedores?lang=${lang}`, { waitUntil: "networkidle" });
  if (zoom !== 1) await p.addStyleTag({ content: `html{font-size:${zoom*100}%}` });
  if (extra) await p.addStyleTag({ content: extra });
  const r = await p.evaluate(() => { const bar = document.querySelector(".site-header__bar").getBoundingClientRect(); const links = [...document.querySelectorAll(".site-header a")].filter(a=>getComputedStyle(a).display!=="none" && a.getClientRects().length && !a.classList.contains("site-skip")).map(a => { const r = a.getBoundingClientRect(); return `${a.textContent.trim()||"logo"}:${Math.round(r.left)}-${Math.round(r.right)}x${Math.round(r.height)}`; }); return { barH: Math.round(bar.height), overflow: document.documentElement.scrollWidth > innerWidth, links }; });
  console.log(w, lang, zoom, JSON.stringify(r));
  await ctx.close();
}
await b.close();
