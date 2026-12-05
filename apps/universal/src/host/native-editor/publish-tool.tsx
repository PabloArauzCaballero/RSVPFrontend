import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import type { PublishOutcome, RestoreDraftResult, VersionSummary } from "@rsvp/design-editor/core";
import { radius, spacing } from "@rsvp/design-tokens";
import { Input, NavIcon, useColors } from "@rsvp/ui";
import { useLocale, useT } from "../../platform/providers";
import { webAppOrigin } from "../../platform/site-origin";
import { ActionButton, Notice, useStyles } from "../ui";
import type { DesignEditorSources } from "../design-editor-data";
import type { DesignSession } from "./use-design-session";
import { SheetGroup, SheetStatus, smallText, TOUCH } from "./parts";

/** The web editor caps the version name at the same length. */
const LABEL_MAX = 80;
const UNSAVED_KINDS: ReadonlySet<string> = new Set(["retrying", "conflict", "rejected"]);

/**
 * V53 · why the server refused to publish, in the host's words: the editor's own sentence for a code it knows (the same ones the save notice
 * uses), otherwise a general one. The server's code never reaches the screen.
 */
function rejectedText(code: string | undefined, t: ReturnType<typeof useT>): string {
  for (const wanted of code ? [`designEditor.notice.code.${code}`, `designEditor.refusal.${code}`] : []) {
    const text = t(wanted);
    if (text !== wanted) return text;
  }
  return t("designEditor.native.publish.notPublishable");
}

/** The words of each publishing outcome: the same messages the web editor shows. */
export function outcomeText(outcome: PublishOutcome, t: ReturnType<typeof useT>): string {
  switch (outcome.kind) {
    case "published": return t("designEditor.publish.done", { version: outcome.version });
    case "unchanged": return t("designEditor.publish.unchanged");
    case "blocked": return t("designEditor.publish.blocked");
    case "conflict": return t("designEditor.publish.conflict");
    case "signIn": return t("designEditor.publish.signIn");
    case "forbidden": return t("designEditor.publish.forbidden");
    case "rejected": return rejectedText(outcome.code, t);
    case "failed": return t("designEditor.publish.failed");
  }
}

/** The words of a restore that did not happen: the same as the web editor's. */
function restoreText(outcome: Exclude<RestoreDraftResult, { kind: "unsaved" }>, version: number, t: ReturnType<typeof useT>): string {
  if (outcome.kind === "restored") return t("designEditor.publish.restored", { version });
  const why = outcome.refusal.kind;
  return why === "conflict" ? t("designEditor.publish.restoreConflict") : why === "signIn" ? t("designEditor.publish.restoreSignIn") : why === "forbidden" ? t("designEditor.publish.restoreForbidden")
    : why === "rejected" ? t("designEditor.publish.restoreInvalid") : t("designEditor.publish.restoreFailed");
}

/** A moment of the history in the celebration's zone, never the phone's. */
const when = (iso: string, timeZone: string, locale: string): string => {
  try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(iso)); } catch { return iso; }
};

type History = { readonly kind: "loading" | "error" } | { readonly kind: "ready"; readonly items: readonly VersionSummary[]; readonly nextBefore: number | null; readonly more: "idle" | "loading" | "error" };

/** The published versions, newest first, a page at a time (the server keeps 100). */
function useHistory(sources: DesignEditorSources): { readonly history: History; readonly reload: () => void; readonly loadMore: () => void } {
  const [history, setHistory] = useState<History>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const id = sources.record.id;
  useEffect(() => {
    let live = true;
    setHistory({ kind: "loading" });
    sources.versions.list(id).then((page) => { if (live) setHistory({ kind: "ready", items: page.items, nextBefore: page.nextBefore, more: "idle" }); }, () => { if (live) setHistory({ kind: "error" }); });
    return () => { live = false; };
  }, [sources.versions, id, attempt]);
  const loadMore = useCallback(() => {
    if (history.kind !== "ready" || history.nextBefore === null) return;
    const before = history.nextBefore;
    setHistory({ ...history, more: "loading" });
    sources.versions.list(id, before).then(
      (page) => setHistory((current) => {
        if (current.kind !== "ready") return current;
        const known = new Set(current.items.map((item) => item.version));
        return { kind: "ready", items: [...current.items, ...page.items.filter((item) => !known.has(item.version))], nextBefore: page.nextBefore, more: "idle" };
      }),
      () => setHistory((current) => (current.kind === "ready" ? { ...current, more: "error" } : current))
    );
  }, [history, sources.versions, id]);
  return { history, reload: useCallback(() => setAttempt((count) => count + 1), []), loadMore };
}

/**
 * «Publicar»: what the guests see is the last version published; the draft keeps saving on its own meanwhile. Below, the published
 * versions with «Restaurar» (copies one into the draft, never publishes, can be undone), and the way to the web editor for the
 * tools the phone does not have yet.
 */
