import { expect, test } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// Geometry gate (no pixels) of the host guest list (L8, UX 4; AN-1 decided the layout, V102): on a phone the search and the group filter share one
// row and the totals are the answer filter, so the first guests show whole above the sticky action bar.
//   CHROMIUM_PATH=... yarn workspace @rsvp/universal exec playwright test --project=gestion-layout
test.use({ locale: "es-BO" });
test.setTimeout(120_000);

for (const [width, height, people] of [[360, 780, 2], [390, 844, 3]] as const) {
  test(`/invitados ${width}x${height}: search and group share one row, and ${people} guests are whole above the bar`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/invitados?c=${MOCK_CELEBRATION_ID}`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("guest-totals").waitFor({ timeout: 90_000 });
    const search = (await page.getByTestId("guest-search").boundingBox())!;
    const group = (await page.getByTestId("group-filter").boundingBox())!;
    expect(Math.abs(search.y + search.height / 2 - (group.y + group.height / 2))).toBeLessThan(2);
    expect(search.x + search.width).toBeLessThanOrEqual(group.x);
    expect(group.x + group.width).toBeLessThanOrEqual(width);
    expect(search.width).toBeGreaterThan(160);
    expect(group.width).toBeGreaterThan(90);
    const totals = (await page.getByTestId("guest-totals").boundingBox())!;
    expect(totals.x + totals.width).toBeLessThanOrEqual(width);
    const bar = (await page.getByTestId("screen-sticky-actions").boundingBox())!;
    const last = (await page.getByRole("listitem").nth(people - 1).boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
  });
}
