import { useContext, useEffect, useId, useRef, useState, type PropsWithChildren, type ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { whatsappPhoneLabel } from "@rsvp/forms/whatsapp";
import { NavIcon, OverlayEnter, overlayAnimation, useTheme } from "@rsvp/ui";
import { copyText } from "./clipboard";
import { moveFocus } from "./move-focus";
import { useT } from "./providers";
import type { WhatsappOpenOutcome } from "./whatsapp";

/**
 * W1-6 (plan WhatsApp 04-12 §2.7 and §2.10): what the person sees after «Abrir WhatsApp». Opening is never «sent» (PF-2):
 * - "opened": «Abierto en WhatsApp», with the message and the number still at hand, because the web and the iPhone cannot tell whether
 *   WhatsApp is installed (wa.me then shows its own page);
 * - "failed": «No pudimos abrir WhatsApp», with the same text and number to copy and «Abrir WhatsApp otra vez».
 * The message is selectable and both can be copied (`platform/clipboard.ts`). A copy that fails says so and how to copy by hand.
 * Colours are DOne's tokens, never WhatsApp's brand green; the icon is monochrome and always next to the word.
 */

const NO_INSETS = { top: 0, bottom: 0, left: 0, right: 0 };
/** Text that receives focus by script (`moveFocus`) is not a control: no focus ring around it on the web. */
const NO_OUTLINE = Platform.select({ web: { outlineStyle: "none" }, default: {} }) as object;
/** Out of sight, still read by screen readers (a hint, a counter's announcement). */
export const VISUALLY_HIDDEN = { position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 } as const;

/** The bottom sheet both the picker and the fallback use: DOne's sheet look, the safe area, a scrollable body and its own close label. */
export function WhatsappSheet({ visible, title, closeLabel, onClose, testID, scroll = true, footer, children }: PropsWithChildren<{ readonly visible: boolean; readonly title: string; readonly closeLabel: string; readonly onClose: () => void; readonly testID?: string; /** Short states (loading, error, empty) have nothing to scroll: no scroll region without content to reach. */ readonly scroll?: boolean; /** The main action, kept in sight under the scrolling body. */ readonly footer?: ReactNode }>): ReactNode {
  const { palette, styles } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS;
  return (
    <Modal visible={visible} transparent animationType={overlayAnimation("slide")} onRequestClose={onClose} accessibilityLabel={title} aria-label={title}>
      <View style={styles.overlay}>
        {/* The scrim closes on a tap, like every sheet; it is not a tab stop (the sheet has its own «Cerrar»), so the focus starts inside. */}
        <Pressable accessible={false} focusable={false} tabIndex={-1} aria-hidden style={{ flex: 1 }} onPress={onClose} />
        <OverlayEnter from="down">
          <View accessibilityViewIsModal testID={testID}
            style={[styles.sheet, { maxHeight: Math.round(height * 0.92), paddingBottom: spacing[6] + insets.bottom, gap: spacing[4] }]}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {scroll ? <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: spacing[4] }} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={{ gap: spacing[4] }}>{children}</View>}
            {footer}
            <SheetButton variant="secondary" icon="close" label={closeLabel} onPress={onClose} testID={testID ? `${testID}-close` : undefined} color={palette.text} />
          </View>
        </OverlayEnter>
      </View>
    </Modal>
  );
}

/** A 44 px button with icon + text (house rule), DOne's look, and an optional hint (iOS/Android) that is `aria-description` on the web. */
export function SheetButton({ label, accessibilityLabel, hint, icon, variant = "primary", disabled = false, onPress, testID, buttonRef, color }: {
  readonly label: string; readonly accessibilityLabel?: string; readonly hint?: string; readonly icon: string; readonly variant?: "primary" | "secondary";
  readonly disabled?: boolean; readonly onPress: () => void; readonly testID?: string | undefined; readonly buttonRef?: React.Ref<View>; readonly color?: string;
}): ReactNode {
  const { palette, styles } = useTheme();
  const hintId = `${useId()}-hint`;
  const primary = variant === "primary";
  const tint = color ?? (primary ? palette.onPrimary : palette.text);
  // iOS and Android read `accessibilityHint`; react-native-web drops it, so the web ties the same words with aria-describedby.
  const web = Platform.OS === "web" && hint;
  return (
    <>
      <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={hint} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} testID={testID} {...(web ? { "aria-describedby": hintId } : {})}
        style={({ pressed }) => [styles.button, !primary && styles.buttonSecondary, disabled && styles.buttonDisabled, pressed && !disabled ? { opacity: 0.85 } : null, { width: "100%" }]}>
        <NavIcon name={icon} size={18} color={tint} />
        <Text style={[styles.buttonText, !primary && styles.buttonTextSecondary]}>{label}</Text>
      </Pressable>
      {web ? <Text id={hintId} nativeID={hintId} style={VISUALLY_HIDDEN}>{hint}</Text> : null}
    </>
  );
}

