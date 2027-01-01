import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// C2b (AN-1, 2, 4, 9, 12) con 200 invitados y 100 regalos inventados, contra el mock de contratos. Mide POSICIONES: lo que importa entra entero en la
// ventana, sin nada encima y sin que nadie se desplace. También cuenta los toques de cada tarea.
const OUT = process.env["STATES_EVIDENCE_DIR"];
const C = `?c=${MOCK_CELEBRATION_ID}`;
const SIZES = [
  { name: "390-claro", width: 390, height: 844, colorScheme: "light" },
  { name: "360-oscuro", width: 360, height: 780, colorScheme: "dark" },
  { name: "1280-claro", width: 1280, height: 800, colorScheme: "light" }
] as const;
const WORDS = {
  "es-BO": { guests: "Invitados", invitation: "Invitación", publish: "Publicar", found: /^\d+ personas? de 200$/, inGroup: "3 personas de Familia Quispe", nobody: "Todavía no hay nadie en Familia Quiroga Peñaranda.", copied: "Enlace copiado." },
  "en-US": { guests: "Guests", invitation: "Invitation", publish: "Publish", found: /^\d+ (person|people) of 200$/, inGroup: "3 people in Familia Quispe", nobody: "There is nobody in Familia Quiroga Peñaranda yet.", copied: "Link copied." }
} as const;

