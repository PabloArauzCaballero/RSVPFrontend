import { useState, type ReactNode } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { SIGN_UP_CITIES, validateRegistration, type Role, type Session } from "@rsvp/auth";
import { spacing } from "@rsvp/design-tokens";
import { acceptedLegalVersion } from "@rsvp/i18n";
import { Checkbox, FilterSelect, StickyActions } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { useAuth } from "./auth-context";
import { AuthField, AuthLayout, AuthPair, AuthSection, SubmitButton, TextLink, useAuthStyles } from "./auth-ui";
import { ChoiceRow, FailureBanner, fieldMessages, type AuthScreenProps, type FieldErrors } from "./auth-shared";
import { loginHref } from "./routes";
import { IDLE, useAuthSubmit } from "./use-auth-submit";

/**
 * The single-form sign-up in force before the four-step flow. It is the DEFAULT: the four-step flow (`register-screen.tsx`)
 * shows only when EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF is on (`platform/registration-flags.ts`).
 */

type SelfServiceRole = Extract<Role, "HOST" | "PLANNER" | "PROVIDER">;

/** Said as what the person does, not as a system role: organise, offer services, help organise. */
const SELF_SERVICE_ROLES: readonly { readonly role: SelfServiceRole; readonly title: string; readonly hint: string }[] = [
  { role: "HOST", title: "auth.roleHost", hint: "auth.roleHostHint" },
  { role: "PROVIDER", title: "auth.roleProvider", hint: "auth.roleProviderHint" },
  { role: "PLANNER", title: "auth.rolePlanner", hint: "auth.rolePlannerHint" }
];

const OTHER_CITY = "OTHER";
const FALLBACK_TIME_ZONE = "America/La_Paz";
/** The device's zone (stored on the account for dates and reminders); Bolivia when the runtime cannot tell. */
function deviceTimeZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIME_ZONE; } catch { return FALLBACK_TIME_ZONE; }
}

interface RegisterDraft {
  role: SelfServiceRole; givenName: string; familyName: string; phone: string; city: string; otherCity: string; organizationName: string;
  email: string; password: string; passwordConfirmation: string; marketingOptIn: boolean;
}
const EMPTY_DRAFT: RegisterDraft = { role: "HOST", givenName: "", familyName: "", phone: "+591 ", city: SIGN_UP_CITIES[0], otherCity: "", organizationName: "", email: "", password: "", passwordConfirmation: "", marketingOptIn: false };

type Checked = ReturnType<typeof validateRegistration>;
/** The single form repeats the password; the shared schema (four-step flow) has one password with a show toggle, so the repetition is checked here. */
function validateWithConfirmation(draft: RegisterDraft, input: unknown): Checked {
  const checked = validateRegistration(input);
  const confirmation = !draft.passwordConfirmation ? "required" : draft.password !== draft.passwordConfirmation ? "passwordMismatch" : null;
  if (!confirmation) return checked;
  return { ok: false, errors: { passwordConfirmation: confirmation, ...(checked.ok ? {} : checked.errors) } };
}

/**
 * Sign-up asks for what the account needs from day one: who the person is (name, mobile, city), what they do and how they
 * sign in. A planner's company or team is created with the account (an Identity organization), so the first screen after
 * sign-up already shows it. A provider's business is not created here: partners are registered by an ADMIN (A24, DP-2).
 */
