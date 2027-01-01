import { expect, test, type Page } from "@playwright/test";
import { VISUAL_NOW } from "./clock";

// Geometry gate (no pixels, no baselines) of the short auth forms on web (MV-D1). On a phone the primary action lives in the bar fixed at the
// bottom edge, even when the form is shorter than the screen; from the wide layout it follows the fields. Anon session against the contract mock.
//   CHROMIUM_PATH=... yarn workspace @rsvp/universal exec playwright test --project=auth-geometry
const FORMS = [
  { name: "login", path: "/login", submit: "login-submit", lastField: "login-password" },
  { name: "recuperar", path: "/recuperar", submit: "recover-submit", lastField: "recover-email" }
] as const;
test.use({ locale: "es-BO" });
test.setTimeout(120_000); // the first page of a cold Metro bundle

async function open(page: Page, path: string, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.clock.setFixedTime(VISUAL_NOW);
  await page.goto(path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0, { timeout: 30_000 });
}

for (const form of FORMS) {
  // 360x844 leaves empty space under the short form; 360x520 (a phone with the keyboard up) leaves almost none.
  for (const height of [844, 520]) {
    test(`${form.name} 360x${height}: the bar sits on the bottom edge and holds the button`, async ({ page }) => {
      await open(page, form.path, 360, height);
      const bar = page.getByRole("group", { name: "Acciones" });
      const button = page.getByTestId(form.submit);
      await expect(bar).toBeVisible();
      const barBox = (await bar.boundingBox())!;
      const buttonBox = (await button.boundingBox())!;
      expect(Math.abs(barBox.y + barBox.height - height)).toBeLessThanOrEqual(1);
      expect(barBox.x).toBeLessThanOrEqual(1);
      expect(barBox.width).toBeGreaterThanOrEqual(358);
      expect(buttonBox.y).toBeGreaterThanOrEqual(barBox.y);
      expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(barBox.y + barBox.height);
      // The field above is never covered by the bar.
      const fieldBox = (await page.getByTestId(form.lastField).boundingBox())!;
      expect(fieldBox.y + fieldBox.height).toBeLessThanOrEqual(barBox.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }

  test(`${form.name} 1280: no bar, the button follows the field`, async ({ page }) => {
    await open(page, form.path, 1280, 900);
    await expect(page.getByRole("group", { name: "Acciones" })).toHaveCount(0);
    const fieldBox = (await page.getByTestId(form.lastField).boundingBox())!;
    const buttonBox = (await page.getByTestId(form.submit).boundingBox())!;
    expect(buttonBox.y).toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height);
    expect(buttonBox.y + buttonBox.height).toBeLessThan(900 - 48);
  });
}
