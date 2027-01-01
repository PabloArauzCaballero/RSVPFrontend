import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

/**
 * Whether the phone's keyboard is on screen. Having the focus is not the same: on Android «Atrás» hides the keyboard and leaves the field focused, and
 * with an external keyboard none appears. Always false in a browser, which does not tell.
 */
export function useKeyboardUp(): boolean {
  const [up, setUp] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setUp(true));
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setUp(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return up;
}
