import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

// Rendimiento móvil, veredicto de 81ac9cc (FE #318): cerrar un formulario con lo escrito sin guardar pregunta con el diálogo de la app, nunca
// con el del navegador, y al quedarse la dirección y la pantalla siguen siendo las del formulario. Chromium real a 390×844, claro y oscuro,
// contra el mock de contratos. El nombre escrito es inventado.
const OUT = process.env["STATES_EVIDENCE_DIR"];
const C = MOCK_CELEBRATION_ID;
const NAME = "Luz Mamani";

const shot = async (page: Page, name: string): Promise<void> => { if (OUT) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/${name}.png` }); } };
// The web `Stack` keeps earlier screens in the document (hidden): always the one on screen.
const visible = (page: Page, testID: string) => page.getByTestId(testID).filter({ visible: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 }).filter({ visible: true });
const bar = (page: Page, name: string) => page.getByRole("navigation").filter({ visible: true }).getByRole("link", { name, exact: true }).filter({ visible: true }).first();
const dialog = (page: Page) => page.getByRole("alert").filter({ hasText: "Hay cambios sin guardar" });
async function axeClean(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const blocking = violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious");
  expect(blocking.map((violation) => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.html.slice(0, 160)}`)).toEqual([]);
}

/** Inicio, then Invitados and «Agregar invitado» as a person does (so Inicio stays below the form), and a name typed in it. */
async function formWithName(page: Page): Promise<void> {
  // window.confirm must never be used: any browser dialog fails the test.
  page.on("dialog", (browserDialog) => { throw new Error(`Diálogo del navegador inesperado: ${browserDialog.message()}`); });
  await page.goto(`/inicio?c=${C}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await expect(heading(page)).toBeVisible({ timeout: 90_000 });
  await bar(page, "Invitados").click();
  await visible(page, "add-guest").click();
  await expect(page).toHaveURL(/\/invitados\/nuevo/);
  await visible(page, "guest-name").fill(NAME);
}

for (const scheme of ["light", "dark"] as const) {
  const suffix = scheme === "light" ? "claro" : "oscuro";
  test.describe(`390×844 ${suffix}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    });

    test("(a) tocar Inicio en la barra: «Seguir editando» conserva lo escrito; «Salir sin guardar» va a Inicio", async ({ page }) => {
      await formWithName(page);
      const form = page.url();
      await bar(page, "Inicio").click();
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page).getByRole("button", { name: "Salir sin guardar" })).toBeVisible();
      await expect(dialog(page).getByRole("button", { name: "Seguir editando" })).toBeVisible();
      await axeClean(page);
      await shot(page, `salir-1-dialogo-barra-${suffix}`);
      await dialog(page).getByRole("button", { name: "Seguir editando" }).click();
      await expect(dialog(page)).toHaveCount(0);
      expect(page.url()).toBe(form);
      await expect(visible(page, "guest-name")).toHaveValue(NAME);
      // From the keyboard: the dialog opens with the focus on «Seguir editando», Escape is «Seguir editando» too, and closing gives the
      // focus back to the link that asked to leave. Nothing is lost.
      await bar(page, "Inicio").click();
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page).getByRole("button", { name: "Seguir editando" })).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      await expect(bar(page, "Inicio")).toBeFocused();
      expect(page.url()).toBe(form);
      await expect(visible(page, "guest-name")).toHaveValue(NAME);
      await bar(page, "Inicio").click();
      await dialog(page).getByRole("button", { name: "Salir sin guardar" }).click();
      await expect(page).toHaveURL(new RegExp(`/inicio\\?c=${C}`));
      await expect(visible(page, "guest-name")).toHaveCount(0);
      await expect(page.getByTestId("guest-name")).toHaveCount(0);
    });

    test("(b) atrás del navegador: al quedarse, la dirección y la pantalla son las del formulario; al salir, las de Invitados", async ({ page }) => {
      await formWithName(page);
      const form = page.url();
      await page.goBack({ waitUntil: "commit" });
      await expect(dialog(page)).toBeVisible();
      // While it asks, the address is already the form's again (the screen on view).
      await expect.poll(() => page.url()).toBe(form);
      await shot(page, `salir-2-dialogo-atras-${suffix}`);
      await dialog(page).getByRole("button", { name: "Seguir editando" }).click();
      await expect(dialog(page)).toHaveCount(0);
      await expect.poll(() => page.url()).toBe(form);
      await expect(visible(page, "guest-name")).toHaveValue(NAME);
      await expect(heading(page)).toHaveText("Agregar invitado");
      await shot(page, `salir-3-se-queda-en-el-formulario-${suffix}`);
      // Back again, and this time leave: Invitados, under its own address.
      await page.goBack({ waitUntil: "commit" });
      await dialog(page).getByRole("button", { name: "Salir sin guardar" }).click();
      await expect(page).toHaveURL(new RegExp(`/invitados\\?c=${C}`));
      await expect(heading(page)).toHaveText("Quién viene");
      await expect(page.getByTestId("guest-name")).toHaveCount(0);
    });
  });
}
