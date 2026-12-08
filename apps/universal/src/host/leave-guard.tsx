import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren, type ReactNode, type RefObject } from "react";
import { Alert, Platform } from "react-native";
import { useNavigation } from "expo-router";
import { useT } from "../platform/providers";
import { pathOf, stackRoutePath } from "../platform/stack-navigation";
import { ConfirmDialog } from "./ui";

interface LeaveText { readonly title: string; readonly body: string; readonly stay: string; readonly leave: string }
interface GuardedRoute { readonly key: string; readonly name: string; readonly params?: object }
/** What a `beforeRemove` listener receives: the action that would close the route, the route it closes (`target`) and the way to stop it. */
interface BeforeRemove { readonly target?: string; readonly data: { readonly action: object }; preventDefault(): void }
/** The part of a route's navigation the guard uses (Expo Router's `useNavigation`; the test stub has the same shape). */
interface GuardedNavigation {
  addListener(event: "beforeRemove", listener: (event: BeforeRemove) => void): () => void;
  dispatch?(action: object): void;
  getState?(): { readonly routes: readonly GuardedRoute[] } | undefined;
}

type AskToLeave = (text: LeaveText, leave: () => void) => void;
const LeaveGuardContext = createContext<AskToLeave | null>(null);

/**
 * The one «Hay cambios sin guardar» dialog of the web app: the app's own `ConfirmDialog` with «Salir sin guardar» and «Seguir editando»,
 * the same dialog Traducciones asks with (`translation-editor.tsx`). It opens with the focus on «Seguir editando», so Escape keeps
 * what was typed, and closing gives the focus back to the control that asked to leave. It lives with the app's providers, so a screen that is closing can
 * still ask through it. Native asks with the system alert instead (`useLeaveGuard`).
 */
export function LeaveGuardProvider({ children }: PropsWithChildren): ReactNode {
  const [asking, setAsking] = useState<{ readonly text: LeaveText; readonly leave: () => void } | null>(null);
  const ask = useCallback<AskToLeave>((text, leave) => { setAsking({ text, leave }); }, []);
  return (
    <LeaveGuardContext.Provider value={ask}>
      {children}
      <ConfirmDialog visible={asking !== null} still danger title={asking?.text.title ?? ""} body={asking?.text.body ?? ""} confirmLabel={asking?.text.leave ?? ""} cancelLabel={asking?.text.stay ?? ""}
        confirmTestID="leave-guard-leave" cancelTestID="leave-guard-stay" focusCancel onCancel={() => setAsking(null)} onConfirm={() => { const leave = asking?.leave; setAsking(null); leave?.(); }} />
    </LeaveGuardContext.Provider>
  );
}

/**
 * The browser's back button already moved the address to the previous entry when React Navigation asks the screen (`popstate`, then
 * `beforeRemove`). Stopping the removal leaves the screen on view under another screen's address, so the guard steps forward again
 * to the entry of the screen that stayed. Expo Router reads that entry back (`history.listen`) and finds the same state, so nothing
 * else moves. The app's own navigation (the bar, a link, changing the celebration) never touches the address before the removal.
 */
function keepAddressOf(route: GuardedRoute | undefined): void {
  if (typeof window === "undefined" || !route) return;
  if (pathOf(window.location.pathname) !== stackRoutePath(route)) window.history.forward();
}

/**
 * Stops every way of closing the screen (the iOS edge swipe, the Android back button, the browser's back, and the app's own
 * navigation: going back to an open screen closes the ones above it, `platform/stack-navigation.ts`) while `unsaved` says the
 * screen holds edits the server does not have. `allow` lets one confirmed exit through.
 * It asks first, and on «Salir sin guardar» replays the very action it stopped: on the web with the app's dialog (`LeaveGuardProvider`),
 * on iOS and Android with the system alert. Either way the person reads `text.stay` and `text.leave`.
 */
export function useLeaveGuard({ unsaved, allow, text }: { readonly unsaved: RefObject<boolean>; readonly allow: RefObject<boolean>; readonly text: LeaveText }): void {
  const navigation = useNavigation() as unknown as GuardedNavigation;
  const ask = useContext(LeaveGuardContext);
  useEffect(() => navigation.addListener("beforeRemove", (event) => {
    if (!unsaved.current || allow.current) return;
    event.preventDefault();
    const leave = (): void => { allow.current = true; navigation.dispatch?.(event.data.action); };
    if (Platform.OS === "web") {
      if (!ask) throw new Error("Wrap the app in <LeaveGuardProvider> (AppProviders does)");
      keepAddressOf(navigation.getState?.()?.routes.find((route) => route.key === event.target));
      ask(text, leave);
      return;
    }
    Alert.alert(text.title, text.body, [
      { text: text.stay, style: "cancel" },
      { text: text.leave, style: "destructive", onPress: leave }
    ]);
  }), [navigation, ask, unsaved, allow, text]);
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
