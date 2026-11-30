import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// Geometry gate (no pixels) of the invitation editor on web (V1, 29-11; M4, 30-11): the invitation and the tools must never paint over
// each other and must share one screen (no page scroll), at phone, tablet and desktop widths. The design comes from a contract fixture.
//   CHROMIUM_PATH=... yarn workspace @rsvp/universal exec playwright test --project=diseno-layout
const DOCUMENT = JSON.parse(readFileSync(join(__dirname, "fixtures", "design-document.json"), "utf8")) as unknown;
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: MOCK_CELEBRATION_ID, name: "Mi invitación", draftVersion: 1, publishedVersion: null, hasUnpublishedChanges: false, document: DOCUMENT, createdAt: "2026-11-29T00:00:00Z", updatedAt: "2026-11-29T00:00:00Z" };
test.use({ locale: "es-BO" });
test.setTimeout(120_000);

async function open(page: Page, width: number, height: number): Promise<void> {
  await page.route("**/media/**", (route) => {
    const url = route.request().url();
    if (/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } });
    return /design/.test(url) ? route.fulfill({ json: record }) : route.continue();
  });
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto(`/diseno?c=${MOCK_CELEBRATION_ID}`, { waitUntil: "networkidle" });
  await expect(page.locator(".de-stage")).toBeVisible({ timeout: 30_000 });
}

for (const [width, height] of [[360, 780], [390, 844], [768, 1024], [1280, 800]] as const) {
  test(`/diseno ${width}x${height}: the invitation and the tools share the screen, never overlap and need no page scroll`, async ({ page }) => {
    await open(page, width, height);
    const narrow = width <= 960;
    // On a phone the tool sheet starts folded: open one tool, as a host does, so the sheet is measured open.
    if (narrow) await page.getByRole("tab", { name: "Colores" }).click();
    const stage = (await page.locator(".de-stage").boundingBox())!;
    const tools = (await page.locator(".de-toolpanel").boundingBox())!;
    const live = (await page.getByTestId("live-preview").boundingBox())!;
    expect(stage.height).toBeGreaterThan(150);
    if (narrow) expect(stage.y + stage.height).toBeLessThanOrEqual(tools.y + 1);
    else expect(stage.x + stage.width).toBeLessThanOrEqual(tools.x + 1);
    // The whole invitation is on screen while a tool is open, and the tools end inside the screen: nothing to scroll to.
    expect(live.y).toBeGreaterThanOrEqual(0);
    expect(live.y + live.height).toBeLessThanOrEqual(height + 1);
    expect(tools.y + tools.height).toBeLessThanOrEqual(height + 1);
    const scroller = page.getByTestId("design-editor-scroll");
    expect(await scroller.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
    // The open tool's own controls scroll inside the sheet and the colour picker can be reached there.
    if (!narrow) await page.getByRole("tab", { name: "Colores" }).click();
    const picker = page.getByRole("group", { name: "Modo claro" }).getByLabel("Acento");
    await picker.scrollIntoViewIfNeeded();
    const box = (await picker.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

// M6 (30-11): the editor as the app's web view shows it on an iPhone. The page loads with the app's explicit signal (the script the
// app injects before the page loads) and the web view's bridge, at the web view's real free area: 390×620 (between the app's header
// and its tab bar) and 375×560 (iPhone SE). Touch, light and dark.
async function openInApp(page: Page, scheme: "light" | "dark", design: "none" | "saved" = "saved"): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>)["ReactNativeWebView"] = { postMessage: () => undefined };
    (window as unknown as Record<string, unknown>)["__RSVP_EMBEDDED__"] = "app";
  });
  await page.route("**/media/**", (route) => {
    const url = route.request().url();
    if (/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } });
    if (/design/.test(url)) return design === "saved" ? route.fulfill({ json: record }) : route.fulfill({ status: 404, json: { type: "about:blank", title: "Not found", status: 404 } });
    return route.continue();
  });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  await page.goto(`/diseno?c=${MOCK_CELEBRATION_ID}`, { waitUntil: "networkidle" });
}

/** Every visible control inside the screen is at least 44×44 (a finger, not a cursor). */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll("button, select, input:not([type=checkbox]):not([type=radio]), a, [role=tab], [role=radio]")]
    .filter((node) => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight && getComputedStyle(node).visibility !== "hidden" && (box.width < 43.5 || box.height < 43.5); })
    .map((node) => (node.getAttribute("aria-label") ?? node.textContent ?? "").trim().slice(0, 30)));
}

