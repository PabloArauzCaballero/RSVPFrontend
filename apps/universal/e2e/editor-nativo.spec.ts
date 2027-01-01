import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// L4 · geometry of the NATIVE editor drawn by react-native-web in a real Chrome (`/editor-nativo`, development builds only), at the
// widths of an iPhone SE (375) and an iPhone 13-16 (390), light and dark. It proves layout on the web renderer, not on iOS or
// Android: nothing wider than the screen, one navigation bar, five 44 pt tools, a half-height sheet below the invitation.
// V-E · the invitation is the guest's page edge to edge (no frame, no scale), the five tools share the width equally with their
// labels apart, the bar ends at the bottom of the screen, the place shows its map with the pin, and the page's fixed buttons leave
// the end of the invitation in view. Build 38 (integrator's decision, FE #288, 2026-12-07): those buttons stay fixed inside the
// preview's frame, at its foot, never over the editor's tool bar nor the screen.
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

/** V-E · five tools of the same width across the whole bar, each label inside its own tool, and the bar down to the screen's bottom. */
async function toolbarEven(page: Page, width: number, height: number): Promise<void> {
  const bar = (await page.getByTestId("editor-toolbar").boundingBox())!;
  expect(bar.x).toBe(0);
  expect(bar.width).toBe(width);
  expect(Math.round(bar.y + bar.height)).toBe(height);
  const tabs = await page.getByRole("tab").all();
  const boxes = await Promise.all(tabs.map(async (tab) => (await tab.boundingBox())!));
  for (const box of boxes) expect(Math.abs(box.width - width / 5)).toBeLessThanOrEqual(1);
  const labels = await page.getByTestId("editor-toolbar").evaluate((node) => [...node.querySelectorAll<HTMLElement>("[role='tab'] [dir='auto']")].map((label) => {
    const range = document.createRange(); range.selectNodeContents(label);
    const text = range.getBoundingClientRect(); const tab = label.closest("[role='tab']")!.getBoundingClientRect();
    return { left: text.left - tab.left, right: tab.right - text.right };
  }));
  expect(labels).toHaveLength(5);
  // Every label keeps a gap to its neighbours: none touches the edge of its column.
  for (const label of labels) { expect(label.left).toBeGreaterThanOrEqual(2); expect(label.right).toBeGreaterThanOrEqual(2); }
}

/** V-E · no template name breaks inside a word: each word of each card's name is drawn on one line. */
async function namesWhole(page: Page): Promise<void> {
  const broken = await page.evaluate(() => {
    const out: string[] = [];
    for (const card of document.querySelectorAll<HTMLElement>("[data-testid^='template-card-']")) {
      const name = [...card.querySelectorAll<HTMLElement>("[dir='auto']")].find((node) => node.textContent && node.childElementCount === 0);
      const text = name?.firstChild;
      if (!text || text.nodeType !== Node.TEXT_NODE) continue;
      let at = 0;
      for (const word of (text.textContent ?? "").split(" ")) {
        const range = document.createRange(); range.setStart(text, at); range.setEnd(text, at + word.length);
        if (range.getClientRects().length > 1) out.push(word);
        at += word.length + 1;
      }
    }
    return out;
  });
  expect(broken).toEqual([]);
}

/** V-E · the page's fixed buttons are the guest's two, in order, with these names (the preview's links do not navigate). */
async function guestDock(frame: ReturnType<Page["frameLocator"]>, names: readonly string[]): Promise<void> {
  const dock = frame.locator("div[data-dock]");
  await expect(dock).toHaveCount(1, { timeout: 30_000 });
  await expect(dock).toBeVisible();
  const links = dock.locator("a[data-action]");
  await expect(links).toHaveCount(names.length);
  for (const [index, name] of names.entries()) await expect(links.nth(index)).toHaveAccessibleName(name);
}

/**
 * Build 38 (integrator's decision, FE #288): the guest's bar is fixed at the foot of the preview's frame, inside it from edge to edge,
 * and ends above whatever the editor draws under the frame (the tool bar, or the open tool's sheet). It never reaches the screen.
 */
