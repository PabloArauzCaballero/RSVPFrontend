// Simulated iPhone safe area (Chromium CDP Emulation.setSafeAreaInsetsOverride): portrait top 47 / bottom 34, landscape left/right 47 + bottom 21.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [base, out] = process.argv.slice(2);
const b = await chromium.launch();
const run = async (name, path, vp, insets, probe, full = false) => {
  const ctx = await b.newContext({ viewport: vp, locale: "es-BO", reducedMotion: "reduce" }); const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  if (insets) await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
  await p.goto(base + path, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(probe);
  console.log(name, insets ? JSON.stringify(insets) : "sin insets", JSON.stringify(r));
  if (out) await p.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  await ctx.close();
};
const portrait = { width: 390, height: 844 }, landscape = { width: 844, height: 390 };
const P = { top: 47, bottom: 34, left: 0, right: 0 }, L = { top: 0, bottom: 21, left: 47, right: 47 };
const dock = () => { const d = document.querySelector(".cdesign-dock"); const r = d?.getBoundingClientRect(); const btn = d?.querySelector(".celebration-cta")?.getBoundingClientRect(); return { dockTop: Math.round(r?.top), dockBottom: Math.round(r?.bottom), buttonBottom: Math.round(btn?.bottom), gapUnderButton: Math.round(innerHeight - btn?.bottom), bodyPadBottom: getComputedStyle(document.body).paddingBottom }; };
const header = () => { const h = document.querySelector(".site-header"), bar = document.querySelector(".site-header__bar").getBoundingClientRect(); return { headerPadTop: getComputedStyle(h).paddingTop, barTop: Math.round(bar.top), barLeft: Math.round(bar.left), barRight: Math.round(innerWidth - bar.right), overflow: document.documentElement.scrollWidth > innerWidth }; };
const map = () => { const m = document.querySelector(".map-embed")?.getBoundingClientRect(); const pin = document.querySelector(".map-embed-pin")?.getBoundingClientRect(); return { map: m && [m.left, m.top, m.width, m.height].map(Math.round), pinCentreX: pin && Math.round(pin.left + pin.width / 2), vw: innerWidth }; };
for (const [tag, ins] of [["sin", null], ["con", P]]) {
  await run(`v34-invitacion-${tag}-insets`, "/c/fixture-ana-y-luis", portrait, ins, dock);
  await run(`v34-inicio-${tag}-insets`, "/", portrait, ins, header);
}
await run("v34-inicio-horizontal-con-insets", "/", landscape, L, header);
await run("v34-mapa-incrustado-sin-insets", "/mapa/incrustado?lat=-16.5&lng=-68.15", portrait, null, map);
await run("v34-mapa-incrustado-horizontal-con-insets", "/mapa/incrustado?lat=-16.5&lng=-68.15", landscape, L, map);
await b.close();
