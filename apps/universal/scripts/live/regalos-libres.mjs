// Regalos libres (D-11) · the walk of the host and the guest in a real Chromium against the REAL backend of RSVPBackend e2e/gateway/regalos-libres-stack.mjs
// (Kong 3.9.1, celebration, guest-rsvp, gift-list, provider-catalog), after its regalos-libres-live.mjs left the data in live.json. The photos of the catalog
// are drawn here (that stack has no object storage). It never talks to a shared server.
//   EXPO_PUBLIC_API_URL=http://localhost:18000 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<tokens.host of live.json> npx expo start --web --port 8200
//   NEXT_PUBLIC_API_URL=http://localhost:18000 RSVP_API_URL=http://localhost:18000 npx next dev -p 3000        (apps/seo-web, only for the walk "web")
//   EVIDENCE_DIR=<folder> CHROMIUM_PATH=<chromium> node scripts/live/regalos-libres.mjs <live.json> host|matrix|guest|web [width height light|dark es-BO|en-US]
// host: from an empty list, counting taps (the celebration "empty"). matrix: every screen with axe, sideways overflow and touch targets. guest: the app. web: seo-web.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const [, , file, walk = "host", w = "390", h = "844", scheme = "light", locale = "es-BO"] = process.argv;
if (!file) throw new Error("Give the live.json of RSVPBackend e2e/gateway/regalos-libres-stack.mjs.");
const live = JSON.parse(readFileSync(file, "utf8"));
const SHOTS = `${process.env.EVIDENCE_DIR ?? "."}/`;
mkdirSync(SHOTS, { recursive: true });
const HUES = [18, 42, 150, 205, 340, 95];
const picture = (key) => {
  const n = [...key].reduce((a, c) => a + c.charCodeAt(0), 0);
  const h = HUES[n % HUES.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="hsl(${h} 32% 86%)"/><ellipse cx="240" cy="330" rx="150" ry="26" fill="hsl(${h} 25% 74%)"/><rect x="120" y="180" width="240" height="140" rx="${20 + (n % 60)}" fill="hsl(${h} 38% 46%)"/><rect x="104" y="162" width="272" height="26" rx="13" fill="hsl(${h} 38% 34%)"/><circle cx="240" cy="148" r="16" fill="hsl(${h} 38% 34%)"/></svg>`;
};
async function open(browser, { width = 390, height = 844, scheme = "light", locale = "es-BO", scale = 2 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: scheme,
    locale,
    timezoneId: "America/La_Paz",
    deviceScaleFactor: scale,
    reducedMotion: "reduce",
    hasTouch: true,
  });
  await context.route("https://media.rsvp.example/**", (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: picture(route.request().url().split("/").at(-2)) }),
  );
  const page = await context.newPage();
  page.errors = [];
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => page.errors.push(`pageerror ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") page.errors.push(m.text().slice(0, 300));
  });
  return page;
}
async function axe(page, name) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const v = r.violations.map((x) => `${x.id} (${x.impact}) ×${x.nodes.length} ${x.nodes[0].html.slice(0, 220)} :: ${x.nodes[0].failureSummary?.split("\n")[1] ?? ""}`);
  console.log(`axe ${name}: ${v.length ? "\n  " + v.join("\n  ") : "0"}`);
  return v;
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const id = (page, t) => page.getByTestId(t).filter({ visible: true }).last();
const APP = process.env.APP_URL ?? "http://localhost:8200";