export function LegacyRegisterScreen({ onNavigate, returnTo = null }: AuthScreenProps): ReactNode {
  const authStyles = useAuthStyles();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const compact = useWindowDimensions().width < 900;
  const auth = useAuth();
  const [draft, setDraft] = useState<RegisterDraft>(EMPTY_DRAFT);
  const set = <K extends keyof RegisterDraft>(key: K) => (value: RegisterDraft[K]): void => setDraft((current) => ({ ...current, [key]: value }));
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({}); const submitState = useAuthSubmit(); const { busy, setStatus } = submitState;
  const submit = async (): Promise<void> => {
    if (busy || submitState.waitSeconds > 0) return;
    const city = draft.city === OTHER_CITY ? draft.otherCity : draft.city;
    const checked = validateWithConfirmation(draft, { ...draft, city, organizationName: draft.role === "PLANNER" ? draft.organizationName : "" });
    // B6: the account is created only with an explicit acceptance of the terms and the privacy policy, and Identity records which version.
    const termsError: FieldErrors = termsAccepted ? {} : { terms: t("legal.consent.required") };
    if (!checked.ok || !termsAccepted) {
      const { city: cityError, ...rest } = checked.ok ? {} : checked.errors;
      const fieldErrors = cityError ? { ...rest, [draft.city === OTHER_CITY ? "otherCity" : "city"]: cityError } : rest;
      setErrors({ ...fieldMessages(t, fieldErrors), ...termsError }); setStatus(IDLE); return;
    }
    setErrors({});
    const form = checked.value;
    const prepare = async (session: Session): Promise<void> => {
      if (form.role !== "PLANNER") return;
      await client.request("/identity/organizations", { method: "POST", body: { name: form.organizationName }, headers: { Authorization: `Bearer ${session.accessToken}` }, auth: false });
    };
    await submitState.run(async () => {
      await auth.register({
        email: form.email, password: form.password, role: form.role, termsVersion: acceptedLegalVersion(t),
        givenName: form.givenName, familyName: form.familyName, phone: form.phone, city: form.city, country: form.country,
        locale, timeZone: deviceTimeZone(), marketingOptIn: form.marketingOptIn
      }, prepare);
      return { kind: "busy" };
    });
  };
  const field = (key: Exclude<keyof RegisterDraft, "role" | "marketingOptIn">) => ({ value: draft[key], onChange: set(key), error: errors[key], editable: !busy, testID: `register-${key}` });
  const next = { returnKeyType: "next" as const };
  const submitButton = <SubmitButton label={t("auth.register")} busyLabel={t("auth.creating")} busy={busy} blocked={submitState.waitSeconds > 0} onPress={() => { void submit(); }} testID="register-submit" />;
  return (
    <AuthLayout title={t("auth.registerTitle")} intro={t("auth.registerIntro")} illustration="table">
      <View style={[authStyles.form, { gap: spacing[8] }]}>
        <AuthSection title={t("auth.sectionRole")}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("auth.role")} style={{ gap: spacing[2] }}>
            {SELF_SERVICE_ROLES.map((option) => (
              <ChoiceRow key={option.role} testID={`register-role-${option.role}`} title={t(option.title)} hint={t(option.hint)} selected={draft.role === option.role} disabled={busy} onSelect={() => set("role")(option.role)} />
            ))}
          </View>
          {draft.role === "PLANNER" ? (
            <AuthField label={t("auth.organizationPlanner")} hint={t("auth.organizationPlannerHint")} autoCapitalize="words" autoComplete="organization" textContentType="organizationName" {...next} {...field("organizationName")} />
          ) : null}
        </AuthSection>
        <AuthSection title={t("auth.sectionAbout")}>
          <AuthPair>
            <AuthField label={t("auth.givenName")} autoCapitalize="words" autoComplete="given-name" textContentType="givenName" {...next} {...field("givenName")} />
            <AuthField label={t("auth.familyName")} autoCapitalize="words" autoComplete="family-name" textContentType="familyName" {...next} {...field("familyName")} />
          </AuthPair>
          <AuthField label={t("auth.phone")} hint={t("auth.phoneHint")} keyboardType="phone-pad" inputMode="tel" autoComplete="tel" textContentType="telephoneNumber" {...next} {...field("phone")} />
          <View style={{ gap: spacing[1] }}>
            <Text style={authStyles.label}>{t("auth.city")}</Text>
            <FilterSelect label={t("auth.city")} value={draft.city} onChange={set("city")} options={[...SIGN_UP_CITIES.map((city) => ({ value: city, label: city })), { value: OTHER_CITY, label: t("auth.cityOther") }]} testID="register-city" />
            {errors["city"] ? <Text accessibilityRole="alert" style={authStyles.fieldError}>{errors["city"]}</Text> : null}
          </View>
          {draft.city === OTHER_CITY ? <AuthField label={t("auth.cityOtherLabel")} autoCapitalize="words" textContentType="addressCity" {...next} {...field("otherCity")} /> : null}
        </AuthSection>
        <AuthSection title={t("auth.sectionAccess")}>
          <AuthField label={t("auth.email")} autoComplete="email" keyboardType="email-address" textContentType="emailAddress" {...next} {...field("email")} />
          <AuthField label={t("auth.password")} hint={t("auth.passwordHint")} secret autoComplete="new-password" textContentType="newPassword" {...next} {...field("password")} />
          <AuthField label={t("auth.passwordConfirmation")} secret autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={() => { void submit(); }} {...field("passwordConfirmation")} />
          <View style={{ gap: spacing[1] }}>
            <Checkbox label={t("legal.consent.accept")} value={termsAccepted} onChange={setTermsAccepted} state={busy ? "disabled" : "default"} error={errors["terms"]} />
            <View style={[authStyles.switchRow, { paddingLeft: spacing[8], gap: spacing[4] }]}>
              <TextLink label={t("legal.links.terms")} onPress={() => onNavigate("/terminos")} />
              <TextLink label={t("legal.links.privacy")} onPress={() => onNavigate("/privacidad")} />
            </View>
          </View>
          <Checkbox label={t("auth.marketingOptIn")} value={draft.marketingOptIn} onChange={set("marketingOptIn")} state={busy ? "disabled" : "default"} />
        </AuthSection>
        {compact ? (
          <StickyActions label={t("common.actions")} bleed={0} summary={<FailureBanner submit={submitState} />}>{submitButton}</StickyActions>
        ) : (
          <View style={{ gap: spacing[5] }}>
            {submitButton}
            <FailureBanner submit={submitState} />
          </View>
        )}
      </View>
      <View style={authStyles.switchRow}>
        <Text style={authStyles.switchLead}>{t("auth.haveAccount")}</Text>
        <TextLink label={t("auth.signIn")} onPress={() => onNavigate(loginHref(returnTo))} />
      </View>
    </AuthLayout>
  );
}
