import { expect, test } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// Geometry gate (no pixels) of the host guest list (L8, UX 4, round 2): at phone width the status and group filters
// share one row, so the first guests show above the sticky action bar instead of two stacked selects pushing them below it.
//   CHROMIUM_PATH=... yarn workspace @rsvp/universal exec playwright test --project=gestion-layout
test.use({ locale: "es-BO" });
test.setTimeout(120_000);

for (const [width, height] of [[360, 780], [390, 844]] as const) {
  test(`/invitados ${width}x${height}: status and group filters share one row inside the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/invitados?c=${MOCK_CELEBRATION_ID}`, { waitUntil: "networkidle" });
    const status = (await page.getByTestId("status-filter").boundingBox())!;
    const group = (await page.getByTestId("group-filter").boundingBox())!;
    expect(Math.abs(status.y - group.y)).toBeLessThan(2);
    expect(status.x + status.width).toBeLessThanOrEqual(group.x);
    expect(group.x + group.width).toBeLessThanOrEqual(width);
    expect(status.width).toBeGreaterThan(100);
    expect(group.width).toBeGreaterThan(100);
  });
}