const walks = {
  async host() {
    const b = await launch();
    const page = await open(b, { width: +w, height: +h, scheme, locale });
    const c = `?c=${live.empty.id}`;
    const t0 = Date.now();
    let taps = 0;
    const tap = async (t) => {
      taps += 1;
      await (typeof t === "string" ? id(page, t) : t).click();
    };
    const shot = (n) => page.screenshot({ path: `${SHOTS}${n}.png` });
    const listed = page.locator('[data-testid^="listed-"]');
    page.on("response", (r) => {
      if (r.status() >= 400) console.log("HTTP", r.status(), r.request().method(), r.url().replace("http://localhost:18000", "").slice(0, 140));
    });
    await page.goto(`${APP}/regalos${c}`);
    await id(page, "go-add").waitFor();
    await page.getByText("Tu lista empieza con un regalo").waitFor();
    await shot("h1-lista-vacia");
    await tap("go-add");
    const add = page.locator('[data-testid^="add-"]:not([data-testid="add-own"]):visible:not([data-testid="added-count"])');
    await add.first().waitFor();
    await page.waitForTimeout(400);
    await shot("h2-catalogo");
    for (let n = 0; n < 3; n += 1) {
      await tap(add.nth(0));
      await page.waitForFunction((k) => document.querySelectorAll('[data-testid^="listed-"]').length > k, n);
    }
    console.log("toques para 3 regalos del catálogo:", taps);
    await page.waitForTimeout(300);
    await shot("h3-agregados");
    await id(page, "catalog-search").fill("sarten");
    await page.waitForTimeout(900);
    console.log("búsqueda sarten:", await id(page, "catalog-count").textContent());
    await shot("h4-busqueda");
    await tap(add.first());
    await id(page, "catalog-search").fill("");
    await page.waitForTimeout(700);
    taps = 0;
    await tap("add-own");
    await id(page, "own-name").fill("Una cena para dos");
    await tap("own-save");
    await id(page, "own-saved").waitFor();
    console.log("toques «algo mío» desde el catálogo:", taps);
    await shot("h5-mio-guardado");
    await id(page, "own-name").fill("Olla");
    await id(page, "own-similar").waitFor();
    await tap("own-more");
    await id(page, "own-price").fill("150,50");
    await id(page, "own-url").fill("tienda.example/olla");
    await id(page, "own-note").fill("Color rojo, 24 cm");
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}h6-mio-detalles.png` });
    await axe(page, "algo mío");
    await id(page, "own-name").fill("Olla roja");
    await tap("own-save");
    await id(page, "own-saved").waitFor();
    await tap("see-list");
    await page.locator('[data-testid^="open-gift-"]:visible').first().waitFor();
    await page.waitForTimeout(700);
    await shot("h7-lista");
    await axe(page, "lista");
    console.log("desborde lista", await overflow(page));
    const own = page.locator('[data-testid^="open-gift-"]', { hasText: "Una cena para dos" }).filter({ visible: true }).last();
    taps = 0;
    await tap(own);
    await id(page, "gift-move").waitFor();
    await page.waitForTimeout(500);
    await shot("h8-detalle");
    await tap("gift-move");
    await tap("move-first");
    await page.getByText(/Lugar 1 de/).waitFor();
    console.log("toques para poner primero:", taps);
    await id(page, "own-name").fill("Una cena para dos en Gustu");
    await tap("gift-save");
    await id(page, "gift-saved").waitFor();
    await axe(page, "detalle");
    await page.evaluate(() => document.querySelector("[role=main]")?.scrollTo(0, 99999));
    await page.waitForTimeout(300);
    await shot("h9-detalle-abajo");
    await page.goto(`${APP}/regalos${c}`);
    await page.locator('[data-testid^="open-gift-"]:visible').first().waitFor();
    assert.match(await page.locator('[data-testid^="open-gift-"]:visible').first().textContent(), /Una cena para dos en Gustu/);
    console.log("orden y edición persisten");
    const partner = page.locator('[data-testid^="open-gift-"]', { hasText: "De un aliado" }).filter({ visible: true }).first();
    await tap(partner);
    await id(page, "gift-remove").waitFor();
    await page.waitForTimeout(500);
    await shot("h10-detalle-aliado");
    await tap("gift-remove");
    await id(page, "remove-confirm").waitFor();
    await page.waitForTimeout(200);
    await shot("h11-quitar");
    await tap("remove-confirm");
    await id(page, "gift-removed").waitFor();
    await page.waitForTimeout(400);
    await shot("h12-quitado");
    console.log("errores de consola", page.errors.filter((e) => !/404/.test(e)).slice(0, 6), `${Date.now() - t0} ms`);
    await b.close();
  },
  async matrix() {
    const tag = `${w}-${scheme}-${locale}`;
    const b = await launch();
    const page = await open(b, { width: +w, height: +h, scheme, locale });
    const c = `?c=${live.main.id}`;
    const g = live.gifts;
    const small = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("[role=button],[role=link],[role=radio],[role=checkbox],[role=switch],button,a,select,input")]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && (r.height < 43.5 || r.width < 43.5) && getComputedStyle(e).visibility !== "hidden";
          })
          .map(
            (e) =>
              `${e.getAttribute("data-testid") ?? e.textContent?.slice(0, 30)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`,
          )
          .slice(0, 5),
      );
    const check = async (name, full = false) => {
      await page.waitForTimeout(350);
      const v = await axe(page, `${tag} ${name}`);
      const o = await overflow(page);
      const s = await small();
      console.log(`  ${name} desborde=${o} pequeños=${JSON.stringify(s)}`);
      await page.screenshot({ path: `${SHOTS}m-${tag}-${name}.png`, fullPage: full });
    };
    const go = async (path, t) => {
      await page.goto(APP + path);
      await id(page, t).waitFor();
    };
    await go(`/regalos/catalogo${c}`, "catalog-search");
    await page.locator('[data-testid^="product-"]').first().waitFor();
    await check("catalogo");
    await go(`/regalos/externo${c}`, "own-more");
    await id(page, "own-more").click();
    await check("mio");
    await go(`/regalos${c}`, "gift-list");
    await check("lista");
    await id(page, "gift-delivery").scrollIntoViewIfNeeded();
    await check("lista-abajo");
    await go(`/regalos/${g.long}${c}`, "gift-move");
    await id(page, "gift-move").click();
    await check("detalle-largo");
    await go(`/regalos/${g.partner}${c}`, "gift-remove");
    await check("detalle-aliado");
    await go(`/regalos/${g.reserved}${c}`, "gift-remove");
    await id(page, "gift-remove").click();
    await id(page, "remove-confirm").waitFor();
    await check("quitar-reservado");
    const real = page.errors.filter((e) => !/404/.test(e));
    if (real.length) console.log("ERRORES", real.slice(0, 5));
    await b.close();
  },
  async guest() {
    const b = await launch();
    const m = live.main;
    const L = live.long;
    const token = live.tokens.host;
    const tag = `${w}-${scheme}`;
    const order = (await (await fetch(`${live.gateway}/gifts/celebrations/${m.id}/items?limit=200`, { headers: { authorization: `Bearer ${token}` } })).json()).items
      .filter((x) => x.status !== "PROPOSED")
      .map((x) => x.title);
    const page = await open(b, { width: +w, height: +h, scheme, locale });
    await page.goto(`${APP}/c/${m.slug}/regalos/${m.guests[0].credential}`);
    await page.locator('[data-testid^="reserve-"]').first().waitFor();
    await page.waitForTimeout(500);
    await axe(page, `invitado app ${tag}`);
    console.log("desborde", await overflow(page));
    await page.screenshot({ path: `${SHOTS}g-app-${tag}.png` });
    const seen = await page.locator('[data-testid^="open-"]').allTextContents();
    console.log("mismo orden que el anfitrión:", JSON.stringify(seen) === JSON.stringify(order), seen.length);
    const body = await page.locator("main,[role=main]").first().textContent();
    console.log("Bs 0 en pantalla:", /Bs\s?0(\D|$)/.test(body));
    await id(page, `gift-${live.gifts.own}`).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}g-app-propio-${tag}.png` });
    const t = Date.now();
    await page.goto(`${APP}/c/${L.slug}/regalos/${L.guests[0].credential}`);
    await page.locator('[data-testid^="reserve-"]').first().waitFor();
    const rows = () => page.locator('[data-testid^="open-"]').count();
    console.log("200 invitado app: primera fila ms", Date.now() - t, "montadas", await rows());
    await page.evaluate(async () => {
      const s = document.querySelector("[role=main]");
      for (let y = 0; y < s.scrollHeight; y += 1500) {
        s.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      s.scrollTo(0, s.scrollHeight);
    });
    await page.waitForTimeout(500);
    console.log("al final, montadas", await rows());
    await page.screenshot({ path: `${SHOTS}g-200-final-${tag}.png` });
    const host = await open(b, { width: +w, height: +h, scheme, locale });
    await host.goto(`${APP}/regalos?c=${L.id}`);
    await host.locator('[data-testid^="open-gift-"]').first().waitFor();
    console.log("200 anfitrión: montadas", await host.locator('[data-testid^="open-gift-"]').count());
    await host.evaluate(() => {
      const s = document.querySelector("[role=main]");
      s.scrollTo(0, s.scrollHeight / 2);
    });
    await host.waitForTimeout(500);
    console.log("a la mitad", await host.locator('[data-testid^="open-gift-"]').count());
    await host.screenshot({ path: `${SHOTS}g-200-host-${tag}.png` });
    console.log("errores", [...page.errors, ...host.errors].filter((e) => !/404/.test(e)).slice(0, 4));
    await b.close();
  },
  async web() {
    const b = await launch();
    const m = live.main,
      L = live.long;
    const W = process.env.WEB_URL ?? "http://localhost:3000";
    for (const [w, h, scheme, lang] of [
      [390, 844, "light", "es-BO"],
      [360, 780, "dark", "en-US"],
    ]) {
      const p = await open(b, { width: w, height: h, scheme, locale: lang });
      p.setDefaultTimeout(40000);
      await p.goto(`${W}/c/${m.slug}/regalos?lang=${lang}#t=${m.guests[0].credential}`);
      await p.locator("[data-gift-id]").first().waitFor();
      await p.waitForTimeout(600);
      await axe(p, `web ${w} ${scheme} ${lang}`);
      console.log(
        "desborde",
        await overflow(p),
        "Bs 0:",
        /(Bs|BOB)\s?0(\D|$)/.test(await p.locator("main").textContent()),
        "orden",
        (await p.locator("[data-gift-id]").evaluateAll((n) => n.map((x) => x.getAttribute("data-source")[0]))).join(""),
      );
      await p.screenshot({ path: `${SHOTS}w-${w}.png` });
      await p.locator(`[data-gift-id="${live.gifts.own}"]`).scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SHOTS}w-${w}-propio.png` });
      console.log("errores", p.errors.filter((e) => !/404/.test(e)).slice(0, 3));
    }
    const p = await open(b);
    p.setDefaultTimeout(40000);
    await p.goto(`${W}/c/${L.slug}/regalos#t=${L.guests[0].credential}`);
    await p.locator("[data-gift-id]").first().waitFor();
    await p.waitForTimeout(500);
    const n = () => p.locator("[data-gift-id]").count();
    console.log("200 web: montadas", await n(), "casillas", await p.locator(".gift-slot").count());
    await p.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 2000) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      scrollTo(0, document.body.scrollHeight);
    });
    await p.waitForTimeout(500);
    console.log("al final", await n());
    await b.close();
  },
};
await walks[walk]();
