import { expect, test, type Locator, type Page } from "@playwright/test";

// Geometry gate (no pixels) of «Escritas por anfitriones» (carril D): far down a long queue, what came of a touch («Deshacer» included) and why it
// failed are whole on the screen without scrolling. The queue is simulated with page.route; the rest is the contract mock.
//   CHROMIUM_PATH=... yarn workspace @rsvp/universal exec playwright test --project=cola-ideas
test.setTimeout(120_000);
const json = (body: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });
const entry = (n: number) => ({ key: `texto ${n}`, label: `Texto ${n}`, celebrations: 2, gifts: 2, status: "PENDING", giftIdeaCode: null, decidedAt: null });
const inactive = "Texto 25";

async function install(page: Page): Promise<{ failing: boolean }> {
  const world = { failing: false, waiting: Array.from({ length: 30 }, (_, n) => entry(n + 1)) };
  await page.route("**/gifts/admin/own-categories?*", (route) => route.fulfill(json({ items: world.waiting, total: world.waiting.length, withheld: 0 })));
  await page.route("**/gifts/admin/own-categories/decisions", (route) => {
    if (world.failing) return route.fulfill(json({ type: "about:blank", title: "down", status: 503, code: "DEPENDENCY_UNAVAILABLE" }, 503));
    const body = route.request().postDataJSON() as { key: string; decision: string; giftIdeaCode?: string };
    if (body.giftIdeaCode === "APAGADA") return route.fulfill(json({ type: "about:blank", title: "inactive", status: 409, code: "GIFT_IDEA_INACTIVE" }, 409));
    if (body.decision === "REOPENED") world.waiting = [...world.waiting, entry(Number(body.key.slice(6)))].sort((a, b) => Number(a.key.slice(6)) - Number(b.key.slice(6)));
    else world.waiting = world.waiting.filter((item) => item.key !== body.key);
    return route.fulfill(json({ ...entry(1), key: body.key, status: body.decision === "REOPENED" ? "PENDING" : body.decision }));
  });
  await page.route("**/providers/admin/gift-ideas", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const { names } = route.request().postDataJSON() as { names: Record<string, string> };
    if (names["es-BO"] === inactive) return route.fulfill(json({ type: "about:blank", title: "taken", status: 409, code: "GIFT_IDEA_NAME_TAKEN", details: { code: "APAGADA" } }, 409));
    return route.fulfill(json({ code: "NUEVA", names, categories: [], eventTypes: [], priceHintMinor: null, sortOrder: 90, active: true, version: 1, products: 0, updatedAt: "2026-12-25T10:00:00Z", updatedBy: null }, 201));
  });
  return world;
}

/** Whole inside the window and not under anything: its four corners belong to it. */
async function expectWholeInSight(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  // The notice enters with a short movement: it is measured once it is still.
  await expect.poll(() => target.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const corners = [[box.left + 12, box.top + 12], [box.right - 12, box.top + 12], [box.left + 12, box.bottom - 12], [box.right - 12, box.bottom - 12]] as const;
    return box.top >= 0 && box.left >= 0 && box.bottom <= window.innerHeight && box.right <= window.innerWidth && corners.every(([x, y]) => node.contains(document.elementFromPoint(x, y)));
  }), { message: "whole in sight, without scrolling" }).toBe(true);
}

for (const [width, height, colorScheme, locale] of [[390, 844, "light", "es-BO"], [360, 780, "dark", "en-US"], [1280, 800, "light", "es-BO"]] as const) {
  test.describe(`${width}x${height} ${colorScheme} ${locale}`, () => {
    test.use({ viewport: { width, height }, colorScheme, locale });
    test("row 28 of the queue: the outcome, its next step and a failure are in sight", async ({ page }) => {
      const world = await install(page);
      await page.goto("/admin/ideas-regalo");
      await page.getByTestId("view-queue").click();
      const outcome = page.getByTestId("queue-outcome");
      const touch = async (action: "convert" | "dismiss", n: number): Promise<void> => { await page.getByTestId(`${action}-texto ${n}`).click(); };

      await touch("dismiss", 28);
      await expect(outcome).toContainText("Texto 28");
      await expectWholeInSight(page, outcome);
      await expectWholeInSight(page, page.getByTestId("queue-undo"));
      await page.getByTestId("queue-undo").click();
      await expect(page.getByTestId("own-texto 28")).toBeVisible();
      await expect(outcome).toHaveCount(0);

      await touch("convert", 27);
      await expect(page.getByTestId("queue-complete")).toBeVisible();
      await expectWholeInSight(page, outcome);

      await touch("convert", 25);
      await expect(page.getByTestId("queue-activate")).toBeVisible();
      await expectWholeInSight(page, outcome);
      await expect(page.getByTestId("own-texto 25")).toBeAttached();

      world.failing = true;
      await touch("dismiss", 26);
      await expectWholeInSight(page, page.getByTestId("queue-error"));
      await expect(page.getByTestId("own-texto 26")).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  });
}
