import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toAdvanced } from "./tools.js";

const EVIDENCE = join(dirname(fileURLToPath(import.meta.url)), "../../../docs/progress/evidence/lienzo-invitacion-real");
mkdirSync(EVIDENCE, { recursive: true });
const SITE = process.env["E2E_SITE"] ?? "http://127.0.0.1:3100";

for (const width of [360, 768, 1280]) {
  for (const scheme of ["light", "dark"] as const) {
    test(`el lienzo muestra la invitación real · ${width} · ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`/?live=1&theme=${scheme}&site=${encodeURIComponent(SITE)}`);
      const live = page.getByTestId("live-preview");
      // The frame is the site's own preview page, and it draws the celebration's data (not the section names).
      const inside = page.frameLocator('iframe[data-testid^="preview-frame-"]');
      if (width <= 960) await expect(live).toBeVisible();
      await expect(inside.getByText("Ana y Luis").first()).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("design-frame")).toHaveCount(0);
      // No box overlaps another: the stage and the tools sit one after the other on a phone, side by side when wide.
      const stage = await page.locator(".de-stage").boundingBox();
      const panel = await page.locator(".de-toolpanel").boundingBox();
      expect(stage && panel).toBeTruthy();
      if (stage && panel) {
        if (width <= 960) expect(panel.y).toBeGreaterThanOrEqual(stage.y + stage.height - 1);
        else expect(panel.x).toBeGreaterThanOrEqual(stage.x + stage.width - 1);
      }
      // M4: with a tool open, the whole invitation stays inside the screen (it never scrolls away while a control changes it).
      if (width <= 960) await page.getByRole("tab", { name: "Colores" }).click();
      const view = await live.boundingBox();
      expect(view && view.y >= 0 && view.y + view.height <= 900 + 1 && view.height >= 120).toBe(true);
      await page.screenshot({ path: join(EVIDENCE, `basico-${width}-${scheme}.png`), fullPage: true });
      // Advanced: canvas + live view beside it (wide) or behind «Editar / Ver» (phone).
      await toAdvanced(page);
      if (width <= 960) {
        await expect(page.getByRole("radio", { name: "Editar" })).toBeVisible();
        await expect(page.getByTestId("live-preview")).toBeHidden();
        await page.screenshot({ path: join(EVIDENCE, `avanzado-editar-${width}-${scheme}.png`), fullPage: true });
        await page.getByRole("radio", { name: "Ver" }).click();
        await expect(inside.getByText("Ana y Luis").first()).toBeVisible();
      } else {
        const edit = await page.locator(".de-split-edit").boundingBox();
        const view = await page.locator(".de-split-view").boundingBox();
        // Side by side or one under the other, never one over the other, and the canvas keeps room to work.
        expect(edit && view && (edit.x + edit.width <= view.x + 1 || edit.y + edit.height <= view.y + 1)).toBe(true);
        expect(edit?.width ?? 0).toBeGreaterThanOrEqual(320);
      }
      await page.screenshot({ path: join(EVIDENCE, `avanzado-${width}-${scheme}.png`), fullPage: true });
    });
  }
}
