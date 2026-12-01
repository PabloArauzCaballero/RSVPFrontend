import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { fieldErrorsOf, passwordConfirmationError, recoveryResetSchema, recoverySchema, validate, verificationCodeSchema } from "@rsvp/auth";
import { spacing } from "@rsvp/design-tokens";
import { Checkbox } from "@rsvp/ui";
import { useLocale, useT } from "../platform/providers";
import { useAuth } from "./auth-context";
import { AuthField, AuthLayout, Banner, FormActions, NewPasswordFields, ResendLink, SubmitButton, TextLink, useAuthStyles } from "./auth-ui";
import { CodeInput } from "./code-input";
import { FailureBanner, fieldMessages, type AuthScreenProps, type FieldErrors } from "./auth-shared";
import { AUTH_ROUTES, destinationAfterSignIn } from "./routes";
import { IDLE, useAuthSubmit } from "./use-auth-submit";
import { useSecondsUntil } from "./use-seconds-until";

/** Identity's minimum between two codes for one address: the wait is shown to everybody, whatever happened to the send. */
const RESEND_SECONDS = 60;
const MS = 1000;
/** Identity allows five attempts per code; after that the code is dead, so the screen says so instead of letting the person keep trying. */
const MAX_ATTEMPTS = 5;
const STATUS_INVALID = 422;
/** Identity before 2.5.0 has no code endpoint: the screen falls back to the e-mailed link, which every version keeps. */
const STATUS_NOT_FOUND = 404;
const MAX_PASSWORD_BYTES = 72;
const MIN_PASSWORD = 12;

type Stage = { readonly kind: "email" } | { readonly kind: "code"; readonly email: string } | { readonly kind: "password"; readonly email: string; readonly resetToken: string };

/**
 * E1 · «¿Olvidaste tu contraseña?» in three steps, the same on the web and in the app (Identity 2.5.0):
 *  1. the address: the answer is identical whether or not it has an account, so the next step never says which;
 *  2. the 6-digit code from the padlock e-mail, with «ask for another» behind a visible 60 s wait and the five attempts of a code;
 *  3. the new password twice; saving signs this device in and Identity ends every other session and trusted device.
 * Nothing of it travels in the URL (PF-1): the address and the single-use token live in this screen's memory only.
 */
export function RecoveryScreen({ onNavigate }: AuthScreenProps): ReactNode {
  const [stage, setStage] = useState<Stage>({ kind: "email" });
  const [email, setEmail] = useState("");
  if (stage.kind === "code") return <RecoveryCodeStep email={stage.email} onVerified={(resetToken) => setStage({ kind: "password", email: stage.email, resetToken })} onChangeEmail={() => setStage({ kind: "email" })} />;
  if (stage.kind === "password") return <RecoveryPasswordStep email={stage.email} resetToken={stage.resetToken} onExpired={() => setStage({ kind: "email" })} onNavigate={onNavigate} />;
  return <RecoveryEmailStep email={email} onEmail={setEmail} onSent={(sentTo) => setStage({ kind: "code", email: sentTo })} onNavigate={onNavigate} />;
}

