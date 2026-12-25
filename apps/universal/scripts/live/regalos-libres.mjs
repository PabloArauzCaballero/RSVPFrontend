// Regalos libres (D-11) · the walk of the host and the guest in a real Chromium against the REAL backend of RSVPBackend e2e/gateway/regalos-libres-stack.mjs
// (Kong 3.9.1, celebration, guest-rsvp, gift-list, provider-catalog), after its regalos-libres-live.mjs left the data in live.json. The photos of the catalog
// are drawn here (that stack has no object storage). It never talks to a shared server.
//   EXPO_PUBLIC_API_URL=http://localhost:18000 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<tokens.host of live.json> npx expo start --web --port 8200
//   NEXT_PUBLIC_API_URL=http://localhost:18000 RSVP_API_URL=http://localhost:18000 npx next dev -p 3000        (apps/seo-web, only for the walk "web")
//   EVIDENCE_DIR=<folder> CHROMIUM_PATH=<chromium> node scripts/live/regalos-libres.mjs <live.json> host|matrix|avisos|guest|web [width height light|dark es-BO|en-US]
// host: from an empty list, counting taps (the celebration "empty"). matrix: every screen with axe, sideways overflow and touch targets. avisos: what came of every
// save is inside the window without scrolling, the network comes and goes, and a guest without an e-mail reads that the host removed their gift (app, and seo-web with
// WEB_URL). guest: the app. web: seo-web.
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
  async avisos() {
    const b = await launch();
    const m = live.main;
    const G = `/gifts/celebrations/${m.id}`;
    const call = async (method, path, body, token = live.tokens.host) => {
      const r = await fetch(live.gateway + path, {
        method,
        headers: { authorization: `Bearer ${token}`, "idempotency-key": crypto.randomUUID(), ...(body ? { "content-type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const text = await r.text();
      return { status: r.status, body: text ? JSON.parse(text) : undefined };
    };
    const made = async (method, path, body, token) => {
      const r = await call(method, path, body, token);
      assert.ok(r.status < 300, `${method} ${path} ${r.status} ${JSON.stringify(r.body)}`);
      return r.body;
    };
    const own = (title, extra = {}) => made("POST", `${G}/items`, { source: "EXTERNAL", publish: true, title, ...extra });
    const tag = `${w}-${scheme}-${locale}`;
    const page = await open(b, { width: +w, height: +h, scheme, locale });
    const inView = async (t, name) => {
      const el = id(page, t);
      await el.waitFor();
      await page.waitForTimeout(350);
      const box = await el.boundingBox();
      // Whole inside the window, and the thing painted at its middle is the notice itself (not the bar over it).
      const seen = await el.evaluate((node) => {
        const r = node.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return Boolean(top && (node.contains(top) || top.contains(node)));
      });
      console.log(`  ${tag} ${name}: y=${Math.round(box.y)} a ${Math.round(box.y + box.height)} de ${h}`);
      assert.ok(box.y >= 0 && box.y + box.height <= +h && seen, `${name} fuera de la ventana`);
      await page.screenshot({ path: `${SHOTS}a-${tag}-${name}.png` });
    };
    /** The field that is wrong has the focus and is inside the window with its own words. */
    const wordsInView = async (field, words) => {
      await page.waitForTimeout(350);
      assert.ok(await id(page, field).evaluate((n) => n === document.activeElement), `${field} sin el foco`);
      const at = await id(page, field).boundingBox();
      assert.ok(at.y >= 0 && at.y + at.height <= +h, `${field} fuera de la ventana`);
      const ys = await page.getByText(words).filter({ visible: true }).evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).map((r) => [r.top, r.bottom]));
      assert.ok(ys.some(([top, bottom]) => top >= at.y && top < at.y + at.height + 60 && bottom <= +h), `las palabras de ${field} no se ven: ${JSON.stringify(ys)}`);
      console.log(`  ${tag} ${field}: con el foco en y=${Math.round(at.y)} y su error a la vista`);
    };
    const go = async (path, t) => {
      await page.goto(APP + path);
      await id(page, t).waitFor();
      await page.waitForTimeout(400);
    };
    const c = `?c=${m.id}`;
    const gift = await own("Hamaca");
    const pathOf = (g) => `**${G}/items/${g}`;
    const failing = (route) => (route.request().method() === "PATCH" ? route.fulfill({ status: 503, contentType: "application/problem+json", body: "{}" }) : route.fallback());
    // 1. The gift of their own: saved, 503, somebody else saved first, and a wrong field.
    await go(`/regalos/${gift.id}${c}`, "own-name");
    await id(page, "own-name").fill("Hamaca grande");
    await id(page, "gift-save").click();
    await inView("gift-saved", "propio-guardado");
    await page.route(pathOf(gift.id), failing);
    await id(page, "own-name").fill("Hamaca azul");
    await id(page, "gift-save").click();
    await page.getByRole("alert").filter({ visible: true }).last().waitFor();
    const alert = page.getByRole("alert").filter({ visible: true }).last();
    const at = await alert.boundingBox();
    console.log(`  ${tag} propio-503: y=${Math.round(at.y)} a ${Math.round(at.y + at.height)} de ${h}`);
    assert.ok(at.y >= 0 && at.y + at.height <= +h, "503 fuera de la ventana");
    await page.screenshot({ path: `${SHOTS}a-${tag}-propio-503.png` });
    await page.unroute(pathOf(gift.id), failing);
    const now = (await made("GET", `${G}/items?limit=200`)).items.find((x) => x.id === gift.id);
    await made("PATCH", `${G}/items/${gift.id}`, { version: now.version, description: "La cambió Luis" });
    await id(page, "gift-save").click();
    await inView("gift-conflict", "propio-conflicto");
    await id(page, "own-price").fill("mucho");
    await id(page, "own-note").scrollIntoViewIfNeeded();
    await id(page, "gift-save").click();
    await inView("gift-problem", "propio-campo-mal");
    await wordsInView("own-price", locale === "es-BO" ? /Escribe un monto/ : /Enter an amount/);
    await axe(page, `${tag} propio-campo-mal`);
    await id(page, "own-price").fill("US$ 100");
    await id(page, "gift-save").click();
    await inView("gift-problem", "propio-otra-moneda");
    await wordsInView("own-price", locale === "es-BO" ? /Este precio va en Bs/ : /This price is in Bs/);
    await id(page, "own-price").fill("1.500");
    await id(page, "gift-save").click();
    await inView("gift-saved", "propio-1500");
    console.log("  precio «1.500»:", await id(page, "gift-price").textContent());
    assert.match(await id(page, "gift-price").textContent(), /1[.,]500/);
    // 2. A partner product.
    await go(`/regalos/${live.gifts.partner}${c}`, "quantity-more");
    await id(page, "quantity-more").click();
    await id(page, "gift-save").click();
    await inView("gift-saved", "aliado-guardado");
    // 3. «Algo mío» without a name, from the bottom of the form.
    await go(`/regalos/externo${c}`, "own-more");
    await id(page, "own-more").click();
    await id(page, "own-note").fill("Color rojo");
    await id(page, "own-save").click();
    await inView("own-problem", "sin-nombre");
    await wordsInView("own-name", locale === "es-BO" ? "Escribe el nombre del regalo." : /name of the gift/i);
    await id(page, "own-name").fill("Algo rojo");
    await id(page, "own-save").click();
    await inView("own-saved", "mio-guardado-desde-abajo");
    // 4. The network goes and comes back by itself; the text of the search becomes the name.
    await go(`/regalos/catalogo${c}`, "catalog-search");
    const add = page.locator('[data-testid^="add-"]:not([data-testid="add-own"]):visible:not([data-testid="added-count"]):not([data-testid^="add-error"])');
    await add.first().waitFor();
    await page.context().setOffline(true);
    await add.first().click();
    console.log("  agregar sin red:", await page.locator('[data-testid^="add-error-"]').first().textContent());
    await id(page, "catalog-search").fill("olla");
    await id(page, "catalog-error").waitFor();
    await page.context().setOffline(false);
    await id(page, "catalog-error").waitFor({ state: "detached" });
    await add.first().waitFor();
    console.log("  la búsqueda volvió sola:", await id(page, "catalog-count").textContent());
    await id(page, "catalog-search").fill("zzzz");
    await id(page, "empty-own").click();
    await id(page, "own-name").waitFor();
    assert.equal(await id(page, "own-name").inputValue(), "zzzz");
    // 5. A guest with only a phone reserves; the host removes the gift; the guest reads it in the app and on the web.
    const guest = await made("POST", `/guests/celebrations/${m.id}/guests`, { name: "Rosa", phone: `+5917${String(Date.now()).slice(-7)}`, allowedCompanions: 0 });
    const { token } = await made("POST", `/guests/celebrations/${m.id}/guests/${guest.id}/access-token`, {});
    await made("POST", `/rsvp/celebrations/${m.id}/rsvp`, { status: "CONFIRMED", requestedCompanions: 0 }, token);
    const doomed = await own("Juego de copas", { quantity: 2, groupGiftEnabled: true });
    let reserved;
    for (let i = 0; i < 12 && reserved?.status !== 201; i += 1) {
      reserved = await call("POST", `${G}/items/${doomed.id}/reservations`, {}, token);
      if (reserved.status !== 201) await new Promise((r) => setTimeout(r, 1500));
    }
    assert.equal(reserved.status, 201, JSON.stringify(reserved.body));
    const theirs = await open(b, { width: +w, height: +h, scheme, locale });
    await theirs.goto(`${APP}/c/${m.slug}/regalos/${token}`);
    const second = await own("Mantel", { quantity: 2, groupGiftEnabled: true });
    // First on the list, so its row is drawn whatever the length of the list by now.
    await made("PUT", `${G}/gift-list/order`, { itemIds: [second.id], orderVersion: (await made("GET", `${G}/items?limit=1`)).orderVersion });
    await theirs.reload();
    await id(theirs, `reserve-${second.id}`).waitFor();
    await id(theirs, `reserve-${second.id}`).click();
    await id(theirs, "reserve-confirm").waitFor();
    // Removed with the form already open: «ya no está», never «inténtalo de nuevo».
    await made("DELETE", `${G}/items/${second.id}`);
    await id(theirs, "reserve-confirm").click();
    await id(theirs, "gift-taken").waitFor();
    console.log("  reservar un «entre varios» ya quitado:", (await id(theirs, "gift-taken").textContent()).slice(0, 90));
    await go(`/regalos/${doomed.id}${c}`, "gift-remove");
    await id(page, "gift-remove").click();
    await id(page, "remove-confirm").waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}a-${tag}-quitar.png` });
    await id(page, "remove-confirm").click();
    await id(page, "gift-removed").waitFor();
    await theirs.reload();
    await id(theirs, "gift-removed-by-host").waitFor();
    console.log("  la invitada lee (app):", await id(theirs, "gift-removed-by-host").textContent());
    await axe(theirs, `${tag} invitada app`);
    await theirs.screenshot({ path: `${SHOTS}a-${tag}-invitada-app.png` });
    if (process.env.WEB_URL) {
      theirs.setDefaultTimeout(40000);
      await theirs.goto(`${process.env.WEB_URL}/c/${m.slug}/regalos?lang=${locale}#t=${token}`);
      await id(theirs, "gift-removed-by-host").waitFor();
      console.log("  la invitada lee (web):", await id(theirs, "gift-removed-by-host").textContent());
      await axe(theirs, `${tag} invitada web`);
      await theirs.screenshot({ path: `${SHOTS}a-${tag}-invitada-web.png` });
    }
    // 6. A very narrow window (200 % of zoom).
    const narrow = await open(b, { width: 195, height: 422, scheme, locale });
    await narrow.goto(`${APP}/regalos${c}`);
    await id(narrow, "gift-delivery").waitFor();
    await narrow.waitForTimeout(500);
    const wide = await narrow.evaluate(() =>
      [...document.querySelectorAll("[role=main] *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 && !e.closest("[style*='overflow-x']")).map((e) => `${e.getAttribute("data-testid") ?? e.textContent?.slice(0, 24)} ${Math.round(e.getBoundingClientRect().right)}`).slice(0, 6));
    console.log("  195 px desborde:", await overflow(narrow), JSON.stringify(wide));
    assert.equal(await overflow(narrow), 0, "195 px: la página se desborda");
    assert.deepEqual(wide, [], "195 px: algo del contenido se sale");
    await narrow.screenshot({ path: `${SHOTS}a-195-${scheme}.png` });
    await id(narrow, "gift-delivery").scrollIntoViewIfNeeded();
    await narrow.screenshot({ path: `${SHOTS}a-195-${scheme}-entrega.png` });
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
    console.log("mismo orden que el anfitrión:", JSON.stringify(seen) === JSON.stringify(order.slice(0, seen.length)), seen.length);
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
