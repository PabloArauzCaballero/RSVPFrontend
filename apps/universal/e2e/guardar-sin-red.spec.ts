import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// Carril A, punto 6 · sin red las acciones lo dicen. Lo que se mide es la POSICIÓN del mensaje: entero dentro de la ventana y sin nada encima,
// sin que nadie se desplace. Antes salía al final del formulario, debajo de lo visible. Datos inventados, contra el mock de contratos.
const OUT = process.env["STATES_EVIDENCE_DIR"];
const C = `?c=${MOCK_CELEBRATION_ID}`;
const VIEWS = [
  { name: "390-claro-es", width: 390, height: 844, colorScheme: "light", locale: "es-BO" },
  { name: "360-oscuro-en", width: 360, height: 780, colorScheme: "dark", locale: "en-US" },
  { name: "1280-claro-es", width: 1280, height: 800, colorScheme: "light", locale: "es-BO" }
] as const;
const FAILED = /No hay conexión con el servidor|No pudimos confirmar el cambio|could not confirm the change|(can't|cannot|couldn't) reach the server|no connection to the server/i;

const visible = (page: Page, testID: string): Locator => page.getByTestId(testID).filter({ visible: true }).first();
/** The network is cut only once the screen has its data: before that there is nothing to press. */
const loaded = (page: Page, testID: string): Promise<void> => expect(visible(page, testID)).toBeVisible({ timeout: 30_000 });
/** The confirming button of the open dialog: the one that is not «Cancelar». */
const confirm = async (page: Page): Promise<void> => { await page.getByRole("alert").getByRole("button").filter({ hasNotText: /cancelar|cancel/i, visible: true }).last().click(); };

interface Case { readonly name: string; readonly path: string; readonly prepare: (page: Page) => Promise<void>; readonly act: (page: Page) => Promise<void>; readonly kept?: (page: Page) => Promise<void> }
const CASES: readonly Case[] = [
  {
    name: "invitado-nuevo", path: `/invitados/nuevo${C}`,
    prepare: async (page) => { await visible(page, "guest-name").fill("Luz"); await visible(page, "guest-email").fill("luz@example.test"); },
    act: (page) => visible(page, "save-guest").click(),
    kept: (page) => expect(visible(page, "guest-name")).toHaveValue("Luz")
  },
  { name: "importar", path: `/invitados/importar${C}`, prepare: async (page) => { await visible(page, "use-csv").click(); await visible(page, "csv-input").fill("name,email,phone\nLuz,luz@example.test,"); }, act: (page) => visible(page, "run-import").click() },
  { name: "pegar-lista", path: `/invitados/importar${C}`, prepare: async (page) => { await visible(page, "paste-input").fill("Luz, luz@example.test\nRosa, rosa@example.test"); await visible(page, "review-list").click(); await loaded(page, "save-list"); }, act: (page) => visible(page, "save-list").click() },
  { name: "configuracion", path: `/configuracion${C}`, prepare: (page) => page.getByText("English").filter({ visible: true }).first().click(), act: (page) => visible(page, "save-settings").click() },
  { name: "modos", path: `/modos${C}`, prepare: (page) => loaded(page, "switch-giftReservationMode"), act: async (page) => { await visible(page, "switch-giftReservationMode").click(); await confirm(page); } },
  { name: "avisos", path: `/preferencias${C}`, prepare: (page) => loaded(page, "pref-EMAIL"), act: (page) => visible(page, "pref-EMAIL").click() },
  { name: "buscadores", path: `/publicar${C}`, prepare: (page) => loaded(page, "search-indexing-switch"), act: (page) => visible(page, "search-indexing-switch").click() },
  { name: "regalo-propio", path: `/regalos/externo${C}`, prepare: (page) => visible(page, "own-name").fill("Olla de barro"), act: (page) => visible(page, "own-save").click(), kept: (page) => expect(visible(page, "own-name")).toHaveValue("Olla de barro") },
  { name: "cuenta", path: "/perfil/datos", prepare: (page) => visible(page, "details-given-name").fill("Anita"), act: (page) => visible(page, "details-save").click() }
];

/** Whole inside the window and on top at its four corners: a fixed bar over it would also hide it. */
const inSight = (notice: Locator): Promise<boolean> => notice.evaluate((node) => {
  const box = node.getBoundingClientRect();
  if (box.top < 0 || box.left < 0 || box.bottom > window.innerHeight || box.right > window.innerWidth) return false;
  return [[box.left + 2, box.top + 2], [box.right - 2, box.top + 2], [box.left + 2, box.bottom - 2], [box.right - 2, box.bottom - 2]].every(([x, y]) => node.contains(document.elementFromPoint(x as number, y as number)));
});

