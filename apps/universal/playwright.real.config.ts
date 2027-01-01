import { defineConfig } from "@playwright/test";

/**
 * E-mail codes (decisions 13 and 15) against the REAL Identity service, in a real Chromium, at 360 and 1280 px.
 * Needs the stack that `e2e/real/run.sh` starts (Identity + Postgres + Redis, the gateway of `e2e/real/gateway.ts` and the web build
 * served by `e2e/real/static-server.mjs`); it is not part of `yarn test` and never uses the contract mock for Identity.
 *   (Identity started with IDENTITY_ACCOUNT_CODE_RESEND_SECONDS=1, IDENTITY_LOGIN_REQUIRES_DEVICE_CODE=true, IDENTITY_REGISTER_REQUIRES_EMAIL_PROOF=true, IDENTITY_COOKIE_SECURE=false.)
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome REAL_WEB_URL=http://localhost:8081 npx playwright test -c playwright.real.config.ts
 */
const executablePath = process.env["CHROMIUM_PATH"];
export default defineConfig({
  testDir: "./e2e/real",
  testMatch: /.*\.real\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: "list",
  use: { locale: "es-BO", baseURL: process.env["REAL_WEB_URL"] ?? "http://localhost:8081", launchOptions: { ...(executablePath ? { executablePath } : {}) }, trace: "retain-on-failure" },
  projects: [
    { name: "360", use: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 } },
    { name: "1280", use: { viewport: { width: 1280, height: 800 } } }
  ]
});
