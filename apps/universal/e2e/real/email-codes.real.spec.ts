import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

/**
 * Decisions 13 and 15, end to end against the real Identity service: sign-up with the e-mail code, sign-in from a new device with the
 * code (and "remember this device"), and the verified-e-mail gate on «Publicar». The codes are read from Identity's own outbox (the
 * event Notification turns into the e-mail), so nothing about the code is guessed or bypassed.
 */
const DB = process.env["REAL_IDENTITY_DB"] ?? "postgresql://identity_fe@localhost:5432/identity_fe";
const API = process.env["REAL_API_URL"] ?? "http://localhost:8081/api";
const EVIDENCE = process.env["EVIDENCE_DIR"] ?? join(process.cwd(), "../../docs/progress/evidence/doble-factor");
const PASSWORD = "correct-horse-battery";
mkdirSync(EVIDENCE, { recursive: true });

const sql = (query: string): string => execFileSync("psql", [DB, "-tA", "-c", query], { encoding: "utf8" }).trim();
/** Newest e-mailed code of a kind for an address, straight from the outbox. */
function lastCode(eventType: string, email: string): string {
  const code = sql(`select payload->>'code' from outbox_event where event_type = '${eventType}' and payload->>'email' = '${email}' order by event_sequence desc limit 1`);
  expect(code, `no ${eventType} for ${email}`).toMatch(/^\d{6}$/);
  return code;
}
const REGISTRATION = "identity.registration.email-code-requested.v1";
const DEVICE = "identity.login.device-code-requested.v1";
const VERIFY = "identity.email-verification.code-requested.v1";
const unique = (tag: string): string => `${tag}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}@example.com`;

/** Creates a verified HOST through the API (the UI sign-up has its own test). */
async function createAccount(email: string): Promise<void> {
  const headers = { "content-type": "application/json" };
  await fetch(`${API}/identity/auth/registration/email-code`, { method: "POST", headers, body: JSON.stringify({ email }) });
  const proof = (await (await fetch(`${API}/identity/auth/registration/email-code/verify`, { method: "POST", headers, body: JSON.stringify({ email, code: lastCode(REGISTRATION, email) }) })).json()) as { proof: string };
  const response = await fetch(`${API}/identity/auth/register`, { method: "POST", headers, body: JSON.stringify({ email, password: PASSWORD, role: "HOST", termsVersion: "2026-11-28", givenName: "Ana", familyName: "Rojas", phone: "+59171234567", city: "La Paz", country: "BO", locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false, registrationProof: proof.proof }) });
  expect(response.status).toBe(201);
}

const shot = async (page: Page, name: string, project: string): Promise<void> => { await page.screenshot({ path: join(EVIDENCE, `${name}-${project}.png`), fullPage: false }); };
const codeBox = (page: Page) => page.getByLabel("Código de 6 dígitos", { exact: true });
async function newContext(browser: Browser, project: { viewport: { width: number; height: number } | null; deviceScaleFactor?: number | undefined }): Promise<BrowserContext> {
  return browser.newContext({ locale: "es-BO", viewport: project.viewport, ...(project.deviceScaleFactor ? { deviceScaleFactor: project.deviceScaleFactor } : {}), baseURL: process.env["REAL_WEB_URL"] ?? "http://localhost:8081" });
}
async function signInForm(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
}
const noOverflow = async (page: Page): Promise<void> => { expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true); };