function RecoveryEmailStep({ email, onEmail, onSent, onNavigate }: { readonly email: string; readonly onEmail: (value: string) => void; readonly onSent: (email: string) => void; readonly onNavigate: AuthScreenProps["onNavigate"] }): ReactNode {
  const authStyles = useAuthStyles();
  const t = useT();
  const locale = useLocale();
  const auth = useAuth();
  const [errors, setErrors] = useState<FieldErrors>({});
  const submitState = useAuthSubmit(); const { busy, setStatus } = submitState;
  const submit = async (): Promise<void> => {
    if (busy || submitState.waitSeconds > 0) return;
    const checked = validate(recoverySchema, { email });
    if (!checked.ok) { setErrors(fieldMessages(t, checked.errors)); setStatus(IDLE); return; }
    setErrors({});
    await submitState.run(async () => {
      try { await auth.requestRecoveryCode(checked.value.email, locale); }
      catch (failure) {
        // An Identity that does not know the code yet (before 2.5.0): send the link instead, with the same neutral answer as before.
        if (failure instanceof ApiError && failure.status === STATUS_NOT_FOUND) { await auth.requestRecovery({ email: checked.value.email }); return { kind: "sent" }; }
        throw failure;
      }
      onSent(checked.value.email);
    });
  };
  return (
    <AuthLayout title={t("auth.recoverTitle")} intro={t("auth.recoverIntro")} illustration="verifying">
      <View style={authStyles.form}>
        <AuthField label={t("auth.email")} value={email} onChange={onEmail} error={errors["email"]} autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="go" onSubmitEditing={() => { void submit(); }} editable={!busy} testID="recover-email" />
        <FormActions summary={<>{submitState.status.kind === "sent" ? <Banner kind="success">{t("auth.recoverSent")}</Banner> : null}<FailureBanner submit={submitState} /></>}>
          <SubmitButton label={t("auth.recoverSend")} busyLabel={t("common.loading")} busy={busy} blocked={submitState.waitSeconds > 0 || submitState.status.kind === "sent"} onPress={() => { void submit(); }} testID="recover-submit" />
        </FormActions>
      </View>
      <TextLink label={t("auth.backToSignIn")} onPress={() => onNavigate(AUTH_ROUTES.login)} />
    </AuthLayout>
  );
}

function RecoveryCodeStep({ email, onVerified, onChangeEmail }: { readonly email: string; readonly onVerified: (resetToken: string) => void; readonly onChangeEmail: () => void }): ReactNode {
  const authStyles = useAuthStyles();
  const t = useT();
  const locale = useLocale();
  const auth = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [resendAt, setResendAt] = useState(() => Date.now() + RESEND_SECONDS * MS);
  const [resent, setResent] = useState(false);
  const submitState = useAuthSubmit(); const { busy } = submitState;
  const wait = useSecondsUntil(resendAt);
  const exhausted = attempts >= MAX_ATTEMPTS;
  const verify = async (typed: string = code): Promise<void> => {
    if (busy || submitState.waitSeconds > 0 || exhausted) return;
    const checked = validate(verificationCodeSchema, { code: typed });
    if (!checked.ok) { setError(t("auth.validation.invalidCode")); submitState.setStatus(IDLE); return; }
    setError(null); setResent(false);
    await submitState.run(async () => {
      try { onVerified((await auth.verifyRecoveryCode(email, checked.value.code)).resetToken); }
      catch (failure) {
        // One identical 422 for a wrong, expired, used up or never sent code, and for an address without an account: always the same words.
        if (failure instanceof ApiError && failure.status === STATUS_INVALID) { setError(t("auth.recovery.invalid")); setAttempts((count) => count + 1); setCode(""); return IDLE; }
        throw failure;
      }
    });
  };
  const resend = async (): Promise<void> => {
    if (busy || wait > 0) return;
    setError(null);
    await submitState.run(async () => {
      await auth.requestRecoveryCode(email, locale);
      setCode(""); setAttempts(0); setResent(true); setResendAt(Date.now() + RESEND_SECONDS * MS);
    });
  };
  return (
    <AuthLayout title={t("auth.recovery.codeTitle")} intro={t("auth.recovery.codeIntro", { email })} illustration="emailCode">
      <View style={authStyles.form}>
        <CodeInput label={t("auth.recovery.codeLabel")} value={code} onChange={setCode} onComplete={(digits) => { void verify(digits); }} error={error ?? undefined} editable={!busy && !exhausted} autoFocus testID="recover-code" />
        <Text style={authStyles.hint}>{t("auth.recovery.spam")}</Text>
        {exhausted ? <Banner kind="error">{t("auth.recovery.locked")}</Banner> : null}
        <FormActions summary={<>{resent && !exhausted ? <Banner kind="success">{t("auth.recovery.resent")}</Banner> : null}<FailureBanner submit={submitState} /></>}>
          <SubmitButton label={t("auth.recovery.verify")} busyLabel={t("auth.recovery.verifying")} busy={busy} blocked={submitState.waitSeconds > 0 || exhausted || code.length < 6} onPress={() => { void verify(); }} testID="recover-code-submit" />
        </FormActions>
        <View style={{ gap: spacing[1] }}>
          <ResendLink label={t("auth.recovery.resend")} seconds={wait} countdownLabel={t("auth.recovery.resendIn", { seconds: wait })} soonLabel={(seconds) => t("auth.resend.soon", { seconds })} readyLabel={t("auth.resend.ready")} onPress={() => { void resend(); }} />
          <TextLink label={t("auth.recovery.change")} onPress={onChangeEmail} />
        </View>
      </View>
    </AuthLayout>
  );
}

