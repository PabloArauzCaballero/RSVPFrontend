import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Request } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// Pablo, iPhone, TestFlight build 39 (2026-12-07): con varias celebraciones, la app mezclaba la celebración al moverse entre secciones y no
// dejaba elegirla desde Mi invitación, Regalos y el resto. Recorrido en Chromium real a 390×844, claro y oscuro, contra el mock de contratos:
// la segunda celebración (B) se agrega con page.route; todo lo demás es el mock. Ningún dato personal real.
const OUT = process.env["STATES_EVIDENCE_DIR"];
const A = MOCK_CELEBRATION_ID;
const B = "7a2b3c4d-5e6f-4a1b-8c2d-b1b2c3d4e5f7";
const A_NAME = "Ana y Luis";
const B_NAME = "Quince de Bea";
const json = (body: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

/** The mock serves one celebration: B is A's answer with its own id and name, and B's lists answer empty (never A's data). */
async function withSecondCelebration(page: Page, seen: string[]): Promise<void> {
  page.on("request", (request: Request) => { seen.push(new URL(request.url()).pathname); });
  await page.route(/\/celebrations(\?.*)?$/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const response = await route.fetch();
    const body = (await response.json()) as { items: { id: string; slug: string; content: Record<string, unknown> }[] };
    const first = body.items[0]!;
    return route.fulfill(json({ items: [first, { ...first, id: B, slug: "quince-de-bea", content: { ...first.content, title: B_NAME } }] }));
  });
  await page.route(new RegExp(`/celebrations/${B}$`), async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(B, A) });
    const body = (await response.json()) as { content: Record<string, unknown> };
    return route.fulfill(json({ ...body, id: B, slug: "quince-de-bea", content: { ...body.content, title: B_NAME } }));
  });
  await page.route(new RegExp(`/gifts/celebrations/${B}/items`), (route) => route.fulfill(json({ items: [], partnerPriorityEnabled: false, nextCursor: null, closed: false })));
  await page.route(new RegExp(`/gifts/celebrations/${B}/reservations`), (route) => route.fulfill(json({ items: [] })));
}

const shot = async (page: Page, name: string): Promise<void> => { if (OUT) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/${name}.png` }); } };
// The web `Stack` keeps earlier screens in the document (hidden): always the one on screen.
const switcher = (page: Page) => page.getByTestId("celebration-switcher").filter({ visible: true });
const bar = (page: Page, name: string) => page.getByRole("navigation").filter({ visible: true }).getByRole("link", { name, exact: true }).filter({ visible: true }).first();
async function axeClean(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const blocking = violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
  expect(blocking.map((violation) => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.html.slice(0, 160)}`)).toEqual([]);
}

