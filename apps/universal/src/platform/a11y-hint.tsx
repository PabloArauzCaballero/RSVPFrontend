import { useId, type ReactNode } from "react";
import { Platform, Text } from "react-native";

/** Out of sight, still read by screen readers (a hint, a counter's announcement). */
export const VISUALLY_HIDDEN = { position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 } as const;

/**
 * A hint for a control: what pressing it does, said after its name. iOS and Android read `accessibilityHint`; react-native-web drops
 * it, so on the web the same words go in a hidden text tied with `aria-describedby`. Spread `props` on the control and render `node`
 * as its SIBLING, never inside it: inside, the words would become part of the control's name.
 *
 * Use it when the name must stay the control's visible text (WCAG 2.5.3, Label in Name) and the action still needs to be said, e.g. a
 * row whose text is a guest's name, contact and answer, and whose press opens that guest.
 */
export function useAccessibilityHint(hint: string | undefined): { readonly props: { readonly accessibilityHint?: string; readonly "aria-describedby"?: string }; readonly node: ReactNode } {
  const id = `${useId()}-hint`;
  if (!hint) return { props: {}, node: null };
  if (Platform.OS !== "web") return { props: { accessibilityHint: hint }, node: null };
  return { props: { accessibilityHint: hint, "aria-describedby": id }, node: <Text id={id} nativeID={id} style={VISUALLY_HIDDEN}>{hint}</Text> };
}
