import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { WHATSAPP_TEXT_MAX, isWhatsappPhone, whatsappLink, type MessageCase, type MessageValues } from "@rsvp/forms/whatsapp";
import { useTheme, StatefulPressable } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { openWhatsapp, type WhatsappOpenResult } from "../platform/whatsapp";
import { VISUALLY_HIDDEN } from "../platform/a11y-hint";
import { SheetButton, WhatsappFallbackContent, WhatsappSheet } from "../platform/whatsapp-fallback";
import { announcedCount, characterCount, editProblem, initialChoice, orderChoices, previewText, type MessageChoice } from "./model";

/**
 * W1-6 · MessagePicker (plan WhatsApp 04-12 §2.6, §2.7 and §2.10): before WhatsApp opens, the person picks the message and reads the
 * exact final text. Used by W4 (reply to a quote), W5 (write to a provider) and W6 (invite and remind guests); this lane ships the
 * component, its states and its tests, not a screen.
 *
 * - A radio group with the owner's default checked and labelled «Por defecto»: own templates first, then «De DOne».
 * - The preview is `renderMessage` of the shared core with the real values, in an `aria-live="polite"` region, with the n/1000 counter
 *   (announced every 100 characters, never on each key).
 * - «Editar este mensaje» (only when `editable`, flows b and c): an edit for this send only, never saved, refused when empty or over
 *   1000 characters (the core would cut it), with the error tied to the field.
 * - «Abrir WhatsApp» says who it writes to and that it leaves DOne. What follows is «Abierto en WhatsApp» or «No pudimos abrir
 *   WhatsApp», always with the message and the number to copy (PF-2: opening is never «sent»).
 */
export interface MessagePickerProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly messageCase: MessageCase;
  /** Own templates and DOne's, unresolved (with `{variables}`), in the reader's language. */
  readonly choices: readonly MessageChoice[];
  /** The owner's default for the case (`own:` or `done:`). Without it, DOne's default. */
  readonly defaultRef?: string | null | undefined;
  /** The real values of the variables (never a phone or an id: the case has no variable for them). */
  readonly values: MessageValues;
  /** The recipient in E.164, or null to pick the chat in WhatsApp. */
  readonly phoneE164: string | null;
  /** Who the message goes to, for «Abrir WhatsApp para escribir a {nombre}». */
  readonly recipientName?: string | undefined;
  /** Flows (b) and (c): the text can be edited for this send. Flow (a) never: `/r` resolves the text. */
  readonly editable?: boolean;
  /** The choices are still loading, or could not be loaded. */
  readonly state?: "ready" | "loading" | "error";
  readonly onRetryLoad?: () => void;
  /** After each attempt: W6 reports `…/opened` only for "opened"; nothing is ever marked as sent. */
  readonly onResult?: (result: WhatsappOpenResult & { readonly ref: string; readonly edited: boolean }) => void;
  /**
   * W6 · flow (b): the backend renders the final text (it holds the guest's personal link) and builds the link (§2.1 b). Without it the
   * picker renders and links locally, as in (a) and (c).
   */
  readonly server?: ServerFlow;
  /**
   * W5 · flow (a): the person writes to a provider through `/r/{listingId}` (the lead is counted and the provider's number never reaches the
   * client), so the caller opens that link with the chosen template instead of a `wa.me` built here. It must not throw: a refusal is "failed".
   * The text is the preview, shown and copied by the fallback; `phoneE164` is then null (nobody has the number to copy).
   */
  readonly opener?: (text: string, choice: MessageChoice) => Promise<WhatsappOpenResult>;
  /** The heading of the `own` group. Default «Tus mensajes»; W5 says «Del proveedor», because the client picks among the provider's messages. */
  readonly ownHeading?: string;
  /** A line under the preview, for what the preview cannot show (W5: the version of a gift, which only `/r` knows). */
  readonly previewNote?: string | undefined;
  /** What the fallback says after an attempt, instead of the generic copy-and-pick-the-chat line (W5: there is no number to copy). */
  readonly fallbackNotes?: { readonly opened: string; readonly failed: string };
  readonly testID?: string;
}

