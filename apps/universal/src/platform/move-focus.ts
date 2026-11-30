import type { Text, View } from "react-native";

/**
 * Puts keyboard and screen-reader focus on a node the person has just been taken to (web). A heading is not focusable by itself, so it
 * gets `tabindex="-1"`: reachable by this call, never an extra stop of the Tab order. `preventScroll` is for callers that scroll the
 * node into place themselves (the legal index), so the browser's own focus scroll does not cut theirs short. Native: `move-focus.native.ts`.
 */
export function moveFocus(node: View | Text | null, options?: { readonly preventScroll?: boolean }): void {
  const element = node as unknown as HTMLElement | null;
  if (!element || typeof element.focus !== "function") return;
  if (element.tabIndex < 0 && !element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: options?.preventScroll ?? false });
}
