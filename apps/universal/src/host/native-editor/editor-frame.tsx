import { useContext, useEffect, useState, type PropsWithChildren, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Text, View } from "react-native";
import { initialWindowMetrics, SafeAreaInsetsContext, SafeAreaProvider } from "react-native-safe-area-context";
import { spacing, typography } from "@rsvp/design-tokens";
import { NavIcon, useColors, StatefulPressable } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { useStyles } from "../ui";
import { TOUCH } from "./parts";

const NO_INSETS = { top: 0, bottom: 0, left: 0, right: 0 } as const;
/** The navigation bar of iOS (44 pt) plus a little air for the two-line title. */
export const HEADER_HEIGHT = 52;

/** The safe-area insets of the window (status bar, notch or Dynamic Island, home indicator); zero where there are none. */
export function useInsets(): { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number } {
  return useContext(SafeAreaInsetsContext) ?? NO_INSETS;
}

/** Whether the software keyboard is up, from the platform's own events (`will` on iOS so the layout moves with it). */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}

/**
 * The one navigation bar of the editor: the app's standard back (the shared `back` glyph and «Atrás», in the ink, size and weight of
 * the drill-down screens' back), the title with the saving state under it, and
 * whatever the editor puts on the right (undo and redo). It replaces the app's own bars while editing.
 */
export function EditorHeader({ onBack, status, statusTone = "muted", right }: { readonly onBack: () => void; readonly status?: string; readonly statusTone?: "muted" | "danger"; readonly right?: ReactNode }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  return (
    <View style={{ height: HEADER_HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing[1], borderBottomWidth: 1, borderBottomColor: palette.border, backgroundColor: palette.canvas }}>
      <StatefulPressable accessibilityRole="button" accessibilityLabel={t("designEditor.native.back")} onPress={onBack} testID="editor-back" hitSlop={4}
        style={({ pressed }) => ({ minHeight: TOUCH, minWidth: TOUCH, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing[2], opacity: pressed ? 0.6 : 1 })}>
        <NavIcon name="back" size={20} color={palette.text} />
        <Text style={[styles.body, { marginLeft: spacing[2], color: palette.text, fontSize: 16, fontWeight: "500" }]}>{t("designEditor.native.back")}</Text>
      </StatefulPressable>
      <View style={{ flex: 1, minWidth: 0, alignItems: "center" }}>
        <Text accessibilityRole="header" numberOfLines={1} style={[styles.itemTitle]}>{t("designEditor.native.title")}</Text>
        {status ? <Text testID="save-status" accessibilityLiveRegion="polite" aria-live="polite" numberOfLines={1} style={{ fontSize: typography.fontSize.xs, lineHeight: typography.lineHeight.xs, color: statusTone === "danger" ? palette.danger : palette.textMuted }}>{status}</Text> : null}
      </View>
      {/* The right side is as wide as the left one, so the title stays centred like any iOS navigation bar. */}
      <View style={{ minWidth: 88, flexDirection: "row", justifyContent: "flex-end" }}>{right}</View>
    </View>
  );
}

/**
 * The editor takes the whole screen, over the app's top and bottom bars (one navigation bar, never two). A full-screen modal is
 * how iOS and Android present an editor: the system back (Android button) goes through `onBack`, which asks first when there are
 * unsaved edits. It is shown only while its route is the one in front. No opening motion (the app's decision for overlays).
 */
export function EditorFrame({ visible, onBack, children }: PropsWithChildren<{ readonly visible: boolean; readonly onBack: () => void }>): ReactNode {
  return (
    <Modal visible={visible} animationType="none" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onBack} supportedOrientations={["portrait", "landscape"]}>
      {/* V-E · A full-screen modal is a window of its own: its safe area (status bar, notch, home indicator) is measured on it, as the
          library asks for modals, starting from the window's values so the first frame does not jump. The bottom bar reads it. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <FrameBody>{children}</FrameBody>
      </SafeAreaProvider>
    </Modal>
  );
}

function FrameBody({ children }: PropsWithChildren): ReactNode {
  const palette = useColors();
  const insets = useInsets();
  return (
    <View style={{ flex: 1, backgroundColor: palette.canvas, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }} testID="design-editor-native">
      {/* iOS does not resize the window for the keyboard: the editor makes room itself so the field being typed stays in view. */}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}
