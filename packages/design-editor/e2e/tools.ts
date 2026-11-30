import type { Page } from "@playwright/test";

/**
 * Opens a tool of the Basic level as a host does (tap its tab). A tool already open stays open: on a phone a second tap on the
 * open tool folds the sheet, so it is not tapped again.
 */
export async function openTool(page: Page, name: string | RegExp): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: typeof name === "string" });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
}
