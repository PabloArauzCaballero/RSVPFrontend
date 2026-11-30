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
