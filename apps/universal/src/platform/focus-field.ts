import type { TextInput } from "react-native";

/**
 * Takes a person to a form field (web): keyboard focus AND the field centred in the viewport. The browser's own focus scroll is not enough
 * below 960 px: the action bar fixed at the bottom edge (`StickyActions`) covers the lower part of the page, and a field behind it counts
 * as visible, so `focus()` does not scroll and the person cannot see where they type. Native: `focus-field.native.ts`.
 */
export function focusField(field: TextInput | null | undefined): void {
  if (!field) return;
  field.focus();
  (field as unknown as { scrollIntoView?: (options: ScrollIntoViewOptions) => void }).scrollIntoView?.({ block: "center" });
}
