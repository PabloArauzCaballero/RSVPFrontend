import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, PanResponder, Platform, Pressable, ScrollView, Text, View } from "react-native";
import type { SaveStatus } from "@rsvp/design-editor/core";
import type { PreviewFocus } from "@rsvp/celebration-theme/model";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { NavIcon, useColors, StatefulPressable } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { ActionButton, useStyles } from "../ui";
import { DesignLivePreview } from "../design-live-preview";
import { toEditable, type DesignEditorSources } from "../design-editor-data";
import { useDesignSession, type DesignSession } from "./use-design-session";
import { EditorHeader, useInsets, useKeyboardOpen } from "./editor-frame";
import { IconButton, smallText, TOUCH } from "./parts";
import { TemplatesTool } from "./templates-tool";
import { TextsTool } from "./texts-tool";
import { SectionsTool } from "./sections-tool";
import { StyleTool } from "./style-tool";
import { PublishTool } from "./publish-tool";

/** The tools of the native editor, in the order of the bottom bar. */
export const NATIVE_TOOLS = ["templates", "texts", "sections", "style", "publish"] as const;
export type NativeTool = (typeof NATIVE_TOOLS)[number];
const TOOL_ICON: Readonly<Record<NativeTool, string>> = { templates: "catalog", texts: "text", sections: "rows", style: "brush", publish: "share" };
/**
 * The bottom bar (V-E): iOS's own tab bar height (49 pt) for an icon and a one-line label, five tools of exactly the same width, and
 * under it the home indicator's strip (the safe area) in the bar's colour, as every iOS tab bar does.
 */
export const TAB_BAR_HEIGHT = 49;
/** The label grows with the system text size up to this much and no further, like iOS's own tab bars, so five names always fit. */
const TAB_LABEL_MAX_SCALE = 1.3;
/** While the keyboard is up the sheet takes three quarters of what is left, so the field and its note fit above the keys. */
const SHEET_SHARE = { resting: 1, typing: 3, expanded: 6 } as const;
/** How far (pt) the handle must travel to count as a drag and not a slip of the finger. */
const DRAG_THRESHOLD = 30;

const UNSAVED: ReadonlySet<SaveStatus["kind"]> = new Set(["dirty", "saving", "retrying", "conflict", "rejected"]);

function statusLine(status: SaveStatus, t: ReturnType<typeof useT>): string {
  switch (status.kind) {
    case "saved": return t("designEditor.native.status.saved");
    case "dirty": return t("designEditor.native.status.dirty");
    case "saving": return t("designEditor.native.status.saving");
    case "retrying": return t("designEditor.native.status.retrying");
    case "conflict": case "rejected": return t("designEditor.native.status.stopped");
  }
}

