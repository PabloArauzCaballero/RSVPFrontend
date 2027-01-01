import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [base, out] = process.argv.slice(2); const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR", extraHTTPHeaders: { "accept-language": "pt-BR,pt;q=0.9" }, reducedMotion: "reduce" });
const p = await ctx.newPage(); await p.goto(base + "/c/no-existe-zz", { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready);
console.log(JSON.stringify(await p.evaluate(() => ({ lang: document.documentElement.lang, h1: document.querySelector("h1").textContent, button: document.querySelector("main a").textContent, nav: [...document.querySelectorAll(".site-nav a")].filter((a) => getComputedStyle(a).display !== "none").map((a) => a.textContent) }))));
await p.screenshot({ path: out }); await b.close();