/** What the person has chosen: a template, or a template text edited for this send only (with its `{variables}`, never stored). */
export interface PickerSelection { readonly ref: string; readonly template: string | null }

export interface ServerFlow {
  /** Told on every change of the choice or the edit, so the caller asks the backend for the exact text. */
  readonly onSelection: (selection: PickerSelection) => void;
  /** The text the backend confirms for the current selection; shown instead of the local preview once it is ready. */
  readonly confirmed: {
    readonly status: "loading" | "ready" | "error"; readonly text?: string | undefined;
    /** With "error": what went wrong in words (a connection, a text the server refused…). Without it, `labels.failed`. */
    readonly message?: string | undefined;
    /** With "error": only when trying again can help (a connection or the server); a refused text or a missing guest has no retry. */
    readonly onRetry?: (() => void) | undefined;
  };
  /** Asks the backend for the link and opens it (`openWhatsapp`). */
  readonly open: (selection: PickerSelection) => Promise<WhatsappOpenResult>;
  /** Checks an edited template text (length and the case's variables); a message to show, or undefined. */
  readonly editProblem: (template: string) => string | undefined;
  /** Words for the confirmation line under the preview. */
  readonly labels: { readonly checking: string; readonly confirmed: string; readonly failed: string; readonly retry: string };
}

/**
 * Who opens WhatsApp when the person taps «Abrir WhatsApp». There are two extension points on purpose, because they need different inputs:
 * - `server.open` (W6, flow b) needs the `PickerSelection` (the template ref and, if edited, the template with its `{variables}`): the
 *   backend renders the text with the guest's personal link and builds the link, so the client never has the final text to hand over.
 * - `opener` (W5, flow a) needs the final text: it opens `/r/{listingId}` with the text the preview shows (the provider's number never
 *   reaches the client).
 * One callback cannot serve both without handing one of them the wrong input. Precedence, when both are passed: `server` with a selection
 * wins; without a selection, `opener`; with neither, the `wa.me` link built here (flows a and c of W1). Fixed by `w6-picker-open-route.test.tsx`.
 */
export type OpenRoute = "server" | "opener" | "local";

export function openRoute({ server, selection, opener }: { readonly server?: ServerFlow | undefined; readonly selection?: PickerSelection | undefined; readonly opener?: MessagePickerProps["opener"] }): OpenRoute {
  if (server && selection) return "server";
  if (opener) return "opener";
  return "local";
}

