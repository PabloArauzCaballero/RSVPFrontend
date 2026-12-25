// C2a · recorrido en Chromium de AN-5, 7, 8, 10, 11, 14, 15 y 16 contra el simulador de contratos, en los cuatro modos que pide el encargo
// (390×844 claro y 360×780 oscuro, es-BO y en-US) y a 768 y 1280 px. Comprueba, cuenta toques y saca capturas. Necesita encendidos:
//   npx vite-node scripts/evidence/c2a-mock.ts                         (un puerto por modo y escenario, desde 28410)
//   EXPO_PUBLIC_API_URL=http://localhost:28410 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token de anfitrión> npx expo start --web --port 8410
//   EXPO_PUBLIC_API_URL=http://localhost:28410 npx expo start --web --port 8420      (sin sesión, para la bienvenida)
// Uso: node scripts/evidence/c2a-recorrido.mjs <carpeta de salida> [modo]
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";
import { trackApi, waitForScreenReady } from "../../e2e/screen-ready.mjs";

const APP = process.env["APP"] ?? "http://localhost:8410";
const API = "http://localhost:28410";
const ANON = process.env["ANON"] ?? "http://localhost:8420";
const SCENARIOS = ["demo", "vacia", "cola", "pegar", "nuevo", "falla"];
const CID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const C = `?c=${CID}`;
const out = process.argv[2] ?? "/tmp/c2a";
const MODES = {
  "390-claro-es": { width: 390, height: 844, colorScheme: "light", locale: "es-BO" }, "390-claro-en": { width: 390, height: 844, colorScheme: "light", locale: "en-US" },
  "360-oscuro-es": { width: 360, height: 780, colorScheme: "dark", locale: "es-BO" }, "360-oscuro-en": { width: 360, height: 780, colorScheme: "dark", locale: "en-US" },
  "768-oscuro-es": { width: 768, height: 1024, colorScheme: "dark", locale: "es-BO" }, "1280-claro-en": { width: 1280, height: 900, colorScheme: "light", locale: "en-US" }
};
/** SOLO=AN-8,AN-10 repeats only those. */
const only = process.env["SOLO"]?.split(",").filter(Boolean) ?? [];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const report = [];