function RecoveryPasswordStep({ email, resetToken, onExpired, onNavigate }: { readonly email: string; readonly resetToken: string; readonly onExpired: () => void; readonly onNavigate: AuthScreenProps["onNavigate"] }): ReactNode {
  const authStyles = useAuthStyles();
  const t = useT();
  const auth = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  // Same default as the sign-in code (E7): checked; the hint tells a shared computer to untick it.
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [expired, setExpired] = useState(false);
  const submitState = useAuthSubmit(); const { busy, setStatus } = submitState;
  const submit = async (): Promise<void> => {
    if (busy || submitState.waitSeconds > 0) return;
    const checked = validate(recoveryResetSchema, { newPassword: password });
    const mismatch = checked.ok ? passwordConfirmationError(password, confirmation) : null;
    if (!checked.ok || mismatch) {
      setErrors({ ...(checked.ok ? {} : { password: t(`auth.validation.${checked.errors["newPassword"] ?? "required"}`) }), ...(mismatch ? { confirmation: t(`auth.validation.${mismatch}`) } : {}) });
      setStatus(IDLE); return;
    }
    setErrors({});
    // Success keeps the form busy and goes to the person's space. /recuperar does not redirect a session by itself: a signed-in person may open
    // it from «Contraseña» in the profile, so the screen leads the way once the new session exists.
    await submitState.run(async () => {
      try {
        const opened = await auth.resetWithRecoveryCode({ email, resetToken, newPassword: password, rememberDevice: remember });
        onNavigate(destinationAfterSignIn(opened.roles, null));
        return { kind: "busy" };
      }
      catch (failure) {
        const fields = fieldErrorsOf(failure);
        if ("resetToken" in fields) { setExpired(true); return IDLE; }
        // The server's password policy is the authority: say the rule we can name, otherwise that the server refused it (never a false reason).
        if ("newPassword" in fields) {
          const key = password.length < MIN_PASSWORD ? "auth.validation.passwordShort" : new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES ? "auth.validation.passwordBytes" : "auth.recovery.passwordRejected";
          setErrors({ password: t(key) }); return IDLE;
        }
        throw failure;
      }
    });
  };
  if (expired) {
    return (
      <AuthLayout title={t("auth.recovery.expiredTitle")} intro={t("auth.recovery.expired")} illustration="noAccess">
        <View style={authStyles.form}>
          <SubmitButton label={t("auth.recovery.startOver")} busyLabel={t("auth.recovery.startOver")} busy={false} onPress={onExpired} testID="recover-start-over" />
        </View>
        <TextLink label={t("auth.backToSignIn")} onPress={() => onNavigate(AUTH_ROUTES.login)} />
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title={t("auth.recovery.newTitle")} intro={t("auth.recovery.newIntro")} illustration="accessKey">
      <View style={authStyles.form}>
        <NewPasswordFields password={password} confirmation={confirmation} onPassword={setPassword} onConfirmation={setConfirmation}
          errors={{ password: errors["password"], confirmation: errors["confirmation"] }} labels={{ password: t("auth.recovery.newPassword"), confirmation: t("auth.recovery.confirm") }}
          editable={!busy} onSubmit={() => { void submit(); }} testID="recover-password" />
        <View style={{ gap: spacing[1] }}>
          <Checkbox label={t("auth.device.remember")} value={remember} onChange={setRemember} state={busy ? "disabled" : "default"} />
          <Text style={authStyles.hint}>{t("auth.device.rememberHint")}</Text>
        </View>
        <FormActions summary={<FailureBanner submit={submitState} />}>
          <SubmitButton label={t("auth.recovery.submit")} busyLabel={t("auth.recovery.busy")} busy={busy} blocked={submitState.waitSeconds > 0} onPress={() => { void submit(); }} testID="recover-reset-submit" />
        </FormActions>
      </View>
    </AuthLayout>
  );
}
