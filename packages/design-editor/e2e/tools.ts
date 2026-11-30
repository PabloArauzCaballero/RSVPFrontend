import type { Page } from "@playwright/test";

/**
 * Opens a tool of the Basic level as a host does (tap its tab). A tool already open stays open: on a phone a second tap on the
 * open tool folds the sheet, so it is not tapped again.
 */
export async function openTool(page: Page, name: string | RegExp): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: typeof name === "string" });
  // M6: on a phone «Publicar» is the bar's own button (the bottom bar keeps the seven tools); it opens the same panel.
  await page.locator(".de-shell").waitFor();
  if ((await tab.count()) === 0) {
    await page.getByTestId("open-publish").click();
    return;
  }
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
}

/** Switches to the Advanced level. On a phone the Basic level keeps that switch in its «Estilo» tool (the bar has no room for it). */
export async function toAdvanced(page: Page): Promise<void> {
  const radio = page.getByRole("radio", { name: "Avanzado" });
  if (!(await radio.isVisible())) await openTool(page, "Estilo");
  await radio.click();
}