const visible = (page: Page, testID: string): Locator => page.getByTestId(testID).filter({ visible: true }).first();
const inBar = (page: Page, name: string): Locator => page.getByRole("navigation").getByRole("link", { name, exact: true }).filter({ visible: true }).first();
/** Whole inside the window and on top at its four corners: a fixed bar over it would also hide it. */
const inSight = (target: Locator): Promise<boolean> => target.evaluate((node) => {
  const box = node.getBoundingClientRect();
  if (box.width === 0 || box.top < 0 || box.left < 0 || box.bottom > window.innerHeight + 0.5 || box.right > window.innerWidth + 0.5) return false;
  return [[box.left + 3, box.top + 3], [box.right - 3, box.top + 3], [box.left + 3, box.bottom - 3], [box.right - 3, box.bottom - 3]].every(([x, y]) => node.contains(document.elementFromPoint(x as number, y as number)));
});
const place = async (target: Locator): Promise<string> => { const box = await target.boundingBox(); return box ? `y=${Math.round(box.y)} a ${Math.round(box.y + box.height)}` : "fuera"; };
const wholeRows = (page: Page): Promise<number> => page.getByRole("listitem").filter({ visible: true }).evaluateAll((rows) => rows.filter((node) => {
  const box = node.getBoundingClientRect();
  return box.top >= 0 && box.bottom <= window.innerHeight && node.contains(document.elementFromPoint(box.left + box.width / 2, box.bottom - 4));
}).length);
async function healthy(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).exclude("iframe").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  // A row half under the fixed bar shows less than 24 px of itself until somebody scrolls: its own size is what counts, not the strip in view.
  const small = await Promise.all(violations.flatMap((violation) => (violation.id === "target-size" ? violation.nodes : [])).map(async (node) => { const box = await page.locator(String(node.target[0])).first().boundingBox(); return box && box.width >= 24 && box.height >= 24 ? null : node.html.slice(0, 180); }));
  expect(small.filter(Boolean)).toEqual([]);
  expect(violations.filter((violation) => violation.id !== "target-size" && (violation.impact === "critical" || violation.impact === "serious")).map((violation) => `${violation.id}: ${violation.nodes[0]?.html.slice(0, 180)}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

for (const size of SIZES) for (const locale of ["es-BO", "en-US"] as const) {
  const view = `${size.name}-${locale}`;
  const words = WORDS[locale];
  test.describe(view, () => {
    test.use({ actionTimeout: 15_000, viewport: { width: size.width, height: size.height }, colorScheme: size.colorScheme, locale, permissions: ["clipboard-read", "clipboard-write"] });
    const say = (text: string): void => { console.warn(`[${view}] ${text}`); };
    const shot = async (page: Page, name: string): Promise<void> => { if (OUT) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/${name}-${view}.jpg`, type: "jpeg", quality: 75 }); } };
    const open = async (page: Page, path: string, ready: string): Promise<void> => {
      // The products' picture loads whatever the network of the machine: one that fails is rightly replaced by the initials.
      await page.route("https://done.example/**", (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><rect width='96' height='96' fill='#b9a48c'/></svg>" }));
      await page.emulateMedia({ colorScheme: size.colorScheme, reducedMotion: "reduce" });
      await page.goto(path, { waitUntil: "domcontentloaded", timeout: 120_000 });
      await expect(visible(page, ready)).toBeVisible({ timeout: 90_000 });
    };

    test("Invitados: buscador, totales y personas a la vista; buscar por partes y filtrar, también al cortarse la red", async ({ page, context }) => {
      await open(page, `/invitados${C}`, "guest-totals");
      await expect(page.getByRole("listitem").filter({ visible: true }).nth(3)).toBeAttached();
      for (const id of ["guest-search", "group-filter", "status-ALL", "status-CONFIRMED", "status-PENDING", "status-DECLINED", "invite", "add-guest"]) expect(await inSight(visible(page, id)), id).toBe(true);
      const rows = await wholeRows(page);
      say(`${rows} personas enteras a la vista al abrir; la primera, ${await place(page.getByRole("listitem").filter({ visible: true }).first())}`);
      expect(rows).toBeGreaterThanOrEqual(size.width === 360 ? 2 : 3);
      await healthy(page);
      await shot(page, "invitados");
      const names = await page.getByRole("listitem").filter({ visible: true }).evaluateAll((items) => items.slice(0, 8).map((item) => item.querySelector("[role=button]")?.getAttribute("aria-label") ?? item.textContent ?? ""));
      expect(names.every((name) => /^(ÁC|ÁG|ÁI|ÁM|ÁN|ÁP|ÁQ|ÁR|ÁV|ÁZ|ÁA)?Á|^[^a-z]*A/.test(name)), names.join(" | ")).toBe(true);
      await context.setOffline(true);
      await visible(page, "guest-search").fill("NUNEZ mar");
      await expect(visible(page, "found-count")).toHaveText(words.found);
      const found = await page.getByRole("listitem").filter({ visible: true }).allTextContents();
      expect(found.length).toBeGreaterThan(0);
      expect(found.every((text) => /Núñez/.test(text) && /mar/i.test(text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))).toBe(true);
      await shot(page, "invitados-buscar");
      await visible(page, "clear-filters").click();
      await visible(page, "status-CONFIRMED").click();
      await expect(visible(page, "status-CONFIRMED")).toHaveAttribute("aria-checked", "true");
      expect(await inSight(visible(page, "found-count"))).toBe(true);
      await healthy(page);
      await context.setOffline(false);
    });

    test("Invitados: con letra grande, hasta el doble, ningún total sale de su caja ni pisa a otro", async ({ page }) => {
      await open(page, `/invitados${C}`, "guest-totals");
      const boxes = (): Promise<{ readonly id: string; readonly room: number; readonly over: string[] }[]> => visible(page, "guest-totals").evaluate((totals) => {
        const all = [...totals.querySelectorAll<HTMLElement>("[role=radio]")].map((box) => { return { id: box.dataset["testid"] ?? "", box: box.getBoundingClientRect(), words: [...box.querySelectorAll<HTMLElement>("div")].filter((node) => node.children.length === 0 && node.textContent).map((node) => { const words = document.createRange(); words.selectNodeContents(node); return words.getBoundingClientRect(); }) }; });
        return all.map(({ id, box, words }) => ({ id, room: Math.round(Math.min(...words.flatMap((w) => [w.left - box.left, box.right - w.right, w.top - box.top, box.bottom - w.bottom]), box.left, window.innerWidth - box.right)), over: all.filter((other) => other.id !== id && box.left < other.box.right && box.right > other.box.left && box.top < other.box.bottom && box.bottom > other.box.top).map((other) => other.id) }));
      });
      // The browser has no system text size: every text and its line grow by the same factor, as the phone does.
      const scale = (factor: number): Promise<void> => page.evaluate((by) => {
        for (const node of document.querySelectorAll<HTMLElement>("body *")) {
          if (node.tagName !== "INPUT" && ![...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE)) continue;
          const now = getComputedStyle(node);
          node.dataset["size"] ??= now.fontSize; node.dataset["line"] ??= now.lineHeight;
          node.style.setProperty("font-size", `${parseFloat(node.dataset["size"]) * by}px`, "important");
          if (node.dataset["line"] !== "normal") node.style.setProperty("line-height", `${parseFloat(node.dataset["line"] ?? "0") * by}px`, "important");
        }
      }, factor);
      for (const status of ["ALL", "CONFIRMED", "PENDING"]) {
        await visible(page, `status-${status}`).click();
        await expect(visible(page, `status-${status}`)).toHaveAttribute("aria-checked", "true");
        for (const factor of [1, 1.15, 1.3, 1.5, 2]) {
          await scale(factor);
          const seen = await boxes();
          if (status === "ALL") say(`letra ×${factor}: espacio mínimo ${seen.map(({ id, room }) => `${id.slice(7)} ${room}`).join(", ")} px`);
          expect(seen).toHaveLength(4);
          for (const { id, room, over } of seen) { expect(room, `${id} ×${factor}`).toBeGreaterThanOrEqual(3); expect(over, `${id} ×${factor}`).toEqual([]); }
          expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
          if (status === "ALL" && factor > 1.3) await shot(page, `letra-${factor}`);
        }
        await scale(1);
      }
    });

    test("Invitados: el grupo elegido se lee entero, y un grupo vacío no habla de una búsqueda", async ({ page }) => {
      await open(page, `/invitados${C}`, "group-filter");
      const pick = async (name: string): Promise<void> => {
        const filter = visible(page, "group-filter");
        if (await filter.evaluate((node) => node.tagName === "SELECT")) { await filter.selectOption({ value: await filter.locator("option", { hasText: name }).first().getAttribute("value") ?? "" }); return; }
        await filter.click(); await page.getByText(name).filter({ visible: true }).last().click();
      };
      await pick("Familia Quispe");
      const line = visible(page, "found-count");
      await expect(line).toHaveText(words.inGroup);
      expect(await inSight(line)).toBe(true);
      expect(await line.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
      say(`grupo elegido: ${await place(line)}`);
      await healthy(page);
      await shot(page, "grupo");
      await pick("Familia Quiroga");
      await expect(page.getByText(words.nobody).filter({ visible: true })).toBeVisible();
      await healthy(page);
    });

    test("Invitados: «Invitar» reúne las formas de invitar, y elegir uno por uno deja la cuenta y sus botones a la vista al bajar", async ({ page }) => {
      await open(page, `/invitados${C}`, "invite");
      await visible(page, "invite").click();
      for (const id of ["whatsapp-queue-invite", "whatsapp-queue-remind", "send-email", "invite-general", "guest-messages"]) await expect(visible(page, id)).toBeVisible();
      await healthy(page);
      await shot(page, "invitar");
      await visible(page, "send-email").click();
      await expect(visible(page, "audience-one")).toBeVisible();
      // Closing gives the focus back to «Invitar», though the sheet that opened this one is gone.
      await page.keyboard.press("Escape");
      await expect(visible(page, "invite")).toBeFocused();
      await visible(page, "invite").click();
      await visible(page, "send-email").click();
      await visible(page, "audience-one").click();
      await expect(visible(page, "selection-bar")).toBeVisible();
      await page.mouse.move(size.width / 2, size.height / 2);
      await page.mouse.wheel(0, 4000);
      await expect.poll(() => inSight(visible(page, "selection-review"))).toBe(true);
      await shot(page, "uno-por-uno");
      await visible(page, "selection-cancel").click();
      await expect(visible(page, "invite")).toBeVisible();
    });

    test("Invitados: si WhatsApp no se puede preparar para una persona del medio de la lista, el motivo queda a la vista", async ({ page }) => {
      await page.route("**/invitations/whatsapp/links", (route) => route.request().method() === "OPTIONS" ? route.continue() : route.fulfill({ status: 409, headers: { "access-control-allow-origin": new URL(page.url()).origin, "access-control-allow-credentials": "true" }, contentType: "application/problem+json", body: JSON.stringify({ title: "Not published", status: 409, code: "CELEBRATION_NOT_PUBLISHED" }) }));
      await open(page, `/invitados${C}`, "guest-totals");
      await page.mouse.move(size.width / 2, size.height / 2);
      await page.mouse.wheel(0, 3000);
      const action = page.locator("[data-testid^=whatsapp-row-]").filter({ visible: true });
      await expect.poll(async () => { for (const one of await action.all()) if (await inSight(one)) return true; return false; }).toBe(true);
      for (const one of await action.all()) if (await inSight(one)) { await one.click(); break; }
      await visible(page, "guest-whatsapp-picker-confirmed").waitFor();
      await visible(page, "guest-whatsapp-picker-open").click();
      const problem = visible(page, "row-whatsapp-problem");
      await problem.waitFor({ state: "attached" });
      for (const id of ["guest-whatsapp-picker-fallback-close", "guest-whatsapp-picker-close"]) if (await page.getByTestId(id).filter({ visible: true }).count()) await visible(page, id).click();
      await expect.poll(() => inSight(problem)).toBe(true);
      say(`motivo de WhatsApp: ${await place(problem)}`);
      await healthy(page);
      await shot(page, "whatsapp-no-publicada");
    });

    test("Inicio: «Compartir enlace» con un toque, y lo que pasó queda a la vista aunque se haya bajado", async ({ page }) => {
      await open(page, `/inicio${C}`, "share-link");
      await expect(visible(page, "next-step")).toBeVisible();
      expect(await inSight(visible(page, "share-link"))).toBe(true);
      say(`«Compartir enlace» al abrir: ${await place(visible(page, "share-link"))}`);
      await visible(page, "share-link").click();
      const result = visible(page, "share-link-result");
      await expect(result).toHaveText(words.copied);
      await expect.poll(() => inSight(result)).toBe(true);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/c\/[\w-]+$/);
      say(`enlace copiado: ${await place(result)}, 1 toque desde Inicio`);
      await healthy(page);
      await shot(page, "inicio-compartir");
    });

    test("Publicar está en Invitación, a la vista; copiar y la barra de abajo entran enteros", async ({ page }) => {
      await open(page, `/publicar${C}`, "copy-link");
      const tab = page.getByRole("tab", { name: words.publish, exact: true }).filter({ visible: true });
      await expect(tab).toHaveAttribute("aria-selected", "true");
      expect(await inSight(tab)).toBe(true);
      await expect(inBar(page, words.invitation)).toHaveAttribute("aria-current", "page");
      if (size.width < 960) {
        // AN-12 · one line, and air under it.
        const label = inBar(page, words.invitation).getByText(words.invitation, { exact: true });
        const box = await label.boundingBox();
        expect(box?.height).toBeLessThan(20);
        expect(size.height - (box ? box.y + box.height : size.height)).toBeGreaterThanOrEqual(6);
      }
      await expect(visible(page, "copy-link")).toBeEnabled();
      await visible(page, "copy-link").click();
      const result = visible(page, "share-link-result");
      await expect.poll(() => inSight(result)).toBe(true);
      say(`Publicar, enlace copiado: ${await place(result)}`);
      await healthy(page);
      await shot(page, "publicar");
    });

    test("Mis celebraciones: ningún texto de botón toca su borde", async ({ page }) => {
      await open(page, "/celebraciones?lista=1", `celebration-${MOCK_CELEBRATION_ID}`);
      const tight = await visible(page, `celebration-${MOCK_CELEBRATION_ID}`).evaluate((card) => [...card.querySelectorAll("[role=button], button")].flatMap((button) => {
        const words = document.createTreeWalker(button, NodeFilter.SHOW_TEXT).nextNode();
        if (!words) return [];
        const range = document.createRange(); range.selectNodeContents(words);
        const [text, box] = [range.getBoundingClientRect(), button.getBoundingClientRect()];
        return text.width > 0 && (text.left - box.left < 8 || box.right - text.right < 8) && button.textContent ? [`${button.textContent}: ${Math.round(text.left - box.left)}/${Math.round(box.right - text.right)}`] : [];
      }));
      expect(tight).toEqual([]);
      await healthy(page);
      await shot(page, "celebraciones");
    });

    test("Regalos: 100 regalos con dos pedidos de fotos, no uno por producto", async ({ page }) => {
      const asked: string[] = [];
      page.on("request", (request) => { const path = new URL(request.url()).pathname; if (path.startsWith("/listings")) asked.push(path); });
      await open(page, `/regalos${C}`, "gift-list");
      await expect(page.locator("[data-testid^=gift-thumbnail-]").filter({ visible: true }).first()).toBeVisible();
      await page.waitForTimeout(500);
      expect(asked).toEqual(["/listings/gift-catalog", "/listings/gift-catalog"]);
      await healthy(page);
      await shot(page, "regalos");
    });

    test("toques: ver quién confirmó 2, invitar a una persona 2, empezar la cola 2, llegar a Publicar 2", async ({ page }) => {
      let taps = 0;
      const tap = async (target: Locator): Promise<void> => { taps += 1; await target.click(); };
      const done = (task: string, most: number): void => { say(`${task}: ${taps} toques`); expect(taps).toBeLessThanOrEqual(most); taps = 0; };
      await open(page, `/inicio${C}`, "event-hero");
      await tap(inBar(page, words.guests)); await tap(visible(page, "status-CONFIRMED"));
      await expect(visible(page, "found-count")).toHaveText(words.found);
      done("Inicio → nombres de quienes confirmaron", 2);
      await visible(page, "clear-filters").click();
      await tap(page.locator("[data-testid^=whatsapp-row-]").filter({ visible: true }).first()); await visible(page, "guest-whatsapp-picker-confirmed").waitFor();
      taps += 1; // «Abrir WhatsApp», the second one: not pressed here
      done("Invitados → chat de una persona", 2);
      await visible(page, "guest-whatsapp-picker-close").click();
      await tap(visible(page, "invite")); await tap(visible(page, "whatsapp-queue-invite")); await visible(page, "whatsapp-queue-picker-confirmed").waitFor();
      done("Invitados → cola de pendientes", 2);
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("whatsapp-queue-picker-confirmed").filter({ visible: true })).toHaveCount(0);
      await tap(inBar(page, words.invitation)); await tap(page.getByRole("tab", { name: words.publish, exact: true }).filter({ visible: true }).first());
      await expect(visible(page, "copy-link")).toBeVisible();
      done("Cualquier pantalla → Publicar", 2);
    });
  });
}
