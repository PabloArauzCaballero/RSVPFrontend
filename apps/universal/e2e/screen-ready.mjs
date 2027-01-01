// V96 (catálogo, «Pruebas intermitentes»): the visual gate opened each screen with `page.goto(…, { waitUntil: "networkidle" })`. That waits for
// 500 ms without any request, so it depends on time and on everything the page loads (the Metro bundle on a cold start, fonts, images), not on
// the screen: in 2 of 3 runs the first screen passed 30 s while the bundle was still compiling. The gate now waits for what a person waits
// for: the screen is drawn, the API answered everything it was asked and nothing on the screen says «loading». The cold bundle is built once,
// before the first test (`e2e/warm-up.ts`), so it no longer eats the first screen's time.
// Plain JavaScript so the specs (TypeScript, through Playwright) and the evidence scripts (Node) share one definition.

/** The app answers in one of these: a screen (`main`), a failure it explains (`alert`) or a state it announces (`status`). */
export const LANDMARK = "[role=main], [role=alert], [role=status]";
/** Something still loading: a skeleton or a screen still downloading its code (`aria-busy`), or a spinner with no value (indeterminate `progressbar`). */
export const LOADING = "[aria-busy=true], [role=progressbar]:not([aria-valuenow])";
/** One screen, with the bundle already built. */
export const READY_TIMEOUT = 25_000;

/**
 * Follows the requests the page sends to the API. Attach it before `page.goto`.
 * @param {import("@playwright/test").Page} page
 * @param {string} apiOrigin origin of the API the app was built against, e.g. http://localhost:28300
 * @returns {{ sent: () => number, pending: () => number, idle: () => Promise<void> }}
 */
export function trackApi(page, apiOrigin) {
  const inFlight = new Set();
  /** @type {(() => void)[]} */
  let waiting = [];
  page.on("request", (request) => { if (request.url().startsWith(apiOrigin)) inFlight.add(request); });
  const done = (request) => {
    if (!inFlight.delete(request) || inFlight.size > 0) return;
    for (const resolve of waiting) resolve();
    waiting = [];
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);
  let sent = 0;
  page.on("request", (request) => { if (request.url().startsWith(apiOrigin)) sent += 1; });
  return {
    sent: () => sent,
    pending: () => inFlight.size,
    idle: () => (inFlight.size === 0 ? Promise.resolve() : new Promise((resolve) => { waiting.push(resolve); }))
  };
}

/** Rejects with `message` when `ms` pass first: a deadline, not a pause (it never delays a promise that settles). */
function within(promise, ms, message) {
  let timer;
  const deadline = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

/**
 * Waits until the screen can be looked at: drawn, no API request in flight and no skeleton or spinner, at the same moment, with its fonts
 * and images loaded. Every step waits for a state of the page; none waits a fixed time.
 * @param {import("@playwright/test").Page} page
 * @param {{ sent: () => number, pending: () => number, idle: () => Promise<void> }} api from `trackApi`
 * @param {number} [timeout]
 */
export async function waitForScreenReady(page, api, timeout = READY_TIMEOUT) {
  const end = Date.now() + timeout;
  const left = () => Math.max(1, end - Date.now());
  // 1. The app mounted. Before it, «no skeleton» is trivially true on an empty page.
  await page.locator(LANDMARK).first().waitFor({ state: "visible", timeout: left() });
  // 2. Settled. A query that starts when another one answers, or a retry after a failure (its skeleton stays during the backoff), makes the
  //    check fail and the loop waits for that new state to end: it stops on a stable screen, never on a gap between two requests.
  for (;;) {
    await within(api.idle(), left(), `screen not ready after ${timeout} ms: ${api.pending()} API requests still in flight`);
    await page.waitForFunction((selector) => document.querySelectorAll(selector).length === 0, LOADING, { timeout: left() });
    if (api.pending() !== 0 || (await page.locator(LOADING).count()) !== 0) continue;
    // Still settled two frames later: a request or a skeleton that the last answer starts (React effects run after paint) shows up here.
    const before = api.sent();
    await page.evaluate(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); }));
    if (api.sent() === before && api.pending() === 0 && (await page.locator(LOADING).count()) === 0) break;
  }
  await page.locator(LANDMARK).first().waitFor({ state: "visible", timeout: left() });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => Array.from(document.images).every((image) => image.complete), null, { timeout: left() });
}

/**
 * Opens `path` and waits for the screen (`waitForScreenReady`). Replaces `page.goto(path, { waitUntil: "networkidle" })`.
 * @param {import("@playwright/test").Page} page
 * @param {string} path
 * @param {string} apiOrigin
 */
export async function openScreen(page, path, apiOrigin) {
  const api = trackApi(page, apiOrigin);
  await page.goto(path, { waitUntil: "commit", timeout: READY_TIMEOUT });
  await waitForScreenReady(page, api);
  return api;
}
