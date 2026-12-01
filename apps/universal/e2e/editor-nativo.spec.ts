import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// L4 · geometry of the NATIVE editor drawn by react-native-web in a real Chrome (`/editor-nativo`, development builds only), at the
// widths of an iPhone SE (375) and an iPhone 13-16 (390), light and dark. It proves layout on the web renderer, not on iOS or
// Android: nothing wider than the screen, one navigation bar, five 44 pt tools, a half-height sheet below the invitation.
//   CHROMIUM_PATH=... yarn workspace @rsvp/universal exec playwright test --project=editor-nativo
//   EDITOR_SHOTS=<dir> also saves the screenshots of every step.
const DOCUMENT = JSON.parse(readFileSync(join(__dirname, "fixtures", "design-document.json"), "utf8")) as unknown;
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: MOCK_CELEBRATION_ID, name: "Mi invitación", draftVersion: 1, publishedVersion: null, hasUnpublishedChanges: false, document: DOCUMENT, createdAt: "2026-11-29T00:00:00Z", updatedAt: "2026-11-29T00:00:00Z" };
const TEMPLATES = [
  { id: "t-classic", name: "Clásico marfil", status: "PUBLISHED", version: 1, publishedAt: null, eventTypeTags: ["wedding"], layout: "classic", theme: { palette: { canvas: "#FFFBF4", surface: "#FFFFFF", text: "#302C28", accent: "#865E36", muted: "#6F665D" }, typography: { heading: "Georgia, serif", body: "Arial, sans-serif" }, sectionStyle: "bands" }, sectionOrder: ["story", "schedule", "rsvp"] },
  { id: "t-minimal", name: "Minimalista", status: "PUBLISHED", version: 1, publishedAt: null, eventTypeTags: ["wedding"], layout: "minimal", theme: { palette: { canvas: "#FFFFFF", surface: "#F7F7F5", text: "#1C1C1A", accent: "#2F5D50", muted: "#5F5F5A" }, typography: { heading: "Arial, sans-serif", body: "Arial, sans-serif" }, sectionStyle: "plain" }, sectionOrder: ["schedule", "story"] }
];
const SHOTS = process.env["EDITOR_SHOTS"];
test.use({ locale: "es-BO" });
test.setTimeout(180_000);

