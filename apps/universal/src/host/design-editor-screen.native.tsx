import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, BackHandler, Linking, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest, WebViewHttpErrorEvent } from "react-native-webview/lib/WebViewTypes";
import { spacing } from "@rsvp/design-tokens";
import { useColors } from "@rsvp/ui";
import { useAuth } from "../auth/auth-context";
import { useT } from "../platform/providers";
import { appOrigin } from "../platform/site-origin";
import { LoadingContent } from "../platform/loading-content";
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
  allowsInlineMediaPlayback: true
} as const;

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
  const canvas = useColors().canvas;
  const origin = useMemo(() => appOrigin(), []);
  const webview = useRef<WebView>(null);
  const unsaved = useRef(false);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);

  const { freshAccessToken } = auth;
  useEffect(() => {
    let live = true;
    setToken(undefined);
    setPhase("loading");
    void freshAccessToken().then((value) => { if (!live) return; setToken(value); if (value === null) setPhase("signedOut"); }).catch(() => { if (live) setPhase("failed"); });
    return () => { live = false; };
  }, [freshAccessToken, attempt]);

  const leave = useCallback((): void => { onNavigate(withCelebration(HOST_ROUTES.templates, celebrationId)); }, [onNavigate, celebrationId]);
  const back = useCallback((): boolean => {
    if (!unsaved.current) { leave(); return true; }
    Alert.alert(t("designEditor.native.leaveTitle"), t("designEditor.native.leaveBody"), [
      { text: t("designEditor.native.stay"), style: "cancel" },
      { text: t("designEditor.native.leave"), style: "destructive", onPress: leave }
    ]);
    return true;
  }, [leave, t]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", back);
    return () => subscription.remove();
  }, [back]);

  const before = useMemo(() => (token ? sessionScript(origin, token) : undefined), [origin, token]);
  const onShould = useCallback((request: ShouldStartLoadRequest): boolean => {
    if (request.isTopFrame === false) return true;
    const decision = decideEditorNavigation(request.url, origin);
    if (decision.kind === "external") void Linking.openURL(decision.url);
    return decision.kind === "allow";
  }, [origin]);
  const onMessage = useCallback((event: WebViewMessageEvent): void => {
    const message = parseEditorMessage(event.nativeEvent.data);
    if (message?.kind === "dirty") unsaved.current = message.dirty;
    else if (message?.kind === "needSession") void freshAccessToken().then((value) => webview.current?.injectJavaScript(renewScript(value))).catch(() => webview.current?.injectJavaScript(renewScript(null)));
  }, [freshAccessToken]);

  if (!celebrationId) return <View style={{ padding: spacing[6] }}><EmptyState illustration="invitation" title={t("designEditor.title")} body={t("designEditor.noCelebration")} /></View>;
  const stopped = phase === "failed" || phase === "signedOut";
  return (
    <View style={{ flex: 1, backgroundColor: canvas }}>
      <View style={{ padding: spacing[3], alignItems: "flex-start" }}><ActionButton icon="arrow" variant="secondary" label={t("designEditor.native.back")} onPress={() => { back(); }} testID="editor-back" /></View>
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
            originWhitelist={[origin]}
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
