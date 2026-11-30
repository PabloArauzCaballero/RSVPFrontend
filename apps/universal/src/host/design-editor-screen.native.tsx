import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest, WebViewHttpErrorEvent } from "react-native-webview/lib/WebViewTypes";
import { spacing } from "@rsvp/design-tokens";
import { NavIcon, fonts, useColors } from "@rsvp/ui";
import { useAuth } from "../auth/auth-context";
import { useLocale, useT } from "../platform/providers";
import { appOrigin } from "../platform/site-origin";
import { LoadingContent } from "../platform/loading-content";
import { useLeaveGuard } from "./leave-guard";
import { ActionButton, EmptyState, Notice } from "./ui";
import type { ScreenProps } from "./gate";
import { HOST_ROUTES, withCelebration } from "./routes";
import { decideEditorNavigation, editorUrl, parseEditorMessage, renewScript, sessionScript } from "./embedded-editor-model";

const SECURE_WEBVIEW = {
  javaScriptEnabled: true,
  domStorageEnabled: true,
  allowFileAccess: false,
  allowUniversalAccessFromFileURLs: false,
  setSupportMultipleWindows: false,
  mixedContentMode: "never",
  sharedCookiesEnabled: false,
  thirdPartyCookiesEnabled: false,
  allowsLinkPreview: false,
  // The editor uploads photos from the library: the web view needs the picker, nothing else.
  allowsInlineMediaPlayback: true,
  // The editor fits its page to the screen and scrolls its own panels: the page itself never bounces or zooms under the finger.
  bounces: false,
  overScrollMode: "never",
  setBuiltInZoomControls: false
} as const;

/** The smallest target a finger hits reliably (Apple HIG 44 pt, Material 48 dp ≈ the same on screen). */
const MIN_TOUCH = 44;

/**
 * The library sends to the system browser EVERY address outside this list, inner frames included and before asking `onShould`: with only
 * the app's origin, the preview the editor embeds from the public site opened Safari on its own. `onShould` is the one that decides:
 * the page itself never leaves the app's origin and an inner frame loads in place.
 */
const EDITOR_WHITELIST = ["https://*", "http://*"];

type Phase = "loading" | "ready" | "failed" | "signedOut";

/**
 * iOS and Android (decision 10, 29-nov): the SAME web editor, inside the app, already signed in. The app hands the page its
 * short-lived access token in a script before it loads (never in the address, never logged) and answers when the page asks for
 * a new one. «Volver» asks first when the editor says it holds edits the server does not have yet; preview and publish are the
 * editor's own panels, so they work as on the web.
 */