for (const scheme of ["light", "dark"] as const) {
  const suffix = scheme === "light" ? "claro" : "oscuro";
  test.describe(`390×844 ${suffix}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    });

    test("elegir en el lugar, cambiar desde el encabezado y moverse por la barra: nunca se mezcla", async ({ page }) => {
      const seen: string[] = [];
      await withSecondCelebration(page, seen);
      // 1. Regalos sin ?c= y sin nada recordado: se elige aquí mismo.
      await page.goto("/regalos", { waitUntil: "domcontentloaded", timeout: 120_000 });
      const chooser = page.getByTestId("celebration-chooser").filter({ visible: true });
      await expect(chooser).toBeVisible({ timeout: 90_000 });
      await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("Regalos");
      await expect(chooser.getByRole("radio")).toHaveCount(2);
      await axeClean(page);
      await shot(page, `1-eleccion-en-el-lugar-${suffix}`);
      await chooser.getByRole("radio", { name: B_NAME }).click();
      await expect(switcher(page)).toContainText(B_NAME);
      await expect(page).toHaveURL(new RegExp(`/regalos\\?c=${B}`));
      await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("Regalos");
      await shot(page, `2-regalos-de-B-${suffix}`);
      // 2. Desde Regalos de B, la barra lleva a Inicio de B.
      await bar(page, "Inicio").click();
      await expect(page).toHaveURL(new RegExp(`/inicio\\?c=${B}`));
      await expect(switcher(page)).toContainText(B_NAME);
      // 3. El selector del encabezado: diálogo con la actual marcada; se elige A.
      await switcher(page).click();
      const dialog = page.getByTestId("celebration-switcher-dialog").filter({ visible: true });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("radio", { name: B_NAME })).toHaveAttribute("aria-checked", "true");
      await axeClean(page);
      await shot(page, `3-selector-abierto-${suffix}`);
      await dialog.getByRole("radio", { name: A_NAME }).click();
      await expect(page).toHaveURL(new RegExp(`/inicio\\?c=${A}`));
      await expect(switcher(page)).toContainText(A_NAME);
      const fromHere = seen.length;
      // 4. Pablo, iPhone, 2026-12-08: Regalos desde la barra pregunta PRIMERO, con A (la activa) marcada y primera.
      await bar(page, "Regalos").click();
      await expect(page).toHaveURL(/\/regalos$/);
      const ask = page.getByTestId("celebration-chooser").filter({ visible: true });
      await expect(ask).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("Regalos");
      await expect(ask.getByRole("radio").first()).toHaveAccessibleName(A_NAME);
      await expect(ask.getByRole("radio", { name: A_NAME })).toHaveAttribute("aria-checked", "true");
      await expect(ask.getByRole("radio", { name: B_NAME })).toHaveAttribute("aria-checked", "false");
      await expect(ask).toContainText("La que estabas viendo");
      for (const radio of await ask.getByRole("radio").all()) expect((await radio.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await axeClean(page);
      await shot(page, `4-regalos-pregunta-primero-${suffix}`);
      // Nada de Regalos se pidió antes de elegir.
      expect(seen.slice(fromHere).filter((path) => path.startsWith("/gifts"))).toEqual([]);
      await ask.getByRole("radio", { name: B_NAME }).click();
      await expect(page).toHaveURL(new RegExp(`/regalos\\?c=${B}`));
      // Dentro: la barra grande con «Celebración», el nombre y «Cambiar», de al menos 44 px.
      await expect(switcher(page)).toContainText(B_NAME);
      await expect(switcher(page)).toContainText("Cambiar");
      expect((await switcher(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await axeClean(page);
      await shot(page, `5-regalos-de-B-barra-${suffix}`);
      // 5. Mi invitación desde la barra vuelve a preguntar, ahora con B (la activa) marcada y primera.
      await bar(page, "Mi invitación").click();
      await expect(page).toHaveURL(/\/editor\/general$/);
      await expect(ask).toBeVisible();
      await expect(ask.getByRole("radio").first()).toHaveAccessibleName(B_NAME);
      await expect(ask.getByRole("radio", { name: B_NAME })).toHaveAttribute("aria-checked", "true");
      await shot(page, `6-mi-invitacion-pregunta-${suffix}`);
      await ask.getByRole("radio", { name: B_NAME }).click();
      await expect(page).toHaveURL(new RegExp(`/editor/general\\?c=${B}`));
      await expect(switcher(page)).toContainText(B_NAME);
      await shot(page, `7-mi-invitacion-de-B-${suffix}`);
      // 6. Cambiar de pestaña dentro de Mi invitación no pregunta; volver atrás tampoco.
      await page.getByRole("tab", { name: "Galería" }).filter({ visible: true }).click();
      await expect(page).toHaveURL(new RegExp(`/editor/galeria\\?c=${B}`));
      await expect(switcher(page)).toContainText(B_NAME);
      await expect(page.getByTestId("celebration-chooser").filter({ visible: true })).toHaveCount(0);
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`/editor/general\\?c=${B}`));
      await expect(switcher(page)).toContainText(B_NAME);
      await expect(page.getByTestId("celebration-chooser").filter({ visible: true })).toHaveCount(0);
      // 7. Un enlace con ?c= explícito (compartido, aviso, tarjeta) abre directo.
      await page.goto(`/regalos?c=${A}`, { waitUntil: "domcontentloaded" });
      await expect(switcher(page)).toContainText(A_NAME, { timeout: 60_000 });
      await expect(page.getByTestId("celebration-chooser").filter({ visible: true })).toHaveCount(0);
      // 8. Recargar una sección que no pregunta (Inicio) sin ?c=: vuelve la última elegida (A), sin preguntar.
      await page.goto("/inicio", { waitUntil: "domcontentloaded" });
      await expect(switcher(page)).toContainText(A_NAME, { timeout: 60_000 });
      await expect(page).toHaveURL(new RegExp(`/inicio\\?c=${A}`));
      await expect(page.getByTestId("celebration-chooser").filter({ visible: true })).toHaveCount(0);
    });

    test("teclado: Enter abre el selector, Escape lo cierra y el foco vuelve al botón", async ({ page }) => {
      await withSecondCelebration(page, []);
      await page.goto(`/regalos?c=${A}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
      await expect(switcher(page)).toContainText(A_NAME, { timeout: 90_000 });
      await switcher(page).focus();
      await expect(switcher(page)).toHaveAttribute("aria-expanded", "false");
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("celebration-switcher-dialog").filter({ visible: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("celebration-switcher-dialog")).toHaveCount(0);
      await expect(switcher(page)).toBeFocused();
      const box = await switcher(page).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  });
}