async function dockInFrame(page: Page, below: string): Promise<void> {
  const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
  const dock = frame.locator("div[data-dock]");
  expect(await dock.evaluate((node) => getComputedStyle(node).position)).toBe("fixed");
  const box = (await dock.boundingBox())!;
  const area = (await page.locator("[data-testid='editor-preview'] iframe").boundingBox())!;
  const under = (await page.getByTestId(below).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(area.x - 0.5);
  expect(box.x + box.width).toBeLessThanOrEqual(area.x + area.width + 0.5);
  // At the foot of the frame, not floating in it and not past it.
  expect(Math.abs(box.y + box.height - (area.y + area.height))).toBeLessThanOrEqual(1);
  expect(box.y + box.height).toBeLessThanOrEqual(under.y + 0.5);
  // The tool bar under the frame is the one hit there: nothing of the preview is drawn over it.
  const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-testid='editor-toolbar']") !== null, { x: area.x + area.width / 2, y: (await page.getByTestId("editor-toolbar").boundingBox())!.y + 4 });
  expect(hit).toBe(true);
  // One row of buttons: it does not grow by a safe-area inset that belongs to the screen, not to the frame.
  expect(box.height).toBeLessThan(80);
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
      // The same for any other list that scrolls sideways on purpose (the colour swatches of Style, V52): an item past the edge is
      // fine while the list itself stays inside the screen, so it is the list that is measured.
      const scroller = (() => { for (let at = node.parentElement; at && at !== root; at = at.parentElement) { const style = getComputedStyle(at); if (/(auto|scroll)/.test(style.overflowX) && at.scrollWidth > at.clientWidth + 1) return at; } return null; })();
      if (scroller) {
        const list = scroller.getBoundingClientRect();
        if (list.right > limit + 0.5 || list.left < -0.5) out.push(`list of ${node.getAttribute("data-testid") ?? node.tagName} ${Math.round(list.left)}-${Math.round(list.right)}`);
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
      // V-E · edge to edge: the page itself spans the screen, with no frame, border or scale around it.
      expect(preview.x).toBe(0);
      expect(preview.width).toBe(width);
      const site = (await page.locator("[data-testid='editor-preview'] iframe").boundingBox())!;
      expect(site).toEqual(preview);
      await toolbarEven(page, width, height);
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
          await namesWhole(page);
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

// V-E · the place of the invitation, as the guest sees it: its map open with the pin, OpenStreetMap's directions and the address to
// copy; and at the very end of the page nothing is left under the page's own fixed buttons («Ver regalos»), which sit at the foot of
// the preview's frame and above the editor's tool bar (build 38).
// The contract mock's celebration has no marked place, so this test gives it one (only through the route of this test).
for (const [width, height] of [[375, 667], [390, 844]] as const) {
  test(`V-E ${width}x${height}: el lugar con su mapa y su pin, y el final de la invitación sobre los botones fijos dentro del marco`, async ({ page }) => {
    await page.route("**/celebrations/event-types**", async (route) => {
      const response = await route.fetch();
      const body = await response.json() as { items: Record<string, unknown>[] };
      return route.fulfill({ response, json: { ...body, items: body.items.map((item) => ({ ...item, enabledSections: ["story", "schedule", "venues", "gifts", "rsvp"] })) } });
    });
    await page.route(`**/celebrations/${MOCK_CELEBRATION_ID}`, async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      const celebration = await response.json() as { content: Record<string, unknown> };
      const main = { lat: -17.7712, lng: -63.1745, address: "Av. Mutualista, 3er anillo", forName: "Salón Los Tajibos", source: "pin" };
      return route.fulfill({ response, json: { ...celebration, content: { ...celebration.content, venueName: "Salón Los Tajibos", locations: { main } } } });
    });
    await open(page, width, height, "light");
    const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
    // The same fixed buttons the guest has on /c/{slug}: «Busca tu enlace personal» and «Ver regalos» (decision 4).
    await guestDock(frame, ["Busca tu enlace personal", "Ver regalos"]);
    await dockInFrame(page, "editor-toolbar");
    const venues = frame.locator("#venues");
    await expect(venues).toHaveCount(1, { timeout: 30_000 });
    await expect(venues.getByRole("button", { name: "Ocultar mapa" })).toHaveAttribute("aria-expanded", "true");
    await expect(venues.locator(".celebration-map-pin")).toHaveCount(1, { timeout: 30_000 });
    await expect(venues.getByRole("link", { name: /Cómo llegar/ }).first()).toHaveAttribute("href", "https://www.openstreetmap.org/directions?route=%3B-17.771200%2C-63.174500");
    await expect(venues.getByRole("button", { name: "Copiar dirección" }).first()).toBeVisible();
    await venues.evaluate((node) => node.scrollIntoView({ block: "start" }));
    await shot(page, `${width}x${height}-light-10-lugar-mapa`);
    // The end of the page: the last thing of the invitation ends above the fixed buttons, not under them.
    const covered = await frame.locator("body").evaluate(async () => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const dock = document.querySelector<HTMLElement>("[data-dock]");
      const pages = [...document.querySelectorAll<HTMLElement>(".cdesign-pages > *")];
      const last = pages.at(-1);
      if (!dock || !last) return "no dock or page";
      return last.getBoundingClientRect().bottom - dock.getBoundingClientRect().top;
    });
    expect(covered).toBeLessThanOrEqual(0);
    await dockInFrame(page, "editor-toolbar");
    await shot(page, `${width}x${height}-light-11-final`);
    // With a tool open the frame is shorter: the bar follows its foot and ends above the sheet, never over it.
    await page.getByTestId("tool-texts").click();
    await expect(page.getByTestId("sheet-texts")).toBeVisible();
    await expect.poll(async () => { const box = (await frame.locator("div[data-dock]").boundingBox())!; const area = (await page.locator("[data-testid='editor-preview'] iframe").boundingBox())!; return Math.abs(box.y + box.height - (area.y + area.height)); }).toBeLessThanOrEqual(1);
    await dockInFrame(page, "sheet-texts");
    await shot(page, `${width}x${height}-light-12-hoja-abierta`);
  });
}