test.describe("sign-up with the e-mail code (the build has EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF=true, Identity requires the proof)", () => {
  test("e-mail, wrong code, right code, profile, password: the account is created and signed in", async ({ page }, info) => {
    const email = unique("registro");
    await page.goto("/registro");
    await page.getByLabel("Correo", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Enviar código" }).click();
    await expect(codeBox(page)).toBeVisible();
    await expect(codeBox(page)).toBeFocused();
    await shot(page, "registro-1-codigo", info.project.name);
    await noOverflow(page);
    // a wrong code: one neutral message
    await codeBox(page).fill("000000");
    await expect(page.getByText("Código incorrecto o vencido. Pide otro.")).toBeVisible();
    await shot(page, "registro-2-codigo-incorrecto", info.project.name);
    await codeBox(page).fill(lastCode(REGISTRATION, email));
    await expect(page.getByText("Cuéntanos quién eres")).toBeVisible();
    await page.getByLabel("Nombre", { exact: true }).fill("Ana");
    await page.getByLabel("Apellido", { exact: true }).fill("Rojas");
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByLabel("Celular", { exact: true }).fill("+591 7123 4567");
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
    await page.getByRole("checkbox", { name: /Acepto los Términos/ }).click();
    await page.getByRole("button", { name: "Crear mi cuenta" }).click();
    await expect(page).not.toHaveURL(/registro/, { timeout: 30_000 });
    await shot(page, "registro-3-dentro", info.project.name);
    expect(sql(`select email_verified_at is not null from identity_user where email = '${email}'`)).toBe("t");
  });
});

test.describe("sign-in from a new device", () => {
  test("code screen, neutral error, paste, remember this device: the second sign-in on the same browser needs no code", async ({ browser }, info) => {
    const email = unique("dispositivo");
    await createAccount(email);
    const context = await newContext(browser, info.project.use);
    const page = await context.newPage();
    await signInForm(page, email);
    await expect(page.getByRole("heading", { name: "Confirma que eres tú" })).toBeVisible();
    await expect(codeBox(page)).toBeFocused();
    await expect(page.getByRole("checkbox", { name: "Recordar este dispositivo" })).toBeChecked();
    await noOverflow(page);
    await shot(page, "login-1-codigo", info.project.name);
    await codeBox(page).fill("000000");
    await expect(page.getByText("El código es incorrecto o venció. Revísalo o pide uno nuevo.")).toBeVisible();
    await shot(page, "login-2-codigo-incorrecto", info.project.name);
    // paste "123 456"-style input: the box takes only the digits and sends by itself at the sixth
    await codeBox(page).fill(`${lastCode(DEVICE, email).slice(0, 3)} ${lastCode(DEVICE, email).slice(3)}`);
    await expect(page).not.toHaveURL(/login/, { timeout: 30_000 });
    await shot(page, "login-3-dentro", info.project.name);
    expect(sql(`select count(*) from trusted_device`)).not.toBe("0");
    // the browser now holds the httpOnly rsvp_device cookie: a second sign-in is the plain one
    const cookies = await context.cookies();
    expect(cookies.find((cookie) => cookie.name === "rsvp_device")?.httpOnly).toBe(true);
    // a new browser session that keeps only the device cookie (the refresh cookie is dropped, as after the browser is closed)
    const returning = await newContext(browser, info.project.use);
    await returning.addCookies(cookies.filter((cookie) => cookie.name === "rsvp_device"));
    const second = await returning.newPage();
    await signInForm(second, email);
    await expect(second).not.toHaveURL(/login/, { timeout: 30_000 });
    await expect(second.getByRole("heading", { name: "Confirma que eres tú" })).toHaveCount(0);
    await context.close(); await returning.close();
    // a different browser (no cookie) is asked again; unticking "Recordar" keeps it asked next time too
    // Identity spaces two codes for one account (60 s in production; the e2e stack sets IDENTITY_ACCOUNT_CODE_RESEND_SECONDS=1)
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const other = await newContext(browser, info.project.use);
    const otherPage = await other.newPage();
    await signInForm(otherPage, email);
    await expect(otherPage.getByRole("heading", { name: "Confirma que eres tú" })).toBeVisible();
    await otherPage.getByRole("checkbox", { name: "Recordar este dispositivo" }).click();
    await expect(otherPage.getByRole("checkbox", { name: "Recordar este dispositivo" })).not.toBeChecked();
    await codeBox(otherPage).fill(lastCode(DEVICE, email));
    await expect(otherPage).not.toHaveURL(/login/, { timeout: 30_000 });
    expect((await other.cookies()).some((cookie) => cookie.name === "rsvp_device")).toBe(false);
    await other.close();
  });

  test("a wrong password is the usual error (no code screen) and five wrong codes spend the code", async ({ browser }, info) => {
    const email = unique("intentos");
    await createAccount(email);
    const context = await newContext(browser, info.project.use);
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByLabel("Correo", { exact: true }).fill(email);
    await page.getByLabel("Contraseña", { exact: true }).fill("not-the-password-123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText(/no coinciden/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Confirma que eres tú" })).toHaveCount(0);
    await signInForm(page, email);
    await expect(page.getByRole("heading", { name: "Confirma que eres tú" })).toBeVisible();
    for (let attempt = 0; attempt < 5; attempt += 1) await codeBox(page).fill(`11111${attempt}`);
    await expect(page.getByText("Probaste el código demasiadas veces. Pide uno nuevo para seguir.")).toBeVisible();
    await shot(page, "login-4-agotado", info.project.name);
    // even the right code no longer works from this screen: the server spent it after five misses
    await context.close();
  });
});