export function MessagePicker({ visible, onClose, messageCase, choices, defaultRef, values, phoneE164, recipientName, editable = false, state = "ready", onRetryLoad, onResult, server, opener, ownHeading, previewNote, fallbackNotes, testID = "message-picker" }: MessagePickerProps): ReactNode {
  const t = useT();
  const { palette, styles } = useTheme();
  const groups = useMemo(() => orderChoices(choices), [choices]);
  const start = useMemo(() => initialChoice(choices, defaultRef), [choices, defaultRef]);
  const [ref, setRef] = useState(start?.ref);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WhatsappOpenResult | undefined>();
  const editId = useId();

  // Every opening starts from the owner's default and the template text: an edit is for one send only (P-4).
  useEffect(() => {
    if (!visible) return;
    setRef(start?.ref); setEditing(false); setDraft(""); setResult(undefined); setBusy(false);
  }, [visible, start?.ref]);

  const selected = choices.find((choice) => choice.ref === ref) ?? start;
  // While editing, the local render is the edited text (the backend's confirmation then replaces it), never the template it started from.
  const local = selected ? previewText(editing ? { ...selected, text: draft } : selected, values, messageCase) : "";
  // Flow (b): the backend's exact text replaces the local one as soon as it answers; until then the local render is shown, marked as unconfirmed.
  const preview = server?.confirmed.status === "ready" && server.confirmed.text !== undefined ? server.confirmed.text : local;
  const finalText = editing && !server ? draft : preview;
  const count = characterCount(finalText);
  const serverProblem = server && editing ? server.editProblem(draft) : undefined;
  const problem = serverProblem ? "server" : editing && !server ? editProblem(draft) : finalText.trim() === "" ? "empty" : undefined;
  const selectedRef = selected?.ref;
  const editedTemplate = editing ? draft : null;
  const selection: PickerSelection | undefined = selectedRef ? { ref: selectedRef, template: editedTemplate } : undefined;
  const onSelection = server?.onSelection;
  useEffect(() => {
    if (visible && selectedRef && onSelection) onSelection({ ref: selectedRef, template: editedTemplate });
  }, [visible, selectedRef, editedTemplate, onSelection]);
  const title = result ? t("whatsapp.word") : recipientName ? t("whatsapp.picker.titleFor", { name: recipientName }) : t("whatsapp.picker.title");

  const open = async () => {
    if (!selected || problem || busy) return;
    setBusy(true);
    const phone = phoneE164 !== null && isWhatsappPhone(phoneE164) ? phoneE164 : null;
    // The precedence (server with a selection > opener > local wa.me) and why there are two extension points: see `openRoute`.
    // An invalid recipient is a caller's error: it fails visibly with the text to copy, never a link to a wrong chat.
    const route = openRoute({ server, selection, opener });
    const outcome: WhatsappOpenResult = route === "server" && server && selection
      ? await server.open(selection)
      : route === "opener" && opener
      ? await opener(finalText, selected)
      : phoneE164 !== null && phone === null
        ? { outcome: "failed", text: finalText, phoneE164: null }
        : await openWhatsapp(whatsappLink({ phone, text: finalText }), { phoneE164: phone, text: finalText });
    setBusy(false);
    setResult(outcome);
    onResult?.({ ...outcome, ref: selected.ref, edited: editing });
  };

  const radio = (choice: MessageChoice) => {
    const checked = choice.ref === selected?.ref;
    const isDefault = choice.ref === start?.ref;
    const label = isDefault ? `${choice.name}, ${t("whatsapp.picker.defaultBadge")}` : choice.name;
    return (
      <StatefulPressable key={choice.ref} accessibilityRole="radio" role="radio" aria-checked={checked} accessibilityLabel={label} accessibilityState={{ checked }} onPress={() => { setRef(choice.ref); setEditing(false); }} testID={`${testID}-choice-${choice.ref}`}
        style={({ pressed }) => [styles.option, { flexDirection: "row", alignItems: "center", gap: spacing[3], borderRadius: radius.button, borderWidth: 1, borderColor: checked ? palette.primary : palette.border }, checked && styles.optionSelected, pressed && { opacity: 0.85 }]}>
        <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: checked ? palette.primary : palette.fieldBorder, alignItems: "center", justifyContent: "center" }}>
          {checked ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: palette.primary }} /> : null}
        </View>
        {/* The name and, beside it, the «Por defecto» badge (wrapping under the name only when the name is long), never between options. */}
        <View style={{ flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[2] }}>
          <Text style={[styles.body, { color: palette.text, flexShrink: 1, fontWeight: checked ? "600" : "400" }]}>{choice.name}</Text>
          {isDefault ? (
            <View style={{ borderRadius: radius.full, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surfaceMuted, paddingHorizontal: spacing[2], paddingVertical: 2 }} testID={`${testID}-default-badge`}>
              <Text style={[styles.label, { marginBottom: 0, color: palette.textMuted }]}>{t("whatsapp.picker.defaultBadge")}</Text>
            </View>
          ) : null}
        </View>
      </StatefulPressable>
    );
  };

  const groupHeading = (text: string) => <Text accessibilityRole="header" style={[styles.label, { marginTop: spacing[2], marginBottom: 0 }]}>{text}</Text>;

  let body: ReactNode;
  if (result) {
    body = <WhatsappFallbackContent outcome={result.outcome} text={result.text} phoneE164={result.phoneE164 ?? null} note={fallbackNotes?.[result.outcome]} onRetry={() => { void open(); }} testID={`${testID}-fallback`} />;
  } else if (state === "loading") {
    body = <View style={{ flexDirection: "row", gap: spacing[3], alignItems: "center" }} testID={`${testID}-loading`}><ActivityIndicator color={palette.primary} accessibilityLabel={t("whatsapp.picker.loading")} aria-label={t("whatsapp.picker.loading")} /><Text style={styles.body}>{t("whatsapp.picker.loading")}</Text></View>;
  } else if (state === "error") {
    body = (
      <View style={{ gap: spacing[3] }} testID={`${testID}-error`}>
        <Text accessibilityRole="alert" style={[styles.body, { color: palette.danger }]}>{t("whatsapp.picker.error")}</Text>
        {onRetryLoad ? <SheetButton variant="secondary" icon="refresh" label={t("whatsapp.picker.retry")} onPress={onRetryLoad} testID={`${testID}-retry-load`} /> : null}
      </View>
    );
  } else if (!selected) {
    body = <Text style={styles.body} testID={`${testID}-empty`}>{t("whatsapp.picker.noTemplates")}</Text>;
  } else {
    body = (
      <>
        <View accessibilityRole="radiogroup" role="radiogroup" accessibilityLabel={t("whatsapp.picker.group")} aria-label={t("whatsapp.picker.group")} style={{ gap: spacing[2] }} testID={`${testID}-group`}>
          {groups.own.length ? <>{groupHeading(ownHeading ?? t("whatsapp.picker.own"))}{groups.own.map(radio)}</> : null}
          {groups.done.length ? <>{groupHeading(t("whatsapp.picker.done"))}{groups.done.map(radio)}</> : null}
        </View>
        <View style={{ gap: spacing[2] }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <Text style={[styles.label, { marginBottom: 0 }]}>{t("whatsapp.picker.preview")}</Text>
            <Text style={[styles.body, { fontSize: typography.fontSize.sm, fontVariant: ["tabular-nums"], color: count > WHATSAPP_TEXT_MAX ? palette.danger : palette.textMuted }]} testID={`${testID}-count`}>{t("whatsapp.picker.count", { count, max: WHATSAPP_TEXT_MAX })}</Text>
          </View>
          {editing && server ? <PreviewBox text={preview} testID={`${testID}-preview`} /> : null}
          {server ? <ServerLine confirmed={server.confirmed} labels={server.labels} testID={testID} /> : null}
          {editing ? (
            <View style={{ gap: spacing[2] }}>
              <Text nativeID={`${editId}-label`} style={[styles.body, { color: palette.text, fontWeight: "600" }]}>{t("whatsapp.picker.editLabel")}</Text>
              <TextInput value={draft} onChangeText={setDraft} multiline accessibilityLabel={t("whatsapp.picker.editLabel")} aria-labelledby={`${editId}-label`} aria-describedby={problem ? `${editId}-error` : `${editId}-help`} aria-invalid={problem ? true : undefined}
                style={[styles.input, problem && styles.inputError, { minHeight: 140, paddingVertical: spacing[3], textAlignVertical: "top" }]} testID={`${testID}-edit`} />
              {problem ? (
                <Text nativeID={`${editId}-error`} id={`${editId}-error`} accessibilityRole="alert" style={styles.help} testID={`${testID}-edit-error`}>{serverProblem ?? (problem === "empty" ? t("whatsapp.picker.empty") : t("whatsapp.picker.tooLong", { count, max: WHATSAPP_TEXT_MAX }))}</Text>
              ) : <Text nativeID={`${editId}-help`} id={`${editId}-help`} style={[styles.body, { fontSize: typography.fontSize.sm }]}>{t("whatsapp.picker.editHelp")}</Text>}
              <SheetButton variant="secondary" icon="undo" label={t("whatsapp.picker.editReset")} onPress={() => setEditing(false)} testID={`${testID}-edit-reset`} />
            </View>
          ) : <PreviewBox text={preview} testID={`${testID}-preview`} />}
          <Text aria-live="polite" accessibilityLiveRegion="polite" style={VISUALLY_HIDDEN} testID={`${testID}-count-announce`}>{t("whatsapp.picker.countAnnounce", { count: announcedCount(count), max: WHATSAPP_TEXT_MAX })}</Text>
          {!editing ? <Text style={[styles.body, { fontSize: typography.fontSize.sm }]}>{t("whatsapp.picker.previewHint")}</Text> : null}
          {!editing && previewNote ? <Text style={[styles.body, { fontSize: typography.fontSize.sm }]} testID={`${testID}-preview-note`}>{previewNote}</Text> : null}
          {editable && !editing ? <SheetButton variant="secondary" icon="text" label={t("whatsapp.picker.edit")} onPress={() => { setDraft(server && selected ? selected.text : preview); setEditing(true); }} testID={`${testID}-edit-open`} /> : null}
        </View>
      </>
    );
  }
  const unconfirmed = Boolean(server && server.confirmed.status !== "ready");
  const footer = !result && state === "ready" && selected ? (
    <SheetButton icon="share" label={busy ? t("whatsapp.open.opening") : t("whatsapp.open.action")} accessibilityLabel={recipientName ? t("whatsapp.open.actionFor", { name: recipientName }) : t("whatsapp.open.action")}
      hint={t("whatsapp.open.hint")} disabled={Boolean(problem) || busy || unconfirmed} onPress={() => { void open(); }} testID={`${testID}-open`} />
  ) : null;

  return (
    <WhatsappSheet visible={visible} title={title} closeLabel={t("whatsapp.fallback.close")} onClose={onClose} testID={testID} scroll={Boolean(result) || (state === "ready" && Boolean(selected))} footer={footer}>
      {body}
    </WhatsappSheet>
  );
}