// V-E in en-US: the bar's names, the place with its map and the guest's two buttons in English, and no critical or serious axe
// violation in the editor (the bar, the sheet and the region of the preview) nor in the invitation inside it.
test.describe("en-US", () => {
  test.use({ locale: "en-US" });
  for (const [width, height] of [[375, 667], [390, 844]] as const) {
    test(`V-E en-US ${width}x${height}: barra, lugar con mapa, botones del invitado y axe`, async ({ page }) => {
      await page.route(`**/celebrations/${MOCK_CELEBRATION_ID}`, async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const response = await route.fetch();
        const celebration = await response.json() as { content: Record<string, unknown> };
        const main = { lat: -17.7712, lng: -63.1745, address: "Av. Mutualista, 3er anillo", forName: "Salón Los Tajibos", source: "pin" };
        return route.fulfill({ response, json: { ...celebration, content: { ...celebration.content, venueName: "Salón Los Tajibos", locations: { main } } } });
      });
      await page.route("**/celebrations/event-types**", async (route) => {
        const response = await route.fetch();
        const body = await response.json() as { items: Record<string, unknown>[] };
        return route.fulfill({ response, json: { ...body, items: body.items.map((item) => ({ ...item, enabledSections: ["story", "schedule", "venues", "gifts", "rsvp"] })) } });
      });
      await open(page, width, height, "light");
      await expect(page.getByRole("tab")).toHaveText(["Templates", "Texts", "Sections", "Style", "Publish"].map((name) => new RegExp(name)));
      await toolbarEven(page, width, height);
      const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
      await guestDock(frame, ["Find your personal link", "See gifts"]);
      const venues = frame.locator("#venues");
      await expect(venues.getByRole("button", { name: "Hide map" })).toHaveAttribute("aria-expanded", "true", { timeout: 30_000 });
      await expect(venues.locator(".celebration-map-pin")).toHaveCount(1, { timeout: 30_000 });
      await expect(venues.getByRole("link", { name: /Get directions/ }).first()).toBeVisible();
      await expect(venues.getByRole("button", { name: "Copy address" }).first()).toBeVisible();
      await shot(page, `${width}x${height}-en-US-13-editor`);
      await venues.evaluate((node) => node.scrollIntoView({ block: "start" }));
      await shot(page, `${width}x${height}-en-US-14-lugar-mapa`);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.html.slice(0, 140)}`)).toEqual([]);
    });
  }
});

// Build 38 · a phone set to Portuguese: the app is offered in es-BO and en-US only (`supportedLocales`, packages/i18n), so the editor
// opens in es-BO. The five tools still share the width, every name inside its own column, and the guest's bar sits inside the frame.
test.describe("pt-BR", () => {
  test.use({ locale: "pt-BR" });
  test("teléfono en pt-BR 390x844: el editor en es-BO, cinco herramientas parejas y la barra del invitado dentro del marco", async ({ page }) => {
    await open(page, 390, 844, "light");
    await expect(page.getByRole("tab")).toHaveText(["Plantillas", "Textos", "Secciones", "Estilo", "Publicar"].map((name) => new RegExp(name)));
    await toolbarEven(page, 390, 844);
    await nothingCut(page, 390);
    const frame = page.frameLocator("[data-testid='editor-preview'] iframe");
    await guestDock(frame, ["Busca tu enlace personal", "Ver regalos"]);
    await dockInFrame(page, "editor-toolbar");
    await shot(page, "390x844-pt-BR-15-editor");
  });
});