async function open(page: Page, width: number, height: number, scheme: "light" | "dark"): Promise<void> {
  let draftVersion = 1;
  await page.route("**/media/**", (route) => {
    const request = route.request();
    const url = request.url();
    if (/\/versions/.test(url)) return route.fulfill({ json: { items: [], nextBefore: null } });
    if (/\/media\/templates/.test(url)) return route.fulfill({ json: { items: TEMPLATES } });
    if (/\/assets/.test(url)) return route.fulfill({ json: { items: [] } });
    if (request.method() === "PUT" && /\/draft/.test(url)) { draftVersion += 1; return route.fulfill({ json: { ...record, draftVersion } }); }
    return /design/.test(url) ? route.fulfill({ json: record }) : route.continue();
  });
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  // Not «networkidle»: the development server keeps a reload socket open.
  await page.goto(`/editor-nativo?c=${MOCK_CELEBRATION_ID}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("tool-templates")).toBeVisible({ timeout: 60_000 });
  await previewLoaded(page);
}

/** The invitation itself is on screen (the site's page answered), not the grey skeleton that stands in while it loads. */
async function previewLoaded(page: Page): Promise<void> {
  const area = page.getByTestId("editor-preview");
  await expect(area.getByTestId("preview-frame-mobile")).toBeVisible({ timeout: 60_000 });
  await expect(area.getByTestId("preview-loading")).toHaveCount(0, { timeout: 60_000 });
  await expect(area.getByTestId("preview-error")).toHaveCount(0);
}

/** Every visible box of the editor ends inside the screen: nothing is cut at the right edge. */
async function nothingCut(page: Page, width: number): Promise<void> {
  const overflow = await page.evaluate((limit) => {
    const root = document.querySelector("[data-testid='design-editor-native']");
    if (!root) return ["no editor"];
    const out: string[] = [];
    for (const node of root.querySelectorAll<HTMLElement>("button, [role='tab'], [role='switch'], input, textarea, [role='heading'], [data-testid], [data-testid^='template-card-'] [dir='auto']")) {
      const box = node.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      // Cards of a horizontal list scroll inside it on purpose: a card past the edge is fine, but its name must fit the card.
      const card = node.closest<HTMLElement>("[data-testid^='template-card-']");
      if (card) {
        const own = card.getBoundingClientRect();
        if (node !== card && (box.right > own.right + 0.5 || box.left < own.left - 0.5)) out.push(`inside ${card.getAttribute("data-testid")}: ${node.getAttribute("data-testid") ?? node.tagName}`);
        continue;
      }
      if (box.right > limit + 0.5 || box.left < -0.5) out.push(`${node.getAttribute("data-testid") ?? node.getAttribute("aria-label") ?? node.tagName} ${Math.round(box.left)}-${Math.round(box.right)}`);
    }
    return out;
  }, width);
  expect(overflow).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

for (const [width, height] of [[375, 667], [390, 844]] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`editor nativo ${width}x${height} ${scheme}: una barra, cinco herramientas de 44 pt, hoja de media altura y nada cortado`, async ({ page }) => {
      const tag = `${width}x${height}-${scheme}`;
      await open(page, width, height, scheme);
      await shot(page, `${tag}-01-editor`);
      await expect(page.getByTestId("editor-back")).toHaveCount(1);
      const tabs = page.getByRole("tab");
      await expect(tabs).toHaveCount(5);
      for (const tab of await tabs.all()) expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const preview = (await page.getByTestId("editor-preview").boundingBox())!;
      expect(preview.height).toBeGreaterThan(height * 0.5);
      await nothingCut(page, width);

      for (const [index, tool] of (["templates", "texts", "sections", "style", "publish"] as const).entries()) {
        await page.getByTestId(`tool-${tool}`).click();
        const sheet = (await page.getByTestId(`sheet-${tool}`).boundingBox())!;
        const area = (await page.getByTestId("editor-preview").boundingBox())!;
        // Half height: the sheet never takes more than ~55% and the invitation stays in view above it, never under it.
        expect(sheet.height).toBeLessThanOrEqual(height * 0.55);
        expect(area.y + area.height).toBeLessThanOrEqual(sheet.y + 1);
        expect(area.height).toBeGreaterThan(height * 0.2);
        await previewLoaded(page);
        if (tool === "templates") {
          // Each card's own frame has loaded the template (no skeleton left inside the sheet).
          await expect(page.getByTestId(`sheet-${tool}`).getByTestId("preview-loading")).toHaveCount(0, { timeout: 60_000 });
          // The first card, picture and name, is whole inside the sheet without scrolling it, even on an iPhone SE.
          const card = (await page.locator("[data-testid^='template-card-']").first().boundingBox())!;
          expect(card.y + card.height).toBeLessThanOrEqual(sheet.y + sheet.height + 1);
        }
        await nothingCut(page, width);
        await shot(page, `${tag}-0${index + 2}-${tool}`);
      }

      // The handle raises a long tool to almost the whole screen; the invitation keeps a strip in view.
      await page.getByTestId("tool-style").click();
      await page.getByTestId("sheet-handle").click();
      const tall = (await page.getByTestId("sheet-style").boundingBox())!;
      expect(tall.height).toBeGreaterThan(height * 0.6);
      expect((await page.getByTestId("editor-preview").boundingBox())!.height).toBeGreaterThan(40);
      await shot(page, `${tag}-08-hoja-grande`);
      await page.getByTestId("sheet-handle").click();

      // Sections: the arrows move a section and save on their own; the status says so.
      await page.getByTestId("tool-sections").click();
      await page.getByTestId("section-down-story").click();
      await expect(page.getByTestId("save-status")).toHaveText(/Sin guardar|Guardando|Guardado/);
      await expect(page.getByTestId("save-status")).toHaveText("Guardado", { timeout: 10_000 });
      await shot(page, `${tag}-07-seccion-movida`);
    });
  }
}

// The preview follows the section the host moves, inside the site's page (the iframe), every time, even the same section twice.
// The contract mock's celebration has no story or programme, so this test gives it some (only through the route of this test).
test("la vista previa va a la sección que se movió, también cuando se mueve la misma dos veces", async ({ page }) => {
  await page.route(`**/celebrations/${MOCK_CELEBRATION_ID}`, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const celebration = await response.json() as { content: Record<string, unknown> };
    return route.fulfill({ response, json: { ...celebration, content: { ...celebration.content, story: "Nos conocimos en La Paz.\n\nCinco años después, decimos que sí.\n\n".repeat(6), schedule: [{ id: "s1", title: "Ceremonia", startsAt: "2026-12-19T23:00:00.000Z" }, { id: "s2", title: "Fiesta", startsAt: "2026-12-20T03:30:00.000Z" }] } } });
  });
  await open(page, 390, 844, "light");
  await page.getByTestId("tool-sections").click();
  const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
  const top = async (id: string): Promise<number> => frame.locator(`#${id}`).evaluate((node) => node.getBoundingClientRect().top);
  await expect(frame.locator("#story")).toHaveCount(1, { timeout: 30_000 });
  // The editor's preview asks for the bare page (`chrome: "bare"`): the site's header and footer are in the DOM but not drawn.
  await expect(frame.locator("[data-bare-chrome]")).toHaveCount(1);
  for (const chrome of [".site-header", ".site-footer"]) for (const node of await frame.locator(chrome).all()) await expect(node).toBeHidden();
  const viewport = await frame.locator("body").evaluate(() => window.innerHeight);
  for (const step of [1, 2]) {
    await page.getByTestId("section-down-story").click();
    // Smooth scroll: wait for it to land with the section at the top of the preview.
    await expect.poll(() => top("story"), { timeout: 10_000 }).toBeLessThan(viewport * 0.25);
    expect(await top("story")).toBeGreaterThan(-5);
    await shot(page, `390x844-light-09-vista-previa-sigue-${step}`);
  }
});