/** The final text, selectable, in a polite live region (§2.10). */
function PreviewBox({ text, testID }: { readonly text: string; readonly testID: string }): ReactNode {
  const { palette, styles } = useTheme();
  return (
    <View aria-live="polite" accessibilityLiveRegion="polite" style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.button, backgroundColor: palette.surfaceMuted, padding: spacing[4] }} testID={testID}>
      <Text selectable style={[styles.body, { color: palette.text }]}>{text}</Text>
    </View>
  );
}

/**
 * Flow (b): whether the backend has confirmed the text shown, with a retry when it could not. While it checks, the words say so; the
 * spinner beside them is decoration and is hidden from screen readers (a `progressbar` without a name is an axe «serious»).
 */
function ServerLine({ confirmed, labels, testID }: { readonly confirmed: ServerFlow["confirmed"]; readonly labels: ServerFlow["labels"]; readonly testID: string }): ReactNode {
  const { palette, styles } = useTheme();
  if (confirmed.status === "loading") {
    return (
      <View style={{ flexDirection: "row", gap: spacing[2], alignItems: "center" }} testID={`${testID}-confirming`}>
        <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><ActivityIndicator color={palette.primary} /></View>
        <Text style={[styles.body, { fontSize: typography.fontSize.sm }]}>{labels.checking}</Text>
      </View>
    );
  }
  if (confirmed.status === "error") {
    return (
      <View style={{ gap: spacing[2] }} testID={`${testID}-confirm-error`}>
        <Text accessibilityRole="alert" style={[styles.body, { color: palette.danger }]} testID={`${testID}-confirm-error-text`}>{confirmed.message ?? labels.failed}</Text>
        {confirmed.onRetry ? <SheetButton variant="secondary" icon="refresh" label={labels.retry} onPress={confirmed.onRetry} testID={`${testID}-confirm-retry`} /> : null}
      </View>
    );
  }
  return <Text style={[styles.body, { fontSize: typography.fontSize.sm }]} testID={`${testID}-confirmed`}>{labels.confirmed}</Text>;
}