export function DesignEditorScreen({ celebrationId, onNavigate }: ScreenProps): ReactNode {
  const t = useT();
  const auth = useAuth();
  const colors = useColors();
  const canvas = colors.canvas;
  const origin = useMemo(() => appOrigin(), []);
  const webview = useRef<WebView>(null);
  const unsaved = useRef(false);
  const allowLeave = useRef(false);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);

  // The session changes identity every time it renews: the page is opened once per attempt and never reloaded because of it.
  const fresh = useRef(auth.freshAccessToken);
  fresh.current = auth.freshAccessToken;
  const freshAccessToken = useCallback(() => fresh.current(), []);
  useEffect(() => {
    let live = true;
    setToken(undefined);
    setPhase("loading");
    unsaved.current = false;
    void freshAccessToken().then((value) => { if (!live) return; setToken(value); if (value === null) setPhase("signedOut"); }).catch(() => { if (live) setPhase("failed"); });
    return () => { live = false; };
  }, [freshAccessToken, attempt]);

  const leave = useCallback((): void => { allowLeave.current = true; onNavigate(withCelebration(HOST_ROUTES.templates, celebrationId)); }, [onNavigate, celebrationId]);
  const leaveText = useMemo(() => ({ title: t("designEditor.native.leaveTitle"), body: t("designEditor.native.leaveBody"), stay: t("designEditor.native.stay"), leave: t("designEditor.native.leave") }), [t]);
  // «Volver» asks first when there are edits not saved yet; the system's own ways out (swipe, hardware back) are held by the guard.
  const back = useCallback((): void => {
    if (!unsaved.current) { leave(); return; }
    Alert.alert(leaveText.title, leaveText.body, [{ text: leaveText.stay, style: "cancel" }, { text: leaveText.leave, style: "destructive", onPress: leave }]);
  }, [leave, leaveText]);
  useLeaveGuard({ unsaved, allow: allowLeave, text: leaveText });

  const locale = useLocale();
  const before = useMemo(() => (token ? sessionScript(origin, token, locale) : undefined), [origin, token, locale]);
  const onShould = useCallback((request: ShouldStartLoadRequest): boolean => {
    if (request.isTopFrame === false) return true;
    const decision = decideEditorNavigation(request.url, origin);
    if (decision.kind === "external") void Linking.openURL(decision.url);
    return decision.kind === "allow";
  }, [origin]);
  const onMessage = useCallback((event: WebViewMessageEvent): void => {
    // Only the editor's own page speaks: a frame from elsewhere inside it does not.
    if (decideEditorNavigation(event.nativeEvent.url, origin).kind !== "allow") return;
    const message = parseEditorMessage(event.nativeEvent.data);
    if (message?.kind === "dirty") unsaved.current = message.dirty;
    else if (message?.kind === "signedOut") setPhase("signedOut");
    else if (message?.kind === "needSession") void freshAccessToken().then((value) => webview.current?.injectJavaScript(renewScript(value))).catch(() => webview.current?.injectJavaScript(renewScript(null)));
  }, [freshAccessToken, origin]);

  if (!celebrationId) return <View style={{ padding: spacing[6] }}><EmptyState illustration="invitation" title={t("designEditor.title")} body={t("designEditor.noCelebration")} /></View>;
  const stopped = phase === "failed" || phase === "signedOut";
  return (
    <View style={{ flex: 1, backgroundColor: canvas }}>
      {/* M6: one thin row, not a bordered button in a padded band: the editor inside gets the height (the page draws no frame of its own). */}
      <View style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing[1], borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface }}>
        <Pressable onPress={back} testID="editor-back" accessibilityRole="button" accessibilityLabel={t("designEditor.native.back")} hitSlop={4} style={({ pressed }) => ({ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[1], paddingHorizontal: spacing[2], borderRadius: 8, opacity: pressed ? 0.6 : 1 })}>
          <NavIcon name="back" size={22} color={colors.text} />
          <Text style={{ fontFamily: fonts.sans, fontWeight: "500", fontSize: 16, color: colors.text }}>{t("designEditor.native.back")}</Text>
        </Pressable>
      </View>
      {stopped ? (
        <View style={{ padding: spacing[6], gap: spacing[4] }}>
          <Notice kind="error">{phase === "signedOut" ? t("designEditor.native.signedOut") : t("designEditor.native.failed")}</Notice>
          <ActionButton icon="refresh" variant="secondary" label={t("designEditor.native.retry")} onPress={() => setAttempt((value) => value + 1)} testID="editor-retry" />
        </View>
      ) : token ? (
        <View style={{ flex: 1 }}>
          <WebView
            {...SECURE_WEBVIEW}
            ref={webview}
            key={attempt}
            testID="design-editor-webview"
            accessible
            accessibilityLabel={t("designEditor.native.frame")}
            source={{ uri: editorUrl(origin, celebrationId) }}
            originWhitelist={EDITOR_WHITELIST}
            onShouldStartLoadWithRequest={onShould}
            {...(before ? { injectedJavaScriptBeforeContentLoaded: before } : {})}
            injectedJavaScriptForMainFrameOnly
            onMessage={onMessage}
            onLoadStart={() => setPhase("loading")}
            onLoadEnd={() => setPhase((current) => (current === "failed" ? current : "ready"))}
            onError={() => setPhase("failed")}
            onHttpError={(event: WebViewHttpErrorEvent) => { if (event.nativeEvent.statusCode >= 400) setPhase("failed"); }}
            style={{ flex: 1, backgroundColor: canvas }}
            containerStyle={{ backgroundColor: canvas }}
          />
          {phase === "loading" ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: canvas }}><LoadingContent kind="form" /></View> : null}
        </View>
      ) : <LoadingContent kind="form" />}
    </View>
  );
}
