import { expect, test } from "@playwright/test";

/**
 * The flag is OFF (build without EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF, Identity with IDENTITY_REGISTER_REQUIRES_EMAIL_PROOF=false):
 * the single-form sign-up of before keeps working against the real Identity service. Run only with REAL_LEGACY=1 against that build.
 */
test.skip(process.env["REAL_LEGACY"] !== "1", "needs the legacy build and Identity with the proof not required");

test("single-form sign-up still creates the account and signs in", async ({ page }) => {
  const email = `legacy-${Date.now().toString(36)}@example.com`;
  await page.goto("/registro");
  await expect(page.getByLabel("Código de 6 dígitos", { exact: true })).toHaveCount(0);
  await page.getByLabel("Nombre", { exact: true }).fill("Ana");
  await page.getByLabel("Apellido", { exact: true }).fill("Rojas");
  await page.getByLabel("Celular", { exact: true }).fill("+591 7123 4567");
  await page.getByLabel("Correo", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("correct-horse-battery");
  await page.getByLabel("Repite la contraseña", { exact: true }).fill("correct-horse-battery");
  await page.getByRole("checkbox", { name: /Acepto los Términos/ }).click();
  await page.screenshot({ path: `${process.env["EVIDENCE_DIR"] ?? "../../docs/progress/evidence/doble-factor"}/registro-legacy-formulario.png` });
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).not.toHaveURL(/registro/, { timeout: 30_000 });
});
