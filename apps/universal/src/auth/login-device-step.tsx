import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { spacing } from "@rsvp/design-tokens";
import { validate, verificationCodeSchema } from "@rsvp/auth";
import { Checkbox } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { useAuth } from "./auth-context";
import { AuthLayout, Banner, FormActions, ResendLink, SubmitButton, TextLink, useAuthStyles } from "./auth-ui";
import { CodeInput } from "./code-input";
import { FailureBanner, type Navigate } from "./auth-shared";
import { AUTH_ROUTES } from "./routes";
import { IDLE, useAuthSubmit } from "./use-auth-submit";
import { useSecondsUntil } from "./use-seconds-until";

/** Identity's minimum between two codes for one account: the wait is shown to everybody, whatever happened to the send. */
const RESEND_SECONDS = 60;
const MS = 1000;
/** Identity allows five attempts per code; after that the code is dead, so the screen says so instead of letting the person keep trying. */
const MAX_ATTEMPTS = 5;
/** Every refusal of the code (wrong, expired, used up, never asked) is one and the same answer: never says which, never says whether the account exists. */
const NEUTRAL_STATUSES: readonly number[] = [400, 401, 403, 404, 410, 422];

export interface DeviceStepProps {
  readonly email: string;
  /** Kept in memory for this step only (the code is checked together with the credentials); never stored. */
  readonly password: string;
  /** Seconds Identity asks to wait before another code (its `resendAfter`); 60 when it did not say. */
  readonly resendAfter?: number | null;
  readonly onNavigate: Navigate;
  /** Back to the e-mail and password form. */
  readonly onCancel: () => void;
}

/**
 * Second step of a sign-in from a device Identity does not know: the 6-digit code that was e-mailed when the password was accepted.
 * The route redirects as soon as the session exists, so on success the form simply stays busy.
 */
export function LoginDeviceStep({ email, password, resendAfter = null, onNavigate, onCancel }: DeviceStepProps): ReactNode {
  const authStyles = useAuthStyles();
  const t = useT();
  const auth = useAuth();
  const [code, setCode] = useState("");
  // E7: checked by default (the phone is the owner's own device); the hint below tells a shared computer to untick it.
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [resendAt, setResendAt] = useState(() => Date.now() + (resendAfter ?? RESEND_SECONDS) * MS);
  const [resent, setResent] = useState(false);
  const submitState = useAuthSubmit(); const { busy } = submitState;
  const wait = useSecondsUntil(resendAt);
  const exhausted = attempts >= MAX_ATTEMPTS;
  const blockedByLimit = submitState.status.kind === "failed" && submitState.status.failure.kind === "rateLimited";

  const verify = async (typed: string = code): Promise<void> => {
    if (busy || submitState.waitSeconds > 0 || exhausted) return;
    const checked = validate(verificationCodeSchema, { code: typed });
    if (!checked.ok) { setError(t("auth.validation.invalidCode")); submitState.setStatus(IDLE); return; }
    setError(null); setResent(false);
    await submitState.run(async () => {
      try {
        await auth.verifyDeviceCode({ email, password, code: checked.value.code, rememberDevice: remember });
        return { kind: "busy" };
      } catch (failure) {
        if (failure instanceof ApiError && NEUTRAL_STATUSES.includes(failure.status)) { setError(t("auth.device.invalid")); setAttempts((count) => count + 1); setCode(""); return IDLE; }
        throw failure;
      }
    });
  };
  const resend = async (): Promise<void> => {
    if (busy || wait > 0) return;
    setError(null);
    await submitState.run(async () => {
      await auth.requestDeviceCode({ email, password });
      setCode(""); setAttempts(0); setResent(true); setResendAt(Date.now() + RESEND_SECONDS * MS);
    });
  };

  return (
    <AuthLayout title={t("auth.device.title")} intro={t("auth.device.intro", { email })} illustration="emailCode">
      <View style={authStyles.form}>
        <CodeInput label={t("auth.device.label")} value={code} onChange={setCode} onComplete={(digits) => { void verify(digits); }} error={error ?? undefined} editable={!busy && !exhausted && !blockedByLimit} autoFocus testID="login-code" />
        <Checkbox label={t("auth.device.remember")} value={remember} onChange={setRemember} state={busy ? "disabled" : "default"} />
        <Text style={authStyles.hint}>{t("auth.device.rememberHint")}</Text>
        {exhausted ? <Banner kind="error">{t("auth.device.locked")}</Banner> : null}
        <FormActions summary={<>{resent && !exhausted ? <Banner kind="success">{t("auth.device.resent")}</Banner> : null}<FailureBanner submit={submitState} /></>}>
          <SubmitButton label={t("auth.device.verify")} busyLabel={t("auth.device.verifying")} busy={busy} blocked={submitState.waitSeconds > 0 || exhausted || code.length < 6} onPress={() => { void verify(); }} testID="login-code-submit" />
        </FormActions>
        <View style={{ gap: spacing[1] }}>
          <ResendLink label={t("auth.device.resend")} seconds={wait} countdownLabel={t("auth.device.resendIn", { seconds: wait })} soonLabel={(seconds) => t("auth.resend.soon", { seconds })} readyLabel={t("auth.resend.ready")} onPress={() => { void resend(); }} />
          <TextLink label={t("auth.device.change")} onPress={onCancel} />
          {exhausted || blockedByLimit ? <TextLink label={t("auth.device.notYou")} onPress={() => onNavigate(AUTH_ROUTES.recover)} /> : null}
        </View>
      </View>
    </AuthLayout>
  );
}
