// Search of places switched off in the backend (GET /providers/geo/map-config → searchEnabled:false): the venue field has no «Buscar» button, Enter does not search,
// the map picker hides its search and `GET /providers/geo/search` is never requested (it answers 503 and used to leave an error in the console).
// Real Chrome, the app served by Expo (web), the REAL provider-catalog service for /providers/geo/* (PostgreSQL 16, production migrations, search off as in a
// deployment without GEOCODING_ENABLED); the rest of the gateway (celebration, identity) is the contract mock. Also the control: with the search ON
// (the answer of map-config and of the search are stubbed in the browser, said so in the output) the button is there and searches only when pressed.
//   APP=http://127.0.0.1:8310 CELEBRATION=<id> OUT=<folder> CHROMIUM_PATH=<chrome> node apps/universal/scripts/live/place-search-off.mjs
// Prints one JSON line per check and exits with code 1 if any fails. Synthetic data; no secrets.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const APP = process.env.APP ?? "http://127.0.0.1:8310";
const CELEBRATION = process.env.CELEBRATION ?? "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const OUT = process.env.OUT ?? "place-search-off-evidence";
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push(Boolean(ok)); process.stdout.write(`${JSON.stringify({ name, ok: Boolean(ok), detail })}\n`); };

const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ["--no-sandbox"] });
const SEARCH_URL = /\/providers\/geo\/search/;
const open = async (width, { searchOn }) => {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 800 : 900 }, locale: "es-BO", deviceScaleFactor: 1 });
  const page = await context.newPage();
  const seen = { searches: [], errors: [], failed503: [] };
  page.on("request", (request) => { if (SEARCH_URL.test(request.url()) && request.method() === "GET") seen.searches.push(request.url()); });
  page.on("console", (message) => { if (message.type() === "error") seen.errors.push(message.text()); });
  page.on("pageerror", (error) => seen.errors.push(String(error)));
  page.on("response", (response) => { if (response.status() === 503) seen.failed503.push(response.url()); });
  if (searchOn) {
    const answer = (body) => (route) => {
      const cors = { "access-control-allow-origin": new URL(APP).origin, "access-control-allow-credentials": "true", "access-control-allow-headers": route.request().headers()["access-control-request-headers"] ?? "*" };
      return route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers: cors }) : route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    };
    await page.route(/\/providers\/geo\/map-config/, answer({ tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: "© OpenStreetMap contributors", maxZoom: 19, searchEnabled: true }));
    await page.route(SEARCH_URL, answer({ items: [{ id: "node/7", name: "Floresta", label: "Floresta, Santa Cruz, Bolivia", lat: -17.8, lng: -63.2, osmType: "node", osmId: 7 }], attribution: "© OpenStreetMap contributors" }));
  }
  await page.goto(`${APP}/editor/general?c=${CELEBRATION}`, { waitUntil: "networkidle" });
  await page.getByTestId("field-venue-name").waitFor({ timeout: 60_000 });
  return { context, page, seen };
};

try {
  for (const width of [360, 1280]) {
    const label = `${width}px`;
    const { context, page, seen } = await open(width, { searchOn: false });
    const config = await page.evaluate(async (app) => (await fetch(`${new URL(app).origin.replace(/:\d+$/, "")}:28301/providers/geo/map-config`)).json(), APP);
    check(`${label}: the real service says searchEnabled:false`, config.searchEnabled === false, JSON.stringify(config));
    await page.waitForTimeout(500);
    check(`${label}: the venue field is there and has no «Buscar» button`, (await page.getByTestId("field-venue-name").count()) === 1 && (await page.getByTestId("field-venue-search").count()) === 0 && (await page.getByRole("button", { name: "Buscar", exact: true }).count()) === 0);
    const field = page.getByTestId("field-venue-name");
    await field.fill("Salón Las Palmas");
    await field.press("Enter");
    await page.waitForTimeout(500);
    check(`${label}: Enter does not search: no request to /providers/geo/search`, seen.searches.length === 0, JSON.stringify(seen.searches));
    check(`${label}: no 503 in the network and no error in the console`, seen.failed503.length === 0 && seen.errors.length === 0, JSON.stringify({ failed503: seen.failed503, errors: seen.errors }));
    check(`${label}: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await field.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: `${OUT}/${label}-sin-buscar.png` });
    await page.getByTestId("field-venue-map").click();
    await page.getByTestId("map-picker").waitFor();
    check(`${label}: the map picker keeps the map and «Usar este punto» and hides its search`, (await page.getByTestId("map-canvas").count()) === 1 && (await page.getByTestId("map-use").count()) === 1 && (await page.getByTestId("map-search").count()) === 0 && (await page.getByTestId("map-search-go").count()) === 0);
    check(`${label}: still no request to the search and no error`, seen.searches.length === 0 && seen.errors.length === 0, JSON.stringify(seen.errors));
    await page.screenshot({ path: `${OUT}/${label}-selector-mapa.png` });
    await context.close();
  }
  {
    const { context, page, seen } = await open(1280, { searchOn: true });
    check("control (search ON, answers stubbed in the browser): «Buscar» is there and nothing is requested while typing", (await page.getByTestId("field-venue-search").count()) === 1 && seen.searches.length === 0);
    await page.getByTestId("field-venue-name").fill("floresta");
    await page.waitForTimeout(300);
    check("control: typing does not search", seen.searches.length === 0);
    await page.getByTestId("field-venue-search").click();
    await page.getByRole("button", { name: "Floresta, Santa Cruz, Bolivia" }).waitFor();
    check("control: pressing «Buscar» searches once and shows the result", seen.searches.length === 1, String(seen.searches.length));
    await page.getByTestId("field-venue-name").evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: `${OUT}/control-busqueda-encendida.png` });
    await context.close();
  }
} finally {
  await browser.close();
}
const failed = results.filter((ok) => !ok).length;
process.stdout.write(`${JSON.stringify({ checks: results.length, failed })}\n`);
process.exit(failed ? 1 : 0);