/** What stopped saving (or the gifts guard refused), with the way out: the same states and words as the web editor. */
function EditorBanner({ session, onReloadAsk }: { readonly session: DesignSession; readonly onReloadAsk: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const box = { marginHorizontal: spacing[3], marginTop: spacing[2], padding: spacing[3], gap: spacing[2], borderRadius: radius.md, borderWidth: 1, borderColor: palette.danger, backgroundColor: palette.dangerBg } as const;
  const refusal = session.state.refusal;
  if (refusal) {
    const reasons = [...new Set(refusal.map((issue) => issue.code))].map((code) => t(`designEditor.refusal.${code}`)).join(" ");
    return (
      <View role="alert" style={box} testID="editor-refusal">
        <Text style={styles.itemTitle}>{t("designEditor.refusal.title")}</Text>
        <Text style={[styles.body, smallText]}>{reasons}</Text>
        <Pressable accessibilityRole="button" onPress={session.dismissRefusal} style={{ minHeight: TOUCH, justifyContent: "center", alignSelf: "flex-start" }}><Text style={[styles.body, { fontWeight: "600" }]}>{t("designEditor.refusal.dismiss")}</Text></Pressable>
      </View>
    );
  }
  const status = session.status;
  if (status.kind === "conflict") {
    return (
      <View role="alert" style={box} testID="editor-conflict">
        <Text style={styles.itemTitle}>{t("designEditor.notice.conflict.title")}</Text>
        <Text style={[styles.body, smallText]}>{t("designEditor.notice.conflict.body")}</Text>
        <ActionButton icon="refresh" variant="secondary" label={t("designEditor.notice.conflict.load")} onPress={onReloadAsk} testID="editor-load-newer" />
      </View>
    );
  }
  if (status.kind !== "rejected") return null;
  const which = status.status === 401 ? "signIn" : status.status === 403 ? "forbidden" : "rejected";
  const body = which === "rejected" ? (() => { const code = status.status === 413 ? "DESIGN_TOO_LARGE" : status.code ?? ""; const wanted = `designEditor.notice.code.${code}`; const text = t(wanted); return code !== "" && text !== wanted ? text : t("designEditor.notice.rejected.body"); })() : t(`designEditor.notice.${which}.body`);
  return (
    <View role="alert" style={box} testID={`editor-${which}`}>
      <Text style={styles.itemTitle}>{t(`designEditor.notice.${which}.title`)}</Text>
      <Text style={[styles.body, smallText]}>{body}</Text>
      {which !== "forbidden" ? <ActionButton icon="refresh" variant="secondary" label={t("designEditor.native.retry")} onPress={session.retry} testID="editor-retry-save" /> : null}
    </View>
  );
}

/**
 * iOS and Android: the invitation editor as a native screen. The real invitation is on top (the site's own renderer with the draft in
 * memory) edge to edge, at the phone's own width and with its own scroll, exactly as a guest's phone shows it (V-E: no frame, no
 * scaling); the tools in a bar at the bottom and each tool in a half-height sheet over it, so the invitation stays in view while it
 * changes. It runs the web editor's reducer, autosaver and operations on the same v2 document, so a change made here saves the same
 * document the web saves for the same change.
 */
export function NativeDesignEditor({ sources, onLeave, backRef, unsavedRef, debounceMs, context }: {
  readonly sources: DesignEditorSources;
  readonly onLeave: () => void;
  /** Where the frame's back (the bar's «Atrás» and Android's back button) is routed while the editor is open. */
  readonly backRef: { current: () => void };
  /** Mirrors whether the server lacks edits, for the navigator's own exits (the leave guard). */
  readonly unsavedRef: { current: boolean };
  readonly debounceMs?: number;
  /** Which celebration this design is, under the navigation bar (the large celebration bar of «Mi invitación»). Hidden while typing. */
  readonly context?: ReactNode;
}): ReactNode {
  const t = useT();
  const palette = useColors();
  const styles = useStyles();
  const insets = useInsets();
  const typing = useKeyboardOpen();
  // The session belongs to the design it opened: a refetch of the record (the screen was refocused) must not restart it.
  const [source] = useState(() => toEditable(sources.record));
  const session = useDesignSession({ source, gateway: sources.gateway, versions: sources.versions, onReload: sources.reload, ...(debounceMs === undefined ? {} : { debounceMs }) });
  const [tool, setToolState] = useState<NativeTool | null>(null);
  // The sheet rests at half height; its handle (tap or drag) raises it to almost the whole screen for long tools on small phones.
  const [expanded, setExpanded] = useState(false);
  const setTool = useCallback((next: NativeTool | null): void => { setToolState(next); if (next === null) setExpanded(false); }, []);
  const dragState = useRef({ expanded, setTool, setExpanded });
  dragState.current = { expanded, setTool, setExpanded };
  const drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 6,
    onPanResponderRelease: (_event, gesture) => {
      const state = dragState.current;
      if (gesture.dy < -DRAG_THRESHOLD) state.setExpanded(true);
      else if (gesture.dy > DRAG_THRESHOLD) { if (state.expanded) state.setExpanded(false); else state.setTool(null); }
    }
  }), []);
  /** The section the host just switched or moved: the preview scrolls to it so the change is seen. */
  const [focus, setFocus] = useState<PreviewFocus | undefined>(undefined);
  // Every switch or move raises the counter, so moving the same section twice follows it twice.
  const focusOn = useCallback((section: string) => setFocus((current) => ({ section, seq: (current?.seq ?? 0) + 1 })), []);
  const scroll = useRef<ScrollView>(null);

  const unsaved = UNSAVED.has(session.status.kind);
  unsavedRef.current = unsaved;
  const { flush } = session;
  const leaveText = useMemo(() => ({ title: t("designEditor.native.leaveTitle"), body: t("designEditor.native.leaveBody"), stay: t("designEditor.native.stay"), leave: t("designEditor.native.leave") }), [t]);
  const back = useCallback((): void => {
    // A pending debounce is sent now; only edits the server refused or could not take stop the way out.
    // The answer comes from the saver after the flush: the render that would update `unsavedRef` has not happened yet.
    void flush().then((kind) => {
      if (!UNSAVED.has(kind)) { onLeave(); return; }
      Alert.alert(leaveText.title, leaveText.body, [{ text: leaveText.stay, style: "cancel" }, { text: leaveText.leave, style: "destructive", onPress: onLeave }]);
    });
  }, [flush, onLeave, leaveText]);
  backRef.current = back;
  useEffect(() => { scroll.current?.scrollTo?.({ y: 0, animated: false }); }, [tool]);

  const askReload = (): void => {
    Alert.alert(t("designEditor.notice.conflict.confirmTitle"), t("designEditor.notice.conflict.confirmBody"), [
      { text: t("designEditor.notice.conflict.cancel"), style: "cancel" },
      { text: t("designEditor.notice.conflict.confirm"), style: "destructive", onPress: () => { void session.loadNewer().then((done) => { if (!done) Alert.alert(t("designEditor.notice.conflict.failed")); }); } }
    ]);
  };
  const name = (id: NativeTool): string => t(`designEditor.native.tools.${id}`);
  const stopped = session.status.kind === "conflict" || session.status.kind === "rejected";

  return (
    <View style={{ flex: 1 }}>
      <EditorHeader onBack={back} status={statusLine(session.status, t)} statusTone={stopped || session.status.kind === "retrying" ? "danger" : "muted"}
        right={<><IconButton icon="undo" label={t("designEditor.history.undo")} disabled={!session.canUndo} onPress={session.undo} testID="editor-undo" /><IconButton icon="redo" label={t("designEditor.history.redo")} disabled={!session.canRedo} onPress={session.redo} testID="editor-redo" /></>} />
      {context && !typing ? <View style={{ paddingHorizontal: spacing[3], paddingTop: spacing[2] }} testID="editor-celebration">{context}</View> : null}
      <EditorBanner session={session} onReloadAsk={askReload} />
      {/* The guest's view, edge to edge: the page scrolls inside this box and its own fixed buttons sit on the box's bottom edge. */}
      <View style={{ flex: 1, overflow: "hidden" }} testID="editor-preview">
        <DesignLivePreview celebration={sources.celebration} eventType={sources.eventType} document={session.document} canvas="mobile" fill {...(focus ? { focus } : {})} />
      </View>
      {tool ? (
        <View style={{ flex: expanded ? SHEET_SHARE.expanded : typing ? SHEET_SHARE.typing : SHEET_SHARE.resting, marginTop: spacing[2], backgroundColor: palette.surface, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4, borderWidth: 1, borderBottomWidth: 0, borderColor: palette.border, overflow: "hidden" }}
          role="tabpanel" aria-label={name(tool)} testID={`sheet-${tool}`}>
          <Pressable {...drag.panHandlers} accessibilityRole="button" accessibilityLabel={expanded ? t("designEditor.native.sheet.shrink") : t("designEditor.native.sheet.grow")} accessibilityState={{ expanded }} aria-expanded={expanded}
            onPress={() => setExpanded((value) => !value)} testID="sheet-handle" style={{ height: TOUCH, alignSelf: "stretch", alignItems: "center", justifyContent: "center" }}>
            <View aria-hidden style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: palette.fieldBorder }} />
          </Pressable>
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: spacing[4], paddingRight: spacing[1] }}>
            <Text accessibilityRole="header" style={[styles.subtitle, { flex: 1 }]}>{name(tool)}</Text>
            <IconButton icon="close" label={t("designEditor.native.tools.close", { tool: name(tool) })} onPress={() => setTool(null)} testID="sheet-close" />
          </View>
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"} automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ paddingHorizontal: spacing[4], paddingBottom: spacing[6], gap: spacing[4] }}>
            {tool === "templates" ? <TemplatesTool session={session} sources={sources} /> : null}
            {tool === "texts" ? <TextsTool session={session} /> : null}
            {tool === "sections" ? <SectionsTool session={session} onFocus={focusOn} /> : null}
            {tool === "style" ? <StyleTool session={session} tags={sources.tags} media={sources.media} /> : null}
            {tool === "publish" ? <PublishTool session={session} sources={sources} /> : null}
          </ScrollView>
        </View>
      ) : null}
      {/* While typing, the keys take the bar's place: the sheet and the field get the room. */}
      {typing ? null : (
        <View role="tablist" aria-label={t("designEditor.native.tools.label")} testID="editor-toolbar"
          style={{ flexDirection: "row", alignItems: "stretch", paddingBottom: insets.bottom, borderTopWidth: 1, borderTopColor: palette.border, backgroundColor: palette.surface }}>
          {NATIVE_TOOLS.map((id) => {
            const active = tool === id;
            const ink = active ? palette.primary : palette.textMuted;
            return (
              // Five equal columns whatever the names say (flexBasis 0): the bar always spans the width and no label pushes another.
              <StatefulPressable key={id} accessibilityRole="tab" role="tab" accessibilityState={{ selected: active }} aria-selected={active} accessibilityLabel={name(id)} testID={`tool-${id}`}
                onPress={() => setTool(active ? null : id)}
                style={({ pressed }) => ({ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: Math.max(TAB_BAR_HEIGHT, TOUCH), paddingTop: spacing[1], paddingBottom: 2, paddingHorizontal: 2, alignItems: "center", justifyContent: "center", gap: 2, opacity: pressed ? 0.6 : 1 })}>
                <NavIcon name={TOOL_ICON[id]} size={24} color={ink} />
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE}
                  style={{ alignSelf: "stretch", textAlign: "center", fontSize: typography.fontSize.xs, lineHeight: typography.lineHeight.xs, fontWeight: active ? "600" : "500", color: ink }}>{name(id)}</Text>
              </StatefulPressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