export interface WhatsappFallbackContentProps {
  readonly outcome: WhatsappOpenOutcome;
  readonly text: string;
  readonly phoneE164: string | null;
  readonly onRetry: () => void;
  /** Replaces the line under the state (W5, flow a: written through `/r`, there is no number to copy). */
  readonly note?: string | undefined;
  readonly testID?: string;
}

/** The body of the fallback: the state, the message to read and copy, the number to copy, and «Abrir WhatsApp otra vez». */
export function WhatsappFallbackContent({ outcome, text, phoneE164, onRetry, note, testID = "whatsapp-fallback" }: WhatsappFallbackContentProps): ReactNode {
  const t = useT();
  const { palette, styles } = useTheme();
  const [copied, setCopied] = useState<"" | "message" | "number" | "failed">("");
  const status = useRef<Text>(null);
  // The state is where the person was taken: focus goes there, so a screen reader reads «Abierto en WhatsApp» first (§2.10).
  useEffect(() => { moveFocus(status.current); }, [outcome]);
  const copy = async (what: "message" | "number", value: string) => setCopied((await copyText(value)) ? what : "failed");
  const block = { borderWidth: 1, borderColor: palette.border, borderRadius: radius.button, backgroundColor: palette.surfaceMuted, padding: spacing[4] } as const;
  const opened = outcome === "opened";
  return (
    <View style={{ gap: spacing[4] }} testID={testID}>
      <View style={{ gap: spacing[2] }}>
        <Text ref={status} accessibilityRole={opened ? "text" : "alert"} style={[styles.body, { color: opened ? palette.text : palette.danger, fontWeight: "600" }, NO_OUTLINE]} testID={`${testID}-status`}>
          {opened ? t("whatsapp.fallback.openedTitle") : t("whatsapp.fallback.failedTitle")}
        </Text>
        <Text style={styles.body} testID={`${testID}-note`}>{note ?? (phoneE164 ? t(opened ? "whatsapp.fallback.openedBody" : "whatsapp.fallback.failedBody") : t("whatsapp.fallback.noPhone"))}</Text>
      </View>
      <View style={{ gap: spacing[2] }}>
        <Text style={styles.label}>{t("whatsapp.fallback.message")}</Text>
        <View style={block}><Text selectable style={[styles.body, { color: palette.text }]} testID={`${testID}-message`}>{text}</Text></View>
        <SheetButton variant="secondary" icon="copy" label={t("whatsapp.fallback.copyMessage")} onPress={() => { void copy("message", text); }} testID={`${testID}-copy-message`} />
      </View>
      {phoneE164 ? (
        <View style={{ gap: spacing[2] }}>
          <Text style={styles.label}>{t("whatsapp.fallback.number")}</Text>
          <View style={block}><Text selectable style={[styles.body, { color: palette.text, fontSize: typography.fontSize.lg, fontVariant: ["tabular-nums"] }]} testID={`${testID}-number`}>{whatsappPhoneLabel(phoneE164)}</Text></View>
          <SheetButton variant="secondary" icon="copy" label={t("whatsapp.fallback.copyNumber")} onPress={() => { void copy("number", phoneE164); }} testID={`${testID}-copy-number`} />
        </View>
      ) : null}
      <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.body, copied === "failed" && { color: palette.danger }]} testID={`${testID}-copied`}>
        {copied === "message" ? t("whatsapp.fallback.copiedMessage") : copied === "number" ? t("whatsapp.fallback.copiedNumber") : copied === "failed" ? t("whatsapp.fallback.copyFailed") : ""}
      </Text>
      <SheetButton icon="share" label={t("whatsapp.fallback.retry")} hint={t("whatsapp.open.hint")} onPress={onRetry} testID={`${testID}-retry`} />
    </View>
  );
}

/** The fallback on its own, for a flow that opens WhatsApp without the picker (W5's /r, W6's queue). */
export function WhatsappFallback({ visible, onClose, ...content }: WhatsappFallbackContentProps & { readonly visible: boolean; readonly onClose: () => void }): ReactNode {
  const t = useT();
  return (
    <WhatsappSheet visible={visible} title={t("whatsapp.word")} closeLabel={t("whatsapp.fallback.close")} onClose={onClose} testID="whatsapp-fallback-sheet">
      <WhatsappFallbackContent {...content} />
    </WhatsappSheet>
  );
}
