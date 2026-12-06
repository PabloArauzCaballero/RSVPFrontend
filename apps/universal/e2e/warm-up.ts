import { chromium, type FullConfig } from "@playwright/test";
import { LANDMARK } from "./screen-ready.mjs";

/** The cold Metro bundle can take minutes on a fresh `expo start --clear`, like the servers' own `timeout` in playwright.config.ts. */
const BUNDLE_TIMEOUT = 240_000;

/**
 * V96: builds the web bundle of every Expo server once, before the first test, by opening the app until it draws something. Without it
 * the first screen of a run paid the cold compile inside its own 30 s and failed in 2 of 3 runs. Waits for the app, never for a fixed time.
 */
export default async function warmUp(config: FullConfig): Promise<void> {
  const origins = [...new Set(config.projects.map((project) => project.use.baseURL).filter((url): url is string => Boolean(url)))];
  const executablePath = process.env["CHROMIUM_PATH"];
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    for (const origin of origins) {
      const page = await browser.newPage();
      await page.goto(origin, { waitUntil: "commit", timeout: BUNDLE_TIMEOUT });
      await page.locator(LANDMARK).first().waitFor({ state: "visible", timeout: BUNDLE_TIMEOUT });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
