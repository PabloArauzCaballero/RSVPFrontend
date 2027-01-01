import type { TextInput } from "react-native";

/**
 * Native: the same contract as `focus-field.ts` on web. The action bar is docked under the scroll area (not over it) and the screen's
 * ScrollView adjusts its insets to the keyboard (`automaticallyAdjustKeyboardInsets`), so focusing the field keeps it in view.
 */
export function focusField(field: TextInput | null | undefined): void {
  field?.focus();
}
