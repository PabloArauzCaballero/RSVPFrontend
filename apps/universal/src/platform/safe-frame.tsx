import type { PropsWithChildren, ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@rsvp/ui";

/**
 * Keeps every screen clear of the status bar, the notch / Dynamic Island, the home indicator and rounded corners.
 * It sits once at the root so no screen has to remember to do it: auth, host, guest, provider and admin all inherit it.
 * The background is the canvas token so the inset bands never show a different color.
 *
 * It is the one owner of the safe area for everything drawn inside it, on every platform (V34-b): the tab bar and the `StickyActions`
 * bar sit above it and add no inset of their own. On the web the insets are the browser's `env(safe-area-inset-*)`: 0 until the page
 * declares `viewport-fit=cover`, the iPhone's real ones after. Only what is drawn outside the frame adds its own inset: a `Modal`
 * (sheets, menus, dialogs) is a separate layer, so its sheet keeps `useSheetBottom` from `@rsvp/ui`.
 */
export function SafeFrame({ children }: PropsWithChildren): ReactNode {
  const { palette } = useTheme();
  return (
    <SafeAreaView edges={["top", "right", "bottom", "left"]} style={{ flex: 1, backgroundColor: palette.canvas }}>
      {children}
    </SafeAreaView>
  );
}