for (const view of VIEWS) {
  test.describe(view.name, () => {
    test.use({ actionTimeout: 15_000, viewport: { width: view.width, height: view.height }, colorScheme: view.colorScheme, locale: view.locale });
    if (view.width < 960) {
      test("invitado-nuevo con la letra al doble: se alcanzan el botón y el final del mensaje", async ({ page, context }) => {
        const [guest] = CASES as readonly [Case];
        await page.goto(guest.path, { waitUntil: "domcontentloaded", timeout: 120_000 });
        await guest.prepare(page);
        await context.setOffline(true);
        await guest.act(page);
        const notice = page.getByText(FAILED).filter({ visible: true });
        await expect(notice).toHaveCount(1);
        await page.evaluate(() => {
          const sizes = [...document.querySelectorAll<HTMLElement>("body *")].map((node) => [node, parseFloat(getComputedStyle(node).fontSize), parseFloat(getComputedStyle(node).lineHeight)] as const);
          for (const [node, size, line] of sizes) { node.style.fontSize = `${size * 2}px`; if (line) node.style.lineHeight = `${line * 2}px`; }
        });
        // On the web the bar sticks inside the page, so a header this tall is scrolled away first; on a phone the bar is outside the scroll.
        await page.getByRole("main").filter({ visible: true }).evaluate((node) => { node.scrollTop = node.scrollHeight; });
        await expect.poll(() => inSight(visible(page, "save-guest"))).toBe(true);
        const bar = visible(page, "bar-status");
        await bar.evaluate((node) => { node.scrollTop = node.scrollHeight; });
        const [box, text] = [await bar.boundingBox(), await notice.boundingBox()];
        if (!box || !text) throw new Error("La barra o el mensaje no se dibujaron");
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(text.y + text.height).toBeLessThanOrEqual(box.y + box.height + 1);
        if (OUT) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/guardar-sin-red-letra-doble-${view.name}.jpg`, type: "jpeg", quality: 70 }); }
      });
    }
    // The case of the simulator: the change is saved, its answer is cut, and from then on `/health` answers and every read is cut.
    test("modos: con la respuesta perdida no se invita a revisar hasta que la lectura vuelve de verdad", async ({ page }) => {
      let cut = false;
      let saved = false;
      let probes = 0;
      const detail = new RegExp(`/celebrations/${MOCK_CELEBRATION_ID}$`);
      await page.route((url) => url.port === String(process.env["MOCK_PORT"] ?? 28301), async (route) => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (pathname === "/health") { probes += 1; await route.continue(); return; }
        if (request.method() === "PUT" && pathname.endsWith("/settings")) { cut = true; saved = true; await route.abort("connectionreset"); return; }
        if (cut && request.method() !== "OPTIONS") { await route.abort("connectionreset"); return; }
        if (saved && request.method() === "GET" && detail.test(pathname)) {
          const response = await route.fetch();
          const body = await response.json() as { settings: Record<string, unknown> };
          await route.fulfill({ response, json: { ...body, settings: { ...body.settings, giftReservationMode: body.settings["giftReservationMode"] === "AUTO_ACCEPT" ? "RESTRICTED" : "AUTO_ACCEPT" } } });
          return;
        }
        await route.continue();
      });
      const back = /^(Ya hay conexión|You are connected again)/;
      await page.goto(`/modos${C}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
      await loaded(page, "switch-giftReservationMode");
      const before = await visible(page, "switch-giftReservationMode").textContent();
      await visible(page, "switch-giftReservationMode").click();
      await confirm(page);
      const doubt = page.getByText(FAILED).filter({ visible: true });
      await expect(doubt).toHaveCount(1);
      await expect.poll(() => probes, { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
      await expect(doubt).toHaveCount(1);
      await expect(page.getByText(back)).toHaveCount(0);
      expect(await visible(page, "switch-giftReservationMode").textContent()).toBe(before);
      await expect.poll(() => inSight(doubt)).toBe(true);
      if (OUT) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/respuesta-perdida-en-duda-${view.name}.jpg`, type: "jpeg", quality: 70 }); }
      cut = false;
      await expect(page.getByText(back).filter({ visible: true })).toHaveCount(1, { timeout: 40_000 });
      await expect(doubt).toHaveCount(0);
      expect(await visible(page, "switch-giftReservationMode").textContent()).not.toBe(before);
      if (OUT) await page.screenshot({ path: `${OUT}/respuesta-perdida-releida-${view.name}.jpg`, type: "jpeg", quality: 70 });
    });
    test("grupo: guardado con la respuesta perdida, dice que puede estar y lo enseña; no invita a repetir", async ({ page }) => {
      const group = `Familia Rojas ${view.name}`;
      let posts = 0;
      await page.route(/\/groups(\?|$)/, async (route) => {
        if (route.request().method() !== "POST") { await route.continue(); return; }
        posts += 1;
        await route.fetch();
        await route.abort("connectionreset");
      });
      await page.goto(`/invitados/grupos${C}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
      await visible(page, "group-name").fill(group);
      await visible(page, "create-group").click();
      const back = page.getByText(/^(Ya hay conexión\. Puede que ya se haya guardado\. Revisa tus grupos|You are connected again\. It may already be saved\. Check your groups)/).filter({ visible: true });
      await expect(back).toHaveCount(1, { timeout: 30_000 });
      await expect(page.getByRole("listitem").filter({ hasText: group })).toHaveCount(1);
      await expect(page.getByText(/ya puedes guardarlo|you can save it now/)).toHaveCount(0);
      expect(posts).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious").map((violation) => violation.id)).toEqual([]);
      if (OUT) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/respuesta-perdida-grupo-${view.name}.jpg`, type: "jpeg", quality: 70 }); }
    });
    for (const { name, path, prepare, act, kept } of CASES) {
      test(`${name}: sin red, el resultado queda a la vista`, async ({ page, context }) => {
        await page.emulateMedia({ colorScheme: view.colorScheme, reducedMotion: "reduce" });
        await page.goto(path, { waitUntil: "domcontentloaded", timeout: 120_000 });
        await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true }).first()).toBeVisible({ timeout: 90_000 });
        await prepare(page);
        await context.setOffline(true);
        await act(page);
        const notice = page.getByText(FAILED).filter({ visible: true });
        await expect(notice).toHaveCount(1);
        await expect.poll(() => inSight(notice)).toBe(true);
        await kept?.(page);
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious").map((violation) => `${violation.id}: ${violation.nodes[0]?.html.slice(0, 160)}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        if (OUT) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/guardar-sin-red-${name}-${view.name}.jpg`, type: "jpeg", quality: 70 }); }
      });
    }
  });
}
