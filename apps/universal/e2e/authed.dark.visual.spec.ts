import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { VISUAL_NOW } from "./clock";
import { openScreen } from "./screen-ready.mjs";
import { DARK_AUTHED_SCREENS, DARK_WIDTHS, VISUAL_API, VISUAL_CONTEXT } from "./screens";

// es-BO and La Paz on every run, whatever the machine (V44).
test.use(VISUAL_CONTEXT);

// Dark scheme of the visual gate (authed session): a subset of routes at phone and desktop width. The scheme comes from the system
// (`colorScheme: dark`), the way a person with a dark device meets the app. Baselines are machine output until a person reviews them in the PR.
for (const screen of DARK_AUTHED_SCREENS) {
  for (const width of DARK_WIDTHS) {
    test(`${screen.name} dark ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
      await page.clock.setFixedTime(VISUAL_NOW);
      // V96: waits for the screen (drawn, every API request answered, no skeleton or spinner, fonts and images loaded), not for 500 ms of silence.
      await openScreen(page, screen.path, VISUAL_API);
      expect(await page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe("dark");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await expect(page).toHaveScreenshot(`${screen.name}-dark-${width}.png`);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const blocking = violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
      expect(blocking.map((violation) => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
    });
  }
}