export function PublishTool({ session, sources }: { readonly session: DesignSession; readonly sources: DesignEditorSources }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState<{ readonly ok: boolean; readonly text: string } | null>(null);
  const { history, reload, loadMore } = useHistory(sources);
  const stopped = session.status.kind === "conflict" || session.status.kind === "rejected";
  const busy = session.publishing || session.restoring !== null;

  const publish = async (): Promise<void> => {
    setMessage(null);
    const result = await session.publish(label);
    setMessage({ ok: result.kind === "published" || result.kind === "unchanged", text: outcomeText(result, t) });
    if (result.kind === "published") { setLabel(""); reload(); }
  };
  const restore = async (version: number, warned: boolean): Promise<void> => {
    setMessage(null);
    const outcome = await session.restore(version, warned);
    // The edits could not be saved and the host was not told: ask again, now saying so.
    if (outcome.kind === "unsaved") { ask(version, true); return; }
    setMessage({ ok: outcome.kind === "restored", text: restoreText(outcome, version, t) });
  };
  const ask = (version: number, unsaved: boolean): void => {
    Alert.alert(t("designEditor.publish.restoreLabel", { version }), unsaved ? t("designEditor.publish.confirmUnsaved", { version }) : t("designEditor.publish.confirm", { version }), [
      { text: t("designEditor.publish.cancel"), style: "cancel" },
      { text: t("designEditor.publish.confirmAction", { version }), style: "destructive", onPress: () => { void restore(version, unsaved); } }
    ]);
  };
  const web = webAppOrigin();
  const openWeb = (): void => { if (web) void Linking.openURL(`${web}/diseno?c=${encodeURIComponent(sources.celebration.id)}`); };

  return (
    <View style={{ gap: spacing[6] }}>
      <SheetGroup>
        <Text style={styles.body}>{t("designEditor.native.publish.body")}</Text>
        <Input label={t("designEditor.publish.label")} value={label} onChangeText={setLabel} maxLength={LABEL_MAX} returnKeyType="done" testID="publish-label" />
        {stopped ? <Text style={styles.muted}>{t("designEditor.native.publish.blockedHint")}</Text> : null}
        <View>
          <ActionButton icon="share" label={session.publishing ? t("designEditor.publish.busy") : t("designEditor.publish.action")} busy={session.publishing} disabled={stopped || busy} onPress={() => { void publish(); }} testID="publish-action" />
        </View>
        {message ? <View role={message.ok ? "status" : "alert"}><Notice kind={message.ok ? "success" : "error"}>{message.text}</Notice></View> : null}
      </SheetGroup>

      <SheetGroup title={t("designEditor.publish.history")} hint={t("designEditor.publish.restoreHint")}>
        {history.kind === "loading" ? <SheetStatus busy text={t("designEditor.publish.listLoading")} /> : null}
        {history.kind === "error" ? <SheetStatus text={t("designEditor.publish.listFailed")} retry={reload} retryLabel={t("designEditor.publish.retry")} /> : null}
        {history.kind === "ready" && history.items.length === 0 ? <Text style={styles.muted}>{t("designEditor.publish.empty")}</Text> : null}
        {history.kind === "ready" ? history.items.map((item) => (
          <View key={item.version} testID={`version-${item.version}`} style={{ flexDirection: "row", alignItems: "center", gap: spacing[3], paddingVertical: spacing[1], borderBottomWidth: 1, borderBottomColor: palette.border }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label}>{t("designEditor.publish.version", { version: item.version })}{item.label ? ` · ${item.label}` : ""}</Text>
              <Text style={[styles.muted, smallText]}>{when(item.createdAt, sources.celebration.timeZone, locale)}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t("designEditor.publish.restoreLabel", { version: item.version })} accessibilityState={{ disabled: busy, busy: session.restoring === item.version }} disabled={busy}
              onPress={() => ask(item.version, UNSAVED_KINDS.has(session.status.kind))} testID={`restore-${item.version}`}
              style={({ pressed }) => ({ minHeight: TOUCH, justifyContent: "center", paddingHorizontal: spacing[4], borderRadius: radius.control, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: pressed && !busy ? palette.surfaceMuted : "transparent" })}>
              {/* Busy is a lighter ink, never a faded button: text and border keep their contrast. */}
              <Text style={[styles.body, { fontWeight: "600", color: busy ? palette.textMuted : palette.text }]}>{session.restoring === item.version ? t("designEditor.publish.restoring") : t("designEditor.publish.restore")}</Text>
            </Pressable>
          </View>
        )) : null}
        {history.kind === "ready" && history.nextBefore !== null ? (
          history.more === "error" ? <SheetStatus text={t("designEditor.publish.moreFailed")} retry={loadMore} retryLabel={t("designEditor.publish.retry")} />
            : <ActionButton variant="secondary" icon="refresh" label={history.more === "loading" ? t("designEditor.publish.moreLoading") : t("designEditor.publish.more")} busy={history.more === "loading"} onPress={loadMore} testID="versions-more" />
        ) : null}
      </SheetGroup>

      {/* Only when the build names the web app: never a link that ends in a 404. */}
      {web ? <SheetGroup title={t("designEditor.native.web.title")} hint={t("designEditor.native.web.body")}>
        <Pressable accessibilityRole="link" accessibilityLabel={t("designEditor.native.web.action")} accessibilityHint={t("designEditor.native.web.hint")} onPress={openWeb} testID="open-web-editor"
          style={({ pressed }) => ({ minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[2], opacity: pressed ? 0.6 : 1 })}>
          <Text style={[styles.body, { color: palette.primary, fontWeight: "600", textDecorationLine: "underline" }]}>{t("designEditor.native.web.action")}</Text>
          <NavIcon name="arrow" size={18} color={palette.primary} />
        </Pressable>
      </SheetGroup> : null}
    </View>
  );
}