test.describe("publishing and the verified e-mail (the server decides)", () => {
  async function signedInHost(browser: Browser, project: { viewport: { width: number; height: number } | null; deviceScaleFactor?: number | undefined }, tag: string): Promise<{ page: Page; context: BrowserContext; email: string }> {
    const email = unique(tag);
    await createAccount(email);
    sql(`update identity_user set email_verified_at = null where email = '${email}'`);
    const context = await newContext(browser, project);
    const page = await context.newPage();
    await signInForm(page, email);
    // new browser: the sign-in code first, as decision 13 says
    await expect(codeBox(page)).toBeVisible();
    await codeBox(page).fill(lastCode(DEVICE, email));
    await expect(page).not.toHaveURL(/login/, { timeout: 30_000 });
    return { page, context, email };
  }
  const confirmPublish = async (page: Page): Promise<void> => {
    await page.getByTestId("publish").click();
    await page.getByRole("button", { name: "Publicar celebración" }).last().click();
  };

  test("requirement OFF: an account with an unverified e-mail publishes at once, no sheet and no notice", async ({ browser }, info) => {
    await fetch(`${API}/__e2e/reset`, { method: "POST" });
    await fetch(`${API}/__e2e/require?on=0`, { method: "POST" });
    const { page, context } = await signedInHost(browser, info.project.use, "sinexigir");
    await page.goto("/publicar?c=c-1");
    await expect(page.getByText("Tu celebración está lista para publicar.")).toBeVisible();
    await expect(page.getByTestId("email-unverified-notice")).toHaveCount(0);
    await confirmPublish(page);
    await expect(page.getByTestId("published-moment")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("email-verification-dialog")).toHaveCount(0);
    await shot(page, "publicar-0-sin-exigencia-publicada", info.project.name);
    await context.close();
    await fetch(`${API}/__e2e/reset`, { method: "POST" });
  });

  test("requirement ON: the 403 opens the sheet, the code is verified and the publish completes by itself", async ({ browser }, info) => {
    await fetch(`${API}/__e2e/reset`, { method: "POST" });
    const { page, context, email } = await signedInHost(browser, info.project.use, "publicar");
    page.on("pageerror", (error) => { console.warn("pageerror", error.message); });
    await page.goto("/publicar?c=c-1");
    await expect(page.getByText("Tu celebración está lista para publicar.")).toBeVisible();
    await shot(page, "publicar-1-lista", info.project.name);
    await confirmPublish(page);
    await expect(page.getByTestId("email-verification-dialog")).toBeVisible();
    await noOverflow(page);
    await shot(page, "publicar-2-hoja", info.project.name);
    await page.getByTestId("email-code-send").click();
    await expect(codeBox(page)).toBeVisible();
    await expect(codeBox(page)).toBeFocused();
    await shot(page, "publicar-3-codigo", info.project.name);
    await codeBox(page).fill("000000");
    await expect(page.getByText("El código es incorrecto o venció. Revísalo o pide uno nuevo.")).toBeVisible();
    await shot(page, "publicar-4-incorrecto", info.project.name);
    await codeBox(page).fill(lastCode(VERIFY, email));
    await expect(page.getByTestId("published-moment")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("email-verification-dialog")).toHaveCount(0);
    expect(sql(`select email_verified_at is not null from identity_user where email = '${email}'`)).toBe("t");
    await shot(page, "publicar-5-publicada", info.project.name);
    const state = (await (await fetch(`${API}/__e2e/state`)).json()) as { status: string; publishRefusals: string[] };
    expect(state.status).toBe("PUBLISHED");
    expect(state.publishRefusals.length).toBeGreaterThanOrEqual(1);
    await context.close();
  });
});
