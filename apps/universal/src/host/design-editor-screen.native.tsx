import { useCallback, useMemo, useRef, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useNavigation } from "expo-router";
import { spacing } from "@rsvp/design-tokens";
import { useT } from "../platform/providers";
import { useScreenFocused } from "../platform/screen-arrival";
import { useLeaveGuard } from "./leave-guard";
import { EmptyState } from "./ui";
import type { ScreenProps } from "./gate";
import { HOST_ROUTES, withCelebration } from "./routes";
import { DesignEditorData } from "./design-editor-data";
import { EditorFrame, EditorHeader } from "./native-editor/editor-frame";
import { NativeDesignEditor } from "./native-editor/native-editor";
import { CelebrationBarFor, CelebrationChooserHere } from "./celebration-switcher";

/** What the navigator offers to go back with (React Navigation); absent in a bare test route. */
interface BackNavigation { readonly canGoBack?: () => boolean; readonly goBack?: () => void }

/**
 * iOS and Android (owner's decision, 30-nov): the invitation editor is a native screen, no longer the web page inside a web view.
 * It loads the same data (`DesignEditorData`), runs the same reducer, autosaver and operations as the web editor and saves the same
 * v2 document through the same API. It covers the app's bars while open: one navigation bar with the standard back.
 */
export function DesignEditorScreen({ celebrationId, onNavigate, onChooseCelebration, debounceMs }: ScreenProps & { /** Tests: a shorter wait before saving. */ readonly debounceMs?: number }): ReactNode {
  const t = useT();
  const { focused } = useScreenFocused();
  const navigation = useNavigation() as unknown as BackNavigation;
  const unsaved = useRef(false);
  const allowLeave = useRef(false);
  // Back from the editor returns to where the host came from (the standard back); opened from a link, to the templates screen.
  const leave = useCallback((): void => {
    allowLeave.current = true;
    if (navigation.canGoBack?.() && navigation.goBack) navigation.goBack();
    else onNavigate(withCelebration(HOST_ROUTES.templates, celebrationId));
  }, [navigation, onNavigate, celebrationId]);
  // Before the editor is open there is nothing to lose: back leaves at once. The editor routes it through its own check.
  const backRef = useRef<() => void>(leave);
  backRef.current = leave;
  const onBack = useCallback(() => backRef.current(), []);
  const leaveText = useMemo(() => ({ title: t("designEditor.native.leaveTitle"), body: t("designEditor.native.leaveBody"), stay: t("designEditor.native.stay"), leave: t("designEditor.native.leave") }), [t]);
  useLeaveGuard({ unsaved, allow: allowLeave, text: leaveText });

  const framed = (content: ReactNode): ReactNode => (
    <View style={{ flex: 1 }}>
      <EditorHeader onBack={leave} />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">{content}</ScrollView>
    </View>
  );
  return (
    <EditorFrame visible={focused} onBack={onBack}>
      {!celebrationId ? framed(<View style={{ padding: spacing[6], gap: spacing[4] }}><EmptyState illustration="invitation" title={t("designEditor.title")} body={t("designEditor.noCelebration")} /><CelebrationChooserHere path={HOST_ROUTES.design} onNavigate={onNavigate} onChoose={onChooseCelebration} /></View>) : (
        <DesignEditorData celebrationId={celebrationId} frame={framed}>
          {(sources) => <NativeDesignEditor key={sources.record.id} sources={sources} context={<CelebrationBarFor celebration={sources.celebration} path={HOST_ROUTES.design} onNavigate={onNavigate} />} onLeave={leave} backRef={backRef} unsavedRef={unsaved} {...(debounceMs === undefined ? {} : { debounceMs })} />}
        </DesignEditorData>
      )}
    </EditorFrame>
  );
}
