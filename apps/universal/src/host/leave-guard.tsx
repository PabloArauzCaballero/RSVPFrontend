import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Alert, Platform } from "react-native";
import { useNavigation } from "expo-router";
import { useT } from "../platform/providers";

interface LeaveText { readonly title: string; readonly body: string; readonly stay: string; readonly leave: string }
/** The part of a route's navigation the guard uses (Expo Router's `useNavigation`; the test stub has the same shape). */
interface GuardedNavigation {
  addListener(event: "beforeRemove", listener: (event: { readonly data: { readonly action: object }; preventDefault(): void }) => void): () => void;
  dispatch?(action: object): void;
}

/**
 * Stops every way of closing the screen (the iOS edge swipe, the Android back button, the browser's back, and the app's own
 * navigation: going back to an open screen closes the ones above it, `platform/stack-navigation.ts`) while `unsaved` says the
 * screen holds edits the server does not have. `allow` lets one confirmed exit through.
 * Native asks with the system alert and, on «Leave», replays the very action it stopped. The web asks with the browser's own
 * confirmation, which answers at once, so the action simply goes on or is stopped.
 */
export function useLeaveGuard({ unsaved, allow, text }: { readonly unsaved: RefObject<boolean>; readonly allow: RefObject<boolean>; readonly text: LeaveText }): void {
  const navigation = useNavigation() as unknown as GuardedNavigation;
  useEffect(() => navigation.addListener("beforeRemove", (event) => {
    if (!unsaved.current || allow.current) return;
    if (Platform.OS === "web") {
      const confirm = typeof window === "undefined" ? undefined : window.confirm?.bind(window);
      if (confirm && !confirm(`${text.title}\n\n${text.body}`)) event.preventDefault();
      return;
    }
    event.preventDefault();
    Alert.alert(text.title, text.body, [
      { text: text.stay, style: "cancel" },
      { text: text.leave, style: "destructive", onPress: () => { allow.current = true; navigation.dispatch?.(event.data.action); } }
    ]);
  }), [navigation, unsaved, allow, text.title, text.body, text.stay, text.leave]);
}

/**
 * A form screen with edits not saved yet (`unsaved`): closing it asks first, so nothing typed is lost in silence
 * (`docs/progress/DECISIONS.md`, rendimiento móvil). Saving or emptying the form lets it close freely again.
 */
export function useUnsavedChangesGuard(unsaved: boolean): void {
  const t = useT();
  const unsavedRef = useRef(unsaved);
  unsavedRef.current = unsaved;
  const allow = useRef(false);
  const text = useMemo(() => ({ title: t("host.editor.leaveTitle"), body: t("host.editor.leaveBody"), stay: t("host.editor.stay"), leave: t("host.editor.leave") }), [t]);
  useLeaveGuard({ unsaved: unsavedRef, allow, text });
}