for (const [width, height] of [[390, 620], [375, 560]] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`M6 · en la app ${width}x${height} ${scheme}`, () => {
      test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

      test("no web frame, a one-line bar, the invitation big, seven tools with their names, every target 44 pt", async ({ page }) => {
        await openInApp(page, scheme);
        await expect(page.locator(".de-stage")).toBeVisible({ timeout: 30_000 });
        await expect(page.getByTestId("persistent-shell")).toHaveCount(0);
        await expect(page.getByTestId("design-back")).toHaveCount(0);
        const bar = (await page.getByRole("banner").boundingBox())!;
        expect(bar.height).toBeLessThanOrEqual(56);
        const live = (await page.getByTestId("live-preview").boundingBox())!;
        expect(live.height / height).toBeGreaterThanOrEqual(0.7);
        const tabs = page.getByRole("tablist", { name: "Herramientas de diseño" }).getByRole("tab");
        await expect(tabs).toHaveText(["Plantilla", "Colores", "Letras", "Fotos", "Textos", "Secciones", "Estilo"]);
        for (const tab of await tabs.all()) {
          const box = (await tab.boundingBox())!;
          expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5); // all seven on screen, none behind a scroll
          expect(await tab.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true); // the whole name fits
        }
        expect(await smallTargets(page)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      });

      test("each tool opens in a sheet that covers at most half, the invitation stays whole above it, and the handle, a drag and Escape work", async ({ page }) => {
        await openInApp(page, scheme);
        await expect(page.locator(".de-stage")).toBeVisible({ timeout: 30_000 });
        for (const name of ["Plantilla", "Colores", "Letras", "Fotos", "Textos", "Secciones", "Estilo"]) {
          const tab = page.getByRole("tab", { name, exact: true });
          if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
          const sheet = (await page.locator(".de-sheet:not([hidden])").boundingBox())!;
          expect(sheet.height).toBeLessThanOrEqual(height / 2 + 1);
          const live = (await page.getByTestId("live-preview").boundingBox())!;
          expect(live.height).toBeGreaterThan(120);
          expect(live.y + live.height).toBeLessThanOrEqual(sheet.y + 1);
          expect(await smallTargets(page)).toEqual([]);
        }
        // The handle: a tap lowers the sheet, a drag down folds it.
        const sheet = page.locator(".de-sheet");
        const handle = page.getByRole("button", { name: /Cambiar el alto de la hoja/ });
        const tall = (await sheet.boundingBox())!.height;
        await handle.tap();
        await expect(sheet).toHaveAttribute("data-size", "low");
        expect((await sheet.boundingBox())!.height).toBeLessThan(tall);
        const grip = (await handle.boundingBox())!;
        await page.mouse.move(grip.x + grip.width / 2, grip.y + 10);
        await page.mouse.down();
        await page.mouse.move(grip.x + grip.width / 2, grip.y + 120, { steps: 6 });
        await page.mouse.up();
        await expect(sheet).toBeHidden();
        await expect(page.getByRole("tab", { name: "Estilo" })).toBeFocused();
        // «Publicar» from the bar: a named panel; Escape folds it.
        await page.getByTestId("open-publish").tap();
        await expect(page.getByRole("region", { name: "Publicar", exact: true })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
      });

      test("a change shows live, can be undone and is saved where the host sees it; typing keeps the field above the keyboard", async ({ page }) => {
        let saves = 0;
        await openInApp(page, scheme);
        // Registered after the general route, so it answers the draft saves (the last route registered is asked first).
        await page.route("**/media/designs/d-1/draft", (route) => { saves += 1; return route.fulfill({ json: { ...record, draftVersion: record.draftVersion + saves } }); });
        await expect(page.locator(".de-stage")).toBeVisible({ timeout: 30_000 });
        await page.getByRole("tab", { name: "Colores" }).tap();
        await page.getByRole("button", { name: /Salvia/ }).tap();
        const status = page.getByTestId("save-status");
        await expect(status).toContainText(/Guardado/, { timeout: 10_000 });
        expect(saves).toBeGreaterThan(0);
        const undo = page.getByRole("button", { name: "Deshacer" });
        await expect(undo).toBeEnabled();
        await undo.tap();
        await expect(page.getByRole("button", { name: /Marfil/ })).toHaveAttribute("aria-current", "true");
        // The keyboard: the visible height drops by ~290 pt; the field and its label stay inside what is visible, the tool bar steps aside.
        await page.getByRole("tab", { name: "Textos" }).tap();
        const field = page.locator(".de-tabpanel:not([hidden]) textarea").first();
        await field.tap();
        await page.setViewportSize({ width, height: height - 290 });
        await field.fill("Nos casamos");
        await expect(page.locator(".de-shell")).toHaveAttribute("data-keyboard", "true");
        await expect(page.getByRole("tablist", { name: "Herramientas de diseño" })).toBeHidden();
        const box = (await field.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(height - 290 + 1);
      });

      test("«Elige tu plantilla»: a card with a real thumbnail of this invitation per template, the choice and its action on the first screen", async ({ page }) => {
        await openInApp(page, scheme, "none");
        await expect(page.getByRole("heading", { name: "Elige tu plantilla" })).toBeVisible({ timeout: 30_000 });
        await expect(page.getByTestId("persistent-shell")).toHaveCount(0);
        const cards = page.getByTestId("picker-card");
        expect(await cards.count()).toBeGreaterThan(1);
        for (const card of await cards.all()) await expect(card.locator("iframe[aria-hidden='true'][tabindex='-1']")).toHaveCount(1);
        const chosen = page.getByRole("radio", { checked: true });
        const box = (await chosen.boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        const action = (await page.getByTestId("create-design").boundingBox())!;
        expect(action.y + action.height).toBeLessThanOrEqual(height);
        expect(action.height).toBeGreaterThanOrEqual(44);
        expect(await smallTargets(page)).toEqual([]);
        // Two per row on a phone.
        const [first, second] = await cards.all();
        expect(Math.abs((await first!.boundingBox())!.y - (await second!.boundingBox())!.y)).toBeLessThan(2);
      });
    });
  }
}
