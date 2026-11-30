/**
 * M1 · Evidencia visual: la misma pantalla (Inicio) con la API sana y con la lectura de la celebración colgada, a 390×844 y 1280×800,
 * claro y oscuro. Contra la exportación web de producción y el contract mock (ver measure-host.mjs).
 *   node scripts/perf/capture-states.mjs <base-url> <prefijo-de-salida> [colgado-esperar-ms]
 */
import { chromium } from "playwright";

const [base = "http://localhost:8091", prefix = "m1", hungWait = "35000"] = process.argv.slice(2);
const C = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
const TOKEN = `${b64({ alg: "none" })}.${b64({ sub: "u-host", roles: ["HOST", "ADMIN", "PROVIDER"], organizationIds: ["o-1"], email_verified: true, exp: 4102444800 })}.x`;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

async function shot(name, viewport, colorScheme, hung) {
  const context = await browser.newContext({ viewport, colorScheme, locale: "es-BO", deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
    if (hung && path.startsWith(`/celebrations/${C}`)) return;
    if (path === "/identity/auth/refresh") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: TOKEN, expiresIn: 3600 }) });
    await route.continue();
  });
  await page.goto(`${base}/inicio?c=${C}`);
  await page.waitForTimeout(hung ? Number(hungWait) : 3000);
  await page.screenshot({ path: `${prefix}-${name}.png` });
  await context.close();
}

const jobs = [];
for (const [vw, viewport] of [["390", { width: 390, height: 844 }], ["1280", { width: 1280, height: 800 }]]) {
  for (const scheme of ["light", "dark"]) {
    jobs.push(shot(`inicio-${vw}-${scheme}`, viewport, scheme, false));
    jobs.push(shot(`colgado-${vw}-${scheme}`, viewport, scheme, true));
  }
}
await Promise.all(jobs);
await browser.close();