async function run(mode) {
  const { width, height, ...rest } = MODES[mode];
  /** From 1024 px the action is at the top and the preview has its own column, so AN-8 and AN-10 are checked for that layout. */
  const wide = width >= 1024;
  /** The app only knows one API address; each mode and scenario has its own mock behind it. */
  const portOf = (scenario) => 28410 + Object.keys(MODES).indexOf(mode) * 10 + SCENARIOS.indexOf(scenario);
  const log = (id, detail) => { report.push({ mode, id, ...detail }); console.log(mode, id, JSON.stringify(detail)); };

  /** One scenario: its page, the taps given in DOne and the checks every screen gets. */
  const scene = async (id, scenario, path, body, { patch } = {}) => {
    if (only.length > 0 && !only.includes(id)) return;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: "reduce", timezoneId: "America/La_Paz", hasTouch: true, isMobile: true, ...rest });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-11-04T15:00:00.000Z"));
    const errors = []; const chats = []; let taps = 0;
    page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
    await context.route("https://wa.me/**", (route) => { chats.push(route.request().url()); return route.fulfill({ contentType: "text/html", body: "<title>WhatsApp</title>" }); });
    await page.route((url) => url.href.startsWith(API), async (route) => {
      const url = new URL(route.request().url());
      const local = (target) => target.href.replace(":28410", `:${portOf(scenario)}`);
      const own = await patch?.(route, url, local(url));
      if (own) return;
      return route.continue({ url: local(url) });
    });
    const api = trackApi(page, API);
    const ready = () => waitForScreenReady(page, api);
    const tap = async (target) => { taps += 1; await (typeof target === "string" ? page.getByTestId(target) : target).click(); };
    const top = async (target) => Math.round((await (typeof target === "string" ? page.getByTestId(target) : target).first().boundingBox())?.y ?? -1);
    /** Axe, overflow and raw keys on what is on screen, plus its picture. */
    const look = async (name, { shot = true } = {}) => {
      await ready();
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 0, `${name}: overflows ${over}px`);
      const text = await page.evaluate(() => document.body.innerText);
      assert.deepEqual(text.match(/\b(?:guests|host|hostCelebration|hostMessages|welcome)(?:\.[a-zA-Z]+){1,}\b/g), null, `${name}: raw keys`);
      const axe = await new AxeBuilder({ page }).exclude("iframe").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      assert.deepEqual(axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 200)}`), [], `${name}: axe`);
      if (shot) await page.screenshot({ path: `${out}/${name}--${mode}.png` });
    };
    try {
      await page.goto((path.startsWith("http") ? "" : APP) + path, { waitUntil: "domcontentloaded" });
      await ready();
      const detail = await body({ page, tap, top, look, ready, chats, taps: () => taps });
      assert.deepEqual(errors, [], "page errors");
      log(id, { ok: true, taps, ...detail });
    } catch (error) {
      log(id, { ok: false, error: String(error.message ?? error).slice(0, 600) });
      await page.screenshot({ path: `${out}/FALLA-${id}--${mode}.png` }).catch(() => undefined);
    }
    await context.close();
  };
  const c = C;
  const celebration = (change) => async (route, url, address) => {
    if (route.request().method() !== "GET" || !/^\/celebrations(\/[0-9a-f-]{36})?$/.test(url.pathname)) return false;
    const response = await route.fetch({ url: address }); const body = await response.json();
    await route.fulfill({ response, json: body.items ? { ...body, items: body.items.map((item) => ({ ...item, ...change })) } : { ...body, ...change } });
    return true;
  };

  await Promise.all([
    scene("AN-5", "pegar", `/invitados/importar${c}`, async ({ page, tap, look }) => {
      await look("an5-1-pegar");
      const names = Array.from({ length: 48 }, (_, n) => `Persona ${String.fromCharCode(65 + (n % 26))}${n > 25 ? "bis" : ""} ${71230000 + n}`);
      await page.getByTestId("paste-input").fill(["Marta Quispe", "72345678 Luis Mamani", ...names].join("\n"));
      await tap("review-list");
      await page.getByTestId("paste-review").waitFor();
      await look("an5-2-revisar");
      await page.getByTestId("fix-1").fill("Marta Quispe 73456789");
      await page.getByTestId("fix-1").blur();
      await page.getByTestId("fix-1").waitFor({ state: "detached" });
      await tap("save-list");
      await page.getByTestId("paste-saved").waitFor();
      assert.match(await page.getByTestId("paste-saved").innerText(), /50/);
      await look("an5-3-guardado");
      return { note: "50 personas, 1 campo + 1 corrección" };
    }),
    scene("AN-5-falla", "falla", `/invitados/importar${c}`, async ({ page, tap, look }) => {
      const people = Array.from({ length: 50 }, (_, n) => `Persona ${String.fromCharCode(65 + (n % 26))}${n > 25 ? "bis" : ""} ${71230000 + n}`);
      await page.getByTestId("paste-input").fill([...people, "Marta", "Rosa", "Juan 712", "Beto", "Eli"].join("\n"));
      await tap("review-list");
      await page.getByTestId("paste-review").waitFor();
      /** Reviewed to the last row, saved, and the notice must be whole on screen without moving, above the button. */
      const seen = async (id) => {
        await page.getByTestId("paste-ready").getByRole("listitem").last().evaluate((node) => node.scrollIntoView({ block: "end" }));
        await tap("save-list");
        await page.getByTestId(id).waitFor();
        await page.waitForFunction(() => document.querySelector('[data-testid="save-list"]')?.getAttribute("aria-busy") !== "true");
        const box = await page.getByTestId(id).boundingBox(); const button = await page.getByTestId("save-list").boundingBox();
        if (!wide) assert.ok(box && button && box.y >= 0 && box.y + box.height <= button.y, `${id}: ${JSON.stringify(box)} button ${button?.y}`);
        await look(`an5-falla-${id}`);
        return [Math.round(box.y), Math.round(box.y + box.height)];
      };
      const failed = await seen("paste-failed");
      const unverified = await seen("paste-unverified");
      return { failed, unverified };
    }, {
      patch: async (route, url) => {
        const importing = route.request().method() === "POST" && url.pathname.endsWith("/guests/import");
        if (importing) route.request().frame().page().failing = true;
        if (!importing && !(route.request().frame().page().failing && url.pathname.endsWith("/guest-list"))) return false;
        await route.fulfill({ status: 503, contentType: "application/problem+json", headers: { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" }, body: JSON.stringify({ type: "about:blank", title: "down", status: 503 }) });
        return true;
      }
    }),
    scene("V4-b", "demo", `/invitados/importar${c}`, async ({ page, tap, look }) => {
      await tap("use-csv");
      await page.getByTestId("csv-input").fill("name,email,phone,locale,allowedCompanions\nCarla Rojas,,77377232,es-BO,1");
      const [request] = await Promise.all([page.waitForRequest((r) => r.url().endsWith("/guests/import")), tap("run-import")]);
      assert.match(request.postDataJSON().csv, /\+59177377232/);
      await page.getByTestId("import-summary").waitFor();
      await look("v4b-csv");
      return {};
    }),
    scene("AN-7", "cola", `/invitados${c}`, async ({ page, tap, look, chats, taps }) => {
      const back = () => page.evaluate(() => { for (const state of ["hidden", "visible"]) { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state }); document.dispatchEvent(new Event("visibilitychange")); } });
      const next = async (count) => { for (let waited = 0; chats.length < count && waited < 200; waited += 1) await page.waitForTimeout(25); assert.equal(chats.length, count); await back(); for (const tab of page.context().pages().slice(1)) await tab.close(); };
      await tap("invite");
      await tap("whatsapp-queue-invite");
      await page.getByTestId("whatsapp-queue-picker-confirmed").waitFor();
      await tap("whatsapp-queue-picker-open");
      await next(1);
      await page.getByTestId("whatsapp-queue-next").waitFor();
      await look("an7-cola");
      for (let person = 2; person <= 50; person += 1) { await tap("whatsapp-queue-next"); await next(person); }
      const opened = taps();
      await tap("whatsapp-queue-next");
      await page.getByTestId("whatsapp-queue-done").waitFor();
      assert.equal(new Set(chats.map((url) => new URL(url).pathname)).size, 50);
      return { people: 50, tapsToOpenAll: opened };
    }),
    scene("AN-8", "demo", "/onboarding/1", async ({ page, tap, top, look, taps }) => {
      await tap(page.getByRole("radio").first()); await tap("onboarding-next");
      await page.getByTestId("onboarding-date").waitFor();
      const [bride, groom] = [page.getByRole("textbox").nth(0), page.getByRole("textbox").nth(1)];
      await look("an8-paso-2");
      const y = await top(bride); const dock = await top("onboarding-next");
      assert.ok(y + 50 < (wide ? height : dock), `first field at ${y}, button at ${dock}`);
      assert.equal(await page.getByTestId("preview-mobile").count(), wide ? 1 : 0);
      assert.match(await page.getByTestId("onboarding-time").innerText(), /^7:00 (p\.\s?m\.|PM)/u);
      await bride.fill("Ana"); await groom.fill("Luis"); await page.getByTestId("onboarding-venue-name").fill("Salón Las Palmas");
      await tap("onboarding-date"); await tap("calendar-next-month"); await tap("calendar-day-2026-12-19");
      await tap("onboarding-next");
      await tap("onboarding-create");
      await page.getByTestId("onboarding-style").waitFor();
      return { firstFieldTop: y, buttonTop: dock, tapsToCreate: taps() + 1 /* «Crear» in Mis celebraciones, where the inventory starts counting */ };
    }, {
      patch: async (route, url, address) => {
        if (route.request().method() !== "POST" || url.pathname !== "/celebrations") return false;
        assert.equal(route.request().postDataJSON().content.eventDate, "2026-12-19T19:00");
        const response = await route.fetch({ url: `${address}/${CID}`, method: "GET", postData: undefined });
        await route.fulfill({ response, status: 201 });
        return true;
      }
    }),
    scene("AN-16-crear", "demo", `/onboarding/listo${c}`, async ({ page, look }) => {
      await page.getByTestId("onboarding-style").waitFor();
      await look("an16-creada");
      assert.equal(await page.getByTestId("onboarding-customize").count(), 0);
      return {};
    }, { patch: celebration({ status: "DRAFT", publishedAt: null }) }),
    ...[["publicada", "PUBLISHED", "first-guest-whatsapp"], ["borrador", "DRAFT", "first-guest-publish"]].map(([name, status, expected]) => scene(`AN-16-${name}`, "nuevo", `/invitados/nuevo${c}`, async ({ page, tap, look, ready }) => {
      await page.getByTestId("guest-name").fill("Luz Mamani"); await page.getByTestId("guest-phone").fill("71234567");
      await tap("save-guest");
      await page.getByTestId("first-guest").waitFor();
      await page.getByTestId(expected).waitFor();
      await look(`an16-primero-${name}`);
      if (name === "publicada") { await tap(expected); await page.getByTestId("guest-whatsapp-picker-confirmed").waitFor(); await ready(); }
      return {};
    }, {
      // Each run is a new celebration with nobody in it, whatever the others saved on the same mock.
      patch: async (route, url, address) => {
        if (route.request().method() === "GET" && url.pathname.endsWith("/guest-list")) { await route.fulfill({ status: 200, headers: { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" }, json: { items: [], total: 0, limit: 1, offset: 0, freshness: { updatedAt: null, stale: false, pendingEvents: 0, oldestPendingAt: null } } }); return true; }
        return celebration({ status })(route, url, address);
      }
    })),
    scene("AN-10", "demo", `/templates${c}`, async ({ page, tap, top, look }) => {
      if (wide) {
        const second = page.getByRole("radio", { name: "Minimalista" }); await second.waitFor();
        const y = await top(second); assert.ok(y > 0 && y + 44 < height, "the styles are in sight");
        await look("an10-estilos"); await tap(second); await page.getByTestId("apply-template").waitFor();
        return { stylesTop: y };
      }
      await page.getByTestId("template-strip").waitFor();
      const y = await top("template-strip"); const preview = await top("preview-mobile");
      await look("an10-estilos");
      const box = await page.getByTestId("template-strip").boundingBox();
      assert.ok(box && box.y + box.height < height - 80, "the whole row is in sight");
      await tap(page.getByTestId("template-strip").getByRole("radio").nth(1));
      await page.getByTestId("apply-template").waitFor();
      return { stripTop: y, previewTop: preview };
    }),
    scene("AN-11", "demo", `/configuracion${c}`, async ({ page, tap, look }) => {
      await tap("more-settings");
      await page.getByTestId("team-soon").evaluate((node) => node.scrollIntoView({ block: "center" }));
      await look("an11-equipo");
      assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /UUID|4c3b2a19/i);
      return {};
    }, { patch: celebration({ collaborators: [{ userId: "4c3b2a19-8d7e-4f6a-9b5c-2d1e0f9a8b7c", role: "CO_HOST" }] }) }),
    scene("AN-14-respuestas", "vacia", `/rsvp/reporte${c}`, async ({ page, look }) => {
      await page.getByTestId("report-add-guest").or(page.getByTestId("report-invite")).waitFor();
      assert.equal(await page.getByTestId("export-csv").count(), 0);
      await look("an14-respuestas");
      return {};
    }),
    scene("AN-14-bandeja", "vacia", `/notificaciones${c}`, async ({ page, look }) => {
      await page.getByTestId("unread-count").waitFor();
      assert.equal(await page.getByTestId("mark-all").count(), 0);
      await look("an14-bandeja");
      return {};
    }),
    scene("AN-15", "demo", `${ANON}/bienvenida`, async ({ page, look }) => {
      const pager = page.getByTestId("welcome-pager");
      await look("an15-bienvenida");
      for (let press = 0; press < 6 && !(await pager.evaluate((node) => node === document.activeElement)); press += 1) await page.keyboard.press("Tab");
      assert.ok(await pager.evaluate((node) => node === document.activeElement), "Tab reaches the pages");
      await page.screenshot({ path: `${out}/an15-foco--${mode}.png` });
      for (let n = 2; n <= 5; n += 1) { await page.keyboard.press("ArrowRight"); await page.getByLabel(new RegExp(` ${n} (de|of) 5`)).first().waitFor(); }
      await page.waitForFunction(() => { const node = document.querySelector('[data-testid="welcome-pager"]'); return Math.abs(node.scrollLeft - 4 * node.clientWidth) < 2; });
      await look("an15-ultima", { shot: false });
      return { pages: 5 };
    })
  ]);
}
const modes = process.argv[3] ? [process.argv[3]] : Object.keys(MODES);
for (const mode of modes) await run(mode);
await browser.close();
writeFileSync(`${out}/resultado.json`, `${JSON.stringify(report, null, 1)}\n`);
process.exitCode = report.every((entry) => entry.ok) ? 0 : 1;
