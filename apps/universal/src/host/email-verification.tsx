import { useCallback, useRef, useState, type ReactNode } from "react";
import { Modal, Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { isEmailVerificationRequired, validate, verificationCodeSchema } from "@rsvp/auth";
import { OverlayEnter, overlayAnimation } from "@rsvp/ui";
import { spacing } from "@rsvp/design-tokens";
import { useT } from "../platform/providers";
import { useAuth } from "../auth/auth-context";
import { CodeInput } from "../auth/code-input";
import { useSecondsUntil } from "../auth/use-seconds-until";
import { ActionButton, Notice, errorMessage, useStyles } from "./ui";

/**
 * Decision 15: publishing and sending to guests need a verified e-mail; building the invitation does not. When the account's e-mail
 * is not verified (the `email_verified` claim, or the structured 403 EMAIL_VERIFICATION_REQUIRED when the claim is stale) the action
 * does not leave the screen: this sheet explains why, e-mails a 6-digit code and, once it is right, gives the action back so
 * nothing the host built is lost. `unverified` is false while the session does not say (the API still decides).
 */

const RESEND_SECONDS = 60;
const MS = 1000;
/** The code is refused with the same answer whatever the reason (wrong, expired, used up). */
const NEUTRAL_STATUSES: readonly number[] = [400, 401, 403, 404, 410, 422];

type Phase = "ask" | "code";

export interface EmailVerificationDialogProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** The e-mail is now verified: the caller completes what the host was doing. */
  readonly onVerified: () => void;
}

export function EmailVerificationDialog({ visible, onClose, onVerified }: EmailVerificationDialogProps): ReactNode {
  const styles = useStyles();
  const t = useT();
  const auth = useAuth();
  const [phase, setPhase] = useState<Phase>("ask");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [resent, setResent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const wait = useSecondsUntil(resendAt);

  const close = (): void => { if (busy) return; setPhase("ask"); setCode(""); setError(null); setFailure(null); setResent(false); onClose(); };
  const send = async (again: boolean): Promise<void> => {
    if (inFlight.current || (again && wait > 0)) return;
    inFlight.current = true; setBusy(true); setFailure(null); setError(null);
    try { await auth.requestEmailCode(); setPhase("code"); setCode(""); setResent(again); setResendAt(Date.now() + RESEND_SECONDS * MS); }
    catch (cause) { setFailure(cause); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const verify = async (typed: string = code): Promise<void> => {
    if (inFlight.current) return;
    const checked = validate(verificationCodeSchema, { code: typed });
    if (!checked.ok) { setError(t("auth.validation.invalidCode")); return; }
    inFlight.current = true; setBusy(true); setFailure(null); setError(null); setResent(false);
    try {
      await auth.verifyEmailCode(checked.value.code);
      setPhase("ask"); setCode(""); onVerified();
    } catch (cause) {
      if (cause instanceof ApiError && NEUTRAL_STATUSES.includes(cause.status)) { setError(t("auth.emailCode.invalid")); setCode(""); } else setFailure(cause);
    } finally { inFlight.current = false; setBusy(false); }
  };

  return (
    <Modal visible={visible} accessibilityLabel={t("auth.emailCode.title")} transparent animationType={overlayAnimation("fade")} onRequestClose={close}>
      <View style={styles.overlay}>
        <OverlayEnter from="none">
          <View accessibilityViewIsModal role="dialog" aria-modal aria-label={t("auth.emailCode.title")} testID="email-verification-dialog" style={styles.dialog}>
            <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("auth.emailCode.title")}</Text>
            <Text style={styles.body}>{phase === "ask" ? t("auth.emailCode.intro") : t("auth.emailCode.sentTo")}</Text>
            {phase === "code" ? (
              <>
                <CodeInput label={t("auth.emailCode.label")} value={code} onChange={setCode} onComplete={(digits) => { void verify(digits); }} {...(error ? { error } : {})} editable={!busy} autoFocus testID="email-code" />
                {resent ? <View accessibilityLiveRegion="polite" role="status"><Notice kind="success">{t("auth.emailCode.resent")}</Notice></View> : null}
              </>
            ) : null}
            {failure ? <Notice kind="error">{failure instanceof ApiError && failure.status === 429 ? errorMessage(failure, t) : t("auth.emailCode.failed")}</Notice> : null}
            <View style={styles.row}>
              {phase === "ask"
                ? <ActionButton label={busy ? t("auth.emailCode.sending") : t("auth.emailCode.send")} busy={busy} onPress={() => { void send(false); }} testID="email-code-send" />
                : <ActionButton label={busy ? t("auth.emailCode.verifying") : t("auth.emailCode.verify")} busy={busy} disabled={code.length < 6} onPress={() => { void verify(); }} testID="email-code-verify" />}
              <ActionButton label={t("auth.emailCode.later")} variant="secondary" disabled={busy} onPress={close} testID="email-code-later" />
            </View>
            {phase === "code" ? (
              <View style={{ paddingTop: spacing[1] }}>
                <ActionButton variant="secondary" label={wait > 0 ? t("auth.emailCode.resendIn", { seconds: wait }) : t("auth.emailCode.resend")} disabled={busy || wait > 0} onPress={() => { void send(true); }} testID="email-code-resend" />
              </View>
            ) : null}
          </View>
        </OverlayEnter>
      </View>
    </Modal>
  );
}

export interface EmailGate {
  /** Runs `action` now when the e-mail is verified (or unknown); otherwise opens the sheet and runs it once the code is right. */
  readonly guard: (action: () => void) => void;
  /** For a refused request: true (and the sheet opens, `retry` runs after the code) when the answer was EMAIL_VERIFICATION_REQUIRED. */
  readonly intercept: (error: unknown, retry: () => void) => boolean;
  readonly dialog: ReactNode;
}

/** The sheet plus the two ways into it: ask before acting (`guard`) or react to the structured 403 (`intercept`). */
export function useEmailGate(): EmailGate {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const ask = useCallback((action: () => void): void => { pending.current = action; setOpen(true); }, []);
  const guard = useCallback((action: () => void): void => { if (auth.emailVerified === false) ask(action); else action(); }, [auth.emailVerified, ask]);
  const intercept = useCallback((error: unknown, retry: () => void): boolean => {
    if (!isEmailVerificationRequired(error)) return false;
    ask(retry);
    return true;
  }, [ask]);
  const dialog = (
    <EmailVerificationDialog visible={open} onClose={() => { pending.current = null; setOpen(false); }}
      onVerified={() => { const action = pending.current; pending.current = null; setOpen(false); action?.(); }} />
  );
  return { guard, intercept, dialog };
}
