import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// Geometry gate (no pixels) of the invitation editor on web (V1, 29-11): the stage and the side panel must never paint over each other,
// and the panel must be reachable by scrolling, at phone, tablet and desktop widths. The design comes from a contract fixture.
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
  test(`/diseno ${width}x${height}: stage and panel do not overlap and the panel can be reached`, async ({ page }) => {
    await open(page, width, height);
    const stage = (await page.locator(".de-stage").boundingBox())!;
    const panel = (await page.locator(".de-panel").boundingBox())!;
    const side = (await page.locator(".de-side").boundingBox())!;
    // The stage holds its content: it is not squeezed to its header while the canvas spills out of it.
    const stageContent = await page.locator(".de-stage").evaluate((node) => node.scrollHeight);
    expect(stage.height).toBeGreaterThanOrEqual(stageContent - 1);
    expect(stage.height).toBeGreaterThan(150);
    if (width <= 960) {
      expect(stage.y + stage.height).toBeLessThanOrEqual(panel.y + 1);
      expect(side.y + side.height).toBeLessThanOrEqual(stage.y + 1);
    } else {
      expect(stage.x + stage.width).toBeLessThanOrEqual(panel.x + 1);
      expect(side.x + side.width).toBeLessThanOrEqual(stage.x + 1);
    }
    // Reachable: the page body does not scroll in the app, so the editor scrolls inside itself.
    const scroller = page.getByTestId("design-editor-scroll");
    if (width <= 960) {
      expect(await scroller.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeGreaterThan(0);
      await scroller.evaluate((node) => { node.scrollTop = node.scrollHeight; });
      expect(await scroller.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    }
    await page.locator(".de-panel").scrollIntoViewIfNeeded();
    const after = (await page.locator(".de-panel").boundingBox())!;
    expect(after.y).toBeLessThan(height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
