import { useCallback, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { EditorShell } from "@rsvp/design-editor/ui";
import type { DesignRecord } from "@rsvp/query-hooks";
import { spacing } from "@rsvp/design-tokens";
import { loginHref } from "../auth/routes";
import { useLocale, useT } from "../platform/providers";
import { EmptyState } from "./ui";
import type { ScreenProps } from "./gate";
import { HOST_ROUTES, withCelebration } from "./routes";
import { EDITOR_MESSAGES } from "./embedded-editor-model";
import { isEmbedded, postToApp } from "../platform/embedded-session";
import { DesignLivePreview } from "./design-live-preview";
import { DesignEditorData, toEditable } from "./design-editor-data";
import { CelebrationBarFor, CelebrationChooserHere } from "./celebration-switcher";

/**
 * The invitation editor (plantillas F5), web. iOS and Android draw their own native editor over the same data and operations
 * (`design-editor-screen.native.tsx`). Full-bleed: it does not use the host frame because it needs the whole viewport for the canvas.
 */
export function DesignEditorScreen({ celebrationId, onNavigate, onChooseCelebration }: ScreenProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  // Inside an old app's web view the app asks before leaving with edits that are not saved yet; outside it this does nothing.
  const reportUnsaved = useCallback((dirty: boolean) => postToApp({ type: EDITOR_MESSAGES.dirty, dirty }), []);
  // The login is a real link that opens in another tab: navigating this one would unmount the editor and drop the edits not yet
  // saved, and a link (unlike window.open) cannot be turned into a same-tab navigation by a popup blocker. The session renews
  // through the refresh cookie, so "Ya entré, reintentar" saves from the tab that still holds the edits.
  const signInHref = loginHref(withCelebration(HOST_ROUTES.design, celebrationId));

  // Opened without a celebration (an arrival at «Mi invitación» with several): which one, here; with none at all, the empty state.
  if (!celebrationId) return <View style={{ padding: spacing[6], gap: spacing[4] }}><EmptyState illustration="invitation" title={t("designEditor.title")} body={t("designEditor.noCelebration")} /><CelebrationChooserHere path={HOST_ROUTES.design} onNavigate={onNavigate} onChoose={onChooseCelebration} /></View>;
  return (
    <DesignEditorData celebrationId={celebrationId}>
      {({ celebration, eventType, eventTypesReady, record, gateway, versions, templates, media, identity, tags, reload }) => {
        const livePreview = (input: { readonly document: DesignRecord["document"]; readonly canvas: "mobile" | "desktop"; readonly height?: number }): ReactNode => <DesignLivePreview celebration={celebration} eventType={eventType} document={input.document} canvas={input.canvas} {...(input.height === undefined ? {} : { height: input.height })} />;
        // Keyed by the design alone: a refetch of the record (another tab saved) must not remount the editor and drop the open history.
        // The web app's page does not scroll (the body is fixed to the viewport): the editor scrolls inside its own ScrollView, or its
        // panel, below the stage on a phone, could not be reached.
        return (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} testID="design-editor-scroll" accessibilityLabel={t("designEditor.title")} tabIndex={0}>
            {/* «Volver» lives in the editor's own bar so the editor can take the whole screen. Inside an old app's web view the app has its own «Volver»: no second one here. */}
            {/* Which celebration this design is, and the way to switch it, as on every «Mi invitación» screen (owner, 2026-12-08). */}
            <View style={{ paddingHorizontal: spacing[4], paddingTop: spacing[3] }}><CelebrationBarFor celebration={celebration} path={HOST_ROUTES.design} onNavigate={onNavigate} /></View>
            <EditorShell key={record.id} design={toEditable(record)} gateway={gateway} versions={versions} templates={templates} media={media} timeZone={celebration.timeZone} locale={locale} t={t} onReload={reload} signInHref={signInHref} onUnsavedChange={reportUnsaved} {...(isEmbedded() ? {} : { onBack: () => onNavigate(withCelebration(HOST_ROUTES.templates, celebrationId)), backLabel: t("designEditor.back") })} {...(eventTypesReady ? { preview: livePreview } : {})} eventTags={tags} {...(identity ? { identity } : {})} />
          </ScrollView>
        );
      }}
    </DesignEditorData>
  );
}
