import { fireEvent, screen } from "@testing-library/react";

/**
 * Opens a tool of the Basic level, as a host does: its controls are only on screen (and in the accessibility tree) while the tool
 * is open. Opening an open tool leaves it open on a wide screen.
 */
export function openTool(name: string): void {
  const tab = screen.getByRole("tab", { name });
  if (tab.getAttribute("aria-selected") !== "true") fireEvent.click(tab);
}
