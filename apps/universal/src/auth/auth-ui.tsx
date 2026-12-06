import { useRef, useState, type PropsWithChildren, type ReactNode, type Ref } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type TextInputProps } from "react-native";
import { colors, radius, spacing, typography, type ColorTheme } from "@rsvp/design-tokens";
import { ActionDock, CheckMark, Enter, ILLUSTRATION_GROUPS, ILLUSTRATION_PASTEL, Illustration, Logo, NavIcon, NoticeMark, PressFeedback, StickyActions, fonts, useTheme, type IllustrationName } from "@rsvp/ui";
import type { GuestLocale } from "@rsvp/i18n";
import { useGuestLanguageControl } from "../guest/guest-language";
import { PhoneField, type PhoneFieldProps } from "../platform/phone-field";
import { useLocalePreference, useT } from "../platform/providers";

/**
 * Building blocks of the sign-in, sign-up and recovery screens. Visual world: the invitation paper (brief
 * `minimalista-brief.md`). Bone canvas, ink actions, a serif title and air; on wide screens a quiet editorial
 * column beside the form, on narrow ones the form alone under a plain header. No bands, patterns or colour fields.
 * Copy always arrives translated.
 */

const MIN_TOUCH = 44;
const WIDE_BREAKPOINT = 900;
const FORM_WIDTH = 400;
const displayFamily = fonts.display;
const textFamily = fonts.sans;
/** react-native-web understands outline styles that the native types do not declare. */
const ringFor = (color: string): object => Platform.select({ web: { outlineColor: color, outlineWidth: 2, outlineOffset: 2 }, default: {} }) as object;
const focusRings = { light: ringFor(colors.light.primary), dark: ringFor(colors.dark.primary) } as const;
/** Focus ring of the active scheme (ink on both). */
export function useAuthFocusRing(): object {
  return focusRings[useTheme().scheme];
}

/** Auth style sheet of one palette. */
function createAuthStyles(palette: (typeof colors)[ColorTheme]) {
  return StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.canvas },
  rootWide: { flexDirection: "row" },
  brand: { flex: 1, minWidth: 0, backgroundColor: palette.canvas, borderRightWidth: 1, borderRightColor: palette.border, paddingHorizontal: spacing[16], paddingVertical: spacing[12], justifyContent: "space-between" },
  pitchBody: { color: palette.textMuted, fontSize: 18, lineHeight: 29, maxWidth: 420, fontFamily: textFamily },
  pitch: { color: palette.text, fontSize: 56, lineHeight: 61, fontWeight: "500", letterSpacing: -1.5, maxWidth: 520, fontFamily: displayFamily },
  panel: { flex: 1, backgroundColor: palette.surface },
  panelNarrow: { backgroundColor: palette.surface },
  panelWide: { flexGrow: 0, flexShrink: 0, flexBasis: "auto", width: 560 },
  panelContent: { flexGrow: 1 },
  narrowHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: spacing[6] },
  panelContentNarrow: { padding: spacing[6], paddingTop: spacing[8], paddingBottom: spacing[12], alignItems: "center" },
  panelContentWide: { alignItems: "center", justifyContent: "center", paddingHorizontal: spacing[8], paddingVertical: spacing[12] },
  column: { width: "100%", maxWidth: FORM_WIDTH, gap: spacing[8] },
  title: { color: palette.text, fontSize: typography.fontSize["2xl"], lineHeight: typography.lineHeight["2xl"], fontWeight: "500", letterSpacing: -0.9, fontFamily: displayFamily },
  intro: { color: palette.textMuted, fontSize: typography.fontSize.base, lineHeight: typography.lineHeight.base, fontFamily: textFamily },
  form: { gap: spacing[5] },
  label: { color: palette.text, fontSize: typography.fontSize.sm, fontWeight: "600", fontFamily: textFamily },
  inputRow: { flexDirection: "row", alignItems: "stretch" },
  input: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH + 4, borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, paddingHorizontal: spacing[3], color: palette.text, backgroundColor: palette.surface, fontSize: typography.fontSize.base, fontFamily: textFamily },
  inputWithToggle: { borderTopRightRadius: 0, borderBottomRightRadius: 0 },
  inputError: { borderColor: palette.danger },
  toggle: { flexShrink: 0, width: MIN_TOUCH + 4, minHeight: MIN_TOUCH + 4, alignItems: "center", justifyContent: "center", borderWidth: 1, borderLeftWidth: 0, borderColor: palette.fieldBorder, borderTopRightRadius: radius.md, borderBottomRightRadius: radius.md, backgroundColor: palette.surface },
  hint: { color: palette.textMuted, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, fontFamily: textFamily },
  fieldError: { color: palette.danger, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, fontFamily: textFamily },
  primary: { minHeight: MIN_TOUCH + 4, alignItems: "center", justifyContent: "center", borderRadius: radius.button, backgroundColor: palette.primary, paddingHorizontal: spacing[4] },
  primaryBusy: { opacity: 0.6 },
  primaryText: { color: palette.onPrimary, fontSize: typography.fontSize.base, fontWeight: "500", fontFamily: textFamily },
  link: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", alignSelf: "flex-start" },
  linkText: { color: palette.text, fontSize: typography.fontSize.sm, fontWeight: "500", textDecorationLine: "underline", fontFamily: textFamily },
  forgotRow: { alignItems: "flex-end", marginTop: -spacing[3] },
  switchRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[1] },
  switchLead: { color: palette.textMuted, fontSize: typography.fontSize.sm, fontFamily: textFamily },
  banner: { borderRadius: radius.md, padding: spacing[4], backgroundColor: palette.dangerBg, borderWidth: 1, borderColor: palette.danger },
  bannerOk: { backgroundColor: palette.successBg, borderColor: palette.success },
  bannerText: { color: palette.text, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, fontFamily: textFamily },
  languages: { flexDirection: "row", alignItems: "center", borderRadius: radius.button, borderWidth: 1, borderColor: palette.border, padding: 1, gap: 2 },
  language: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: spacing[2], alignItems: "center", justifyContent: "center", borderRadius: radius.button },
  languageActive: { backgroundColor: palette.surfaceMuted },
  languageText: { color: palette.textMuted, fontSize: typography.fontSize.sm, fontWeight: "600", letterSpacing: 0.4, fontFamily: textFamily },
  languageTextActive: { color: palette.text },
  headEnd: { flexDirection: "row", alignItems: "center", gap: spacing[3] },
  consentRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing[3] },
  /** The same box as the news checkbox below it (22 pt, 12 pt to the text); `hitSlop` makes the target 44 pt. */
  consentBox: { width: 22, height: 22, marginTop: 2 },
  consentSquare: { width: 22, height: 22, borderRadius: 4, borderWidth: 1, borderColor: palette.fieldBorder, alignItems: "center", justifyContent: "center", backgroundColor: palette.surface },
  consentSquareOn: { backgroundColor: palette.primary, borderColor: palette.primary },
  consentText: { flex: 1, color: palette.textMuted, fontSize: typography.fontSize.base, lineHeight: typography.lineHeight.base, fontFamily: textFamily },
  inlineLink: { color: palette.text, fontWeight: "600", textDecorationLine: "underline" },
  matchHint: { color: palette.success, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, fontFamily: textFamily },
  roleOption: { minHeight: MIN_TOUCH + 12, justifyContent: "center", paddingHorizontal: spacing[4], paddingVertical: spacing[3], borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, backgroundColor: palette.surface },
  roleOptionActive: { borderColor: palette.text, backgroundColor: palette.surfaceMuted },
  section: { gap: spacing[4], paddingTop: spacing[2] },
  sectionTitle: { color: palette.textMuted, fontSize: typography.fontSize.xs, fontWeight: "600", letterSpacing: 0.6, textTransform: "uppercase", fontFamily: textFamily },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: spacing[4] },
  pairItem: { flexGrow: 1, flexShrink: 1, flexBasis: 160, minWidth: 0 },
  roleTitle: { color: palette.text, fontSize: typography.fontSize.base, fontWeight: "600", fontFamily: textFamily },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing[6], backgroundColor: palette.canvas, gap: spacing[4] }
  });
}

type AuthStyles = ReturnType<typeof createAuthStyles>;
const sheets: Readonly<Record<ColorTheme, AuthStyles>> = { light: createAuthStyles(colors.light), dark: createAuthStyles(colors.dark) };

/** The auth styles for the active scheme. Call it in the component that draws. */
export function useAuthStyles(): AuthStyles {
  return sheets[useTheme().scheme];
}


/**
 * E9: the language as a small segmented control in the header (ES · EN), not a pair of loose buttons at the end of the form. Each segment
 * is a 44 pt target and says the full language name to a screen reader; the group is a radio group named «Idioma».
 */
export function LanguageSwitch(): ReactNode {
  const authStyles = useAuthStyles();
  const focusRing = useAuthFocusRing();
  const t = useT();
  const app = useLocalePreference();
  // V26: inside the guest screens the switch shows and sets the guest language (ES · EN · PT), the one the screen is really in.
  const guest = useGuestLanguageControl();
  const locale: GuestLocale = guest?.locale ?? app.locale;
  const options: readonly GuestLocale[] = guest?.options ?? app.options;
  const choose = (option: GuestLocale): void => { if (guest) guest.choose(option); else if (option !== "pt-BR") app.setLocale(option); };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t("language.label")} style={authStyles.languages} testID="auth-language">
      {options.map((option) => (
        <Pressable key={option} accessibilityRole="radio" aria-checked={option === locale} accessibilityState={{ checked: option === locale }} accessibilityLabel={t(`language.${option}`)} onPress={() => choose(option)} style={[authStyles.language, option === locale && authStyles.languageActive, focusRing]} testID={`auth-language-${option}`}>
          <Text aria-hidden style={[authStyles.languageText, option === locale && authStyles.languageTextActive]}>{option.slice(0, 2).toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * The primary action of a short form (sign in, recover, reset). MV-D1: on a phone it is the fixed bar at the bottom edge, whatever the length of the form; from the wide layout it follows the fields.
 * `summary` (status or error) goes with the bar so a failure stays in view next to the button.
 */
export function FormActions({ children, summary }: { readonly children: ReactNode; readonly summary?: ReactNode }): ReactNode {
  const t = useT();
  const compact = useWindowDimensions().width < WIDE_BREAKPOINT;
  if (compact) return <StickyActions label={t("common.actions")} bleed={0} ground="surface" {...(summary ? { summary } : {})}>{children}</StickyActions>;
  return <View style={{ gap: spacing[5] }}>{children}{summary}</View>;
}

/** MV-D4: "never yellow". The host group's pastel is yellow, so a host figure on these screens takes the blue one; the other groups keep theirs. Tokens and the rest of the product are untouched. */
function authPastel(name: IllustrationName): "blue" | undefined {
  return ILLUSTRATION_PASTEL[ILLUSTRATION_GROUPS[name]] === "yellow" ? "blue" : undefined;
}

/** Wide: a quiet editorial column (logo, serif pitch, one line illustration) beside the form. Narrow: a plain header with the logo, then the form. */
export function AuthLayout({ title, intro, illustration = "invitation", progress, children }: PropsWithChildren<{ readonly title: string; readonly intro: string; /** Line illustration, decorative: large in the editorial column on wide screens and small beside the logo on a phone (MV-D4). */ readonly illustration?: IllustrationName; /** A progress bar kept above the title (the sign-up steps, MV-D2). */ readonly progress?: ReactNode }>): ReactNode {
  const authStyles = useAuthStyles();
  const t = useT();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;
  return (
    <View style={[authStyles.root, wide && authStyles.rootWide]}>
      {wide ? (
        <View style={authStyles.brand}>
          <View style={[authStyles.narrowHead, { paddingBottom: 0 }]}><Logo tone="auto" height={32} /><LanguageSwitch /></View>
          <View style={{ gap: spacing[6] }}>
            <Illustration name={illustration} tone="auto" size="lg" pastel={authPastel(illustration)} />
            <Text accessibilityElementsHidden aria-hidden style={authStyles.pitch}>{t("auth.brandPitch")}</Text>
            <Text accessibilityElementsHidden aria-hidden style={authStyles.pitchBody}>{t("auth.brandBody")}</Text>
          </View>
          <View />
        </View>
      ) : null}
      <ActionDock fixed inset={spacing[6]} style={wide ? authStyles.panelWide : undefined}>
      <ScrollView role="main" tabIndex={0} style={[authStyles.panel, !wide && authStyles.panelNarrow]} contentContainerStyle={[authStyles.panelContent, wide ? authStyles.panelContentWide : authStyles.panelContentNarrow]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        {wide ? null : <View style={[authStyles.column, authStyles.narrowHead]}><Logo tone="auto" height={28} /><View style={authStyles.headEnd}><LanguageSwitch /><Illustration name={illustration} tone="auto" size="sm" pastel={authPastel(illustration)} /></View></View>}
        <View style={authStyles.column}>
          {progress}
          <Enter from="down"><View style={{ gap: spacing[3] }}>
            <Text accessibilityRole="header" aria-level={1} style={authStyles.title}>{title}</Text>
            <Text style={authStyles.intro}>{intro}</Text>
          </View></Enter>
          {children}
        </View>
      </ScrollView>
      </ActionDock>
    </View>
  );
}

export interface AuthFieldProps extends Pick<TextInputProps, "autoComplete" | "keyboardType" | "returnKeyType" | "onSubmitEditing" | "textContentType" | "autoCapitalize" | "inputMode"> {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error?: string;
  readonly hint?: string;
  readonly secret?: boolean;
  readonly editable?: boolean;
  readonly testID?: string;
  /** Called when the field loses focus (the confirmation field shows a mismatch then, not on every key). */
  readonly onBlur?: () => void;
  /** A positive note under the field (the two passwords match), shown when there is no error. */
  readonly success?: string;
  /** The text field itself, so «Siguiente» on the keyboard can move the focus to it. */
  readonly inputRef?: Ref<TextInput>;
}

/** V1 · The sign-up's phone: the app's one phone field (country picker and number, saved in E.164) drawn with the sign-up's look. */
export function AuthPhoneField({ hint, error, ...props }: Omit<PhoneFieldProps, "appearance" | "help" | "own"> & { readonly hint?: string }): ReactNode {
  const authStyles = useAuthStyles();
  const focusRing = useAuthFocusRing();
  return <PhoneField {...props} own {...(error ? { error } : hint ? { help: hint } : {})} appearance={{ label: authStyles.label, input: [authStyles.input, focusRing], inputError: authStyles.inputError, help: authStyles.hint, error: authStyles.fieldError }} />;
}

/**
 * Visible label, error tied to the field, and for passwords a reveal toggle: an eye drawn in the icon stroke (E9), a 48 pt square that says
 * «Mostrar contraseña» / «Ocultar contraseña» and its pressed state to a screen reader; never a word button that crowds the field.
 */
export function AuthField({ label, value, onChange, error, hint, secret = false, editable = true, testID, onBlur, success, inputRef, ...input }: AuthFieldProps): ReactNode {
  const authStyles = useAuthStyles();
  const focusRing = useAuthFocusRing();
  const t = useT();
  const palette = colors[useTheme().scheme];
  const [revealed, setRevealed] = useState(false);
  const errorId = `${testID ?? label}-error`;
  return (
    <View style={{ gap: spacing[1] }}>
      <Text style={authStyles.label}>{label}</Text>
      <View style={authStyles.inputRow}>
        <TextInput
          ref={inputRef} accessibilityLabel={label} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} aria-required
          value={value} onChangeText={onChange} editable={editable} testID={testID} secureTextEntry={secret && !revealed} autoCapitalize="none" autoCorrect={false} {...(onBlur ? { onBlur } : {})}
          style={[authStyles.input, secret && authStyles.inputWithToggle, error ? authStyles.inputError : null, focusRing]} {...input}
        />
        {secret ? (
          <Pressable accessibilityRole="button" accessibilityLabel={revealed ? t("auth.hidePassword") : t("auth.showPassword")} aria-pressed={revealed} accessibilityState={{ selected: revealed }} onPress={() => setRevealed((current) => !current)} style={[authStyles.toggle, error ? authStyles.inputError : null, focusRing]} hitSlop={4} {...(testID ? { testID: `${testID}-toggle` } : {})}>
            <NavIcon name={revealed ? "eyeOff" : "eye"} size={22} color={palette.text} />
          </Pressable>
        ) : null}
      </View>
      {hint && !error && !success ? <Text style={authStyles.hint}>{hint}</Text> : null}
      {success && !error ? <Text role="status" style={authStyles.matchHint}>{success}</Text> : null}
      {error ? <Text nativeID={errorId} accessibilityRole="alert" style={authStyles.fieldError}>{error}</Text> : null}
    </View>
  );
}

/** Where the confirmation stands while it is typed: nothing yet, a mismatch (once it can no longer become a match), or a match. */
export function confirmationState(password: string, confirmation: string): "empty" | "typing" | "mismatch" | "match" {
  if (!confirmation) return "empty";
  if (confirmation === password) return "match";
  return password.startsWith(confirmation) ? "typing" : "mismatch";
}

export interface NewPasswordFieldsProps {
  readonly password: string;
  readonly confirmation: string;
  readonly onPassword: (value: string) => void;
  readonly onConfirmation: (value: string) => void;
  /** Already translated messages of a failed submit: `password` and `confirmation`. */
  readonly errors: { readonly password?: string | undefined; readonly confirmation?: string | undefined };
  readonly labels: { readonly password: string; readonly confirmation: string };
  readonly editable: boolean;
  readonly onSubmit: () => void;
  /** testID of the first field; the second one is `${testID}-confirm`. */
  readonly testID: string;
}

/**
 * E1/E9: the new password typed twice, with the same eye on both fields. The mismatch is said as soon as the second entry can no longer
 * match (or when it loses focus), not after the button; a match is confirmed in words, never by colour alone. Used by sign-up, recovery,
 * the e-mailed link and the password change.
 */
export function NewPasswordFields({ password, confirmation, onPassword, onConfirmation, errors, labels, editable, onSubmit, testID }: NewPasswordFieldsProps): ReactNode {
  const t = useT();
  const [left, setLeft] = useState(false);
  const confirmRef = useRef<TextInput>(null);
  const state = confirmationState(password, confirmation);
  const liveMismatch = state === "mismatch" || (left && state === "typing") ? t("auth.validation.passwordMismatch") : undefined;
  return (
    <>
      <AuthField label={labels.password} value={password} onChange={onPassword} error={errors.password} hint={t("auth.passwordHint")} secret autoComplete="new-password" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => confirmRef.current?.focus()} editable={editable} testID={testID} />
      <AuthField inputRef={confirmRef} label={labels.confirmation} value={confirmation} onChange={(value) => { onConfirmation(value); setLeft(false); }} onBlur={() => setLeft(true)}
        error={state === "match" ? undefined : errors.confirmation ?? liveMismatch} success={state === "match" && password ? t("auth.passwordsMatch") : undefined}
        secret autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={onSubmit} editable={editable} testID={`${testID}-confirm`} />
    </>
  );
}

/**
 * E9: the terms checkbox with the two documents linked inside its own sentence («Acepto los Términos de uso y la Política de privacidad»).
 * The box is a 44 pt checkbox; the links open the documents and do not toggle it. `[terms]` and `[privacy]` mark the links in the copy.
 */
export function ConsentCheckbox({ value, onChange, onOpenTerms, onOpenPrivacy, disabled = false, error, testID }: { readonly value: boolean; readonly onChange: (value: boolean) => void; readonly onOpenTerms: () => void; readonly onOpenPrivacy: () => void; readonly disabled?: boolean; readonly error?: string | undefined; readonly testID?: string }): ReactNode {
  const authStyles = useAuthStyles();
  const focusRing = useAuthFocusRing();
  const t = useT();
  const palette = colors[useTheme().scheme];
  const terms = t("legal.links.terms"), privacy = t("legal.links.privacy");
  const sentence = t("auth.consent.sentence");
  const plain = sentence.replace("[terms]", terms).replace("[privacy]", privacy);
  const parts = sentence.split(/(\[terms\]|\[privacy\])/);
  const errorId = `${testID ?? "consent"}-error`;
  return (
    <View style={{ gap: spacing[1] }}>
      <View style={authStyles.consentRow}>
        <Pressable accessibilityRole="checkbox" accessibilityLabel={plain} aria-checked={value} accessibilityState={{ checked: value, disabled }} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          disabled={disabled} onPress={() => onChange(!value)} hitSlop={11} style={[authStyles.consentBox, focusRing]} {...(testID ? { testID } : {})}>
          <View style={[authStyles.consentSquare, value && authStyles.consentSquareOn, error && !value ? authStyles.inputError : null]}>
            {value ? <View style={{ width: 6, height: 11, marginTop: -2, borderRightWidth: 2, borderBottomWidth: 2, borderColor: palette.onPrimary, transform: [{ rotate: "45deg" }] }} /> : null}
          </View>
        </Pressable>
        <Text style={authStyles.consentText} onPress={disabled ? undefined : () => onChange(!value)} accessibilityElementsHidden={false}>
          {parts.map((part, index) => part === "[terms]" ? <Text key={index} accessibilityRole="link" accessibilityLabel={t("auth.consent.openTerms")} style={authStyles.inlineLink} onPress={onOpenTerms} suppressHighlighting={false} {...(testID ? { testID: `${testID}-terms` } : {})}>{terms}</Text>
            : part === "[privacy]" ? <Text key={index} accessibilityRole="link" accessibilityLabel={t("auth.consent.openPrivacy")} style={authStyles.inlineLink} onPress={onOpenPrivacy} {...(testID ? { testID: `${testID}-privacy` } : {})}>{privacy}</Text>
            : part)}
        </Text>
      </View>
      {error ? <Text nativeID={errorId} accessibilityRole="alert" style={authStyles.fieldError}>{error}</Text> : null}
    </View>
  );
}

/** `blocked` keeps the label but refuses presses (a 429 cooldown); `busy` also swaps the label. */
export function SubmitButton({ label, busyLabel, busy, blocked = false, onPress, testID }: { readonly label: string; readonly busyLabel: string; readonly busy: boolean; readonly blocked?: boolean; readonly onPress: () => void; readonly testID?: string }): ReactNode {
  const authStyles = useAuthStyles();
  const focusRing = useAuthFocusRing();
  const unavailable = busy || blocked;
  return (
    <PressFeedback accessibilityLabel={busy ? busyLabel : label} aria-busy={busy} aria-disabled={unavailable} disabled={unavailable} onPress={onPress} testID={testID} style={[{ borderRadius: radius.md }, focusRing]}>
      <View style={[authStyles.primary, unavailable && authStyles.primaryBusy]}>
        <Text style={authStyles.primaryText}>{busy ? busyLabel : label}</Text>
      </View>
    </PressFeedback>
  );
}

export function TextLink({ label, onPress }: { readonly label: string; readonly onPress: () => void }): ReactNode {
  const authStyles = useAuthStyles();
  const focusRing = useAuthFocusRing();
  return <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={[authStyles.link, focusRing]}><Text style={authStyles.linkText}>{label}</Text></Pressable>;
}

/** Errors say what happened and how to go on. Every banner pairs one drawn mark with its words: the D's check for success, the disc with a stem and a dot for an error. */
export function Banner({ kind, children }: PropsWithChildren<{ readonly kind: "error" | "success" }>): ReactNode {
  const authStyles = useAuthStyles();
  return (
    <View role={kind === "error" ? "alert" : "status"} style={[authStyles.banner, kind === "success" && authStyles.bannerOk, { flexDirection: "row", alignItems: "flex-start", gap: spacing[3] }]}>
      <View style={{ paddingTop: 1 }}>{kind === "success" ? <CheckMark size={24} tone="success" /> : <NoticeMark tone="error" />}</View>
      <Text style={[authStyles.bannerText, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

/** A group of fields under a quiet heading, so a long form reads as three short steps. */
export function AuthSection({ title, children }: PropsWithChildren<{ readonly title: string }>): ReactNode {
  const authStyles = useAuthStyles();
  return (
    <View role="group" aria-label={title} style={authStyles.section}>
      <Text accessibilityRole="header" aria-level={2} style={authStyles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

/** Two short fields side by side when there is room (first and last name), stacked on a phone. */
export function AuthPair({ children }: PropsWithChildren): ReactNode {
  const authStyles = useAuthStyles();
  const items = Array.isArray(children) ? children : [children];
  return <View style={authStyles.pair}>{items.map((child, index) => <View key={index} style={authStyles.pairItem}>{child}</View>)}</View>;
}

/** Seconds at which the countdown of a resend control is said aloud (and again when it ends): not every tick, which would talk over the person. */
const RESEND_MILESTONES: readonly number[] = [30, 10];

/**
 * «Ask for another code». While the wait runs it is NOT a control: it keeps its name (the label does not change every second, so a
 * screen reader is not read a new link each time), is `aria-disabled`, cannot take focus or be pressed, and shows the seconds left.
 * A polite live region says the wait only at milestones and when it ends.
 */
export function ResendLink({ label, seconds, countdownLabel, soonLabel, readyLabel, onPress }: { readonly label: string; readonly seconds: number; readonly countdownLabel: string; readonly soonLabel: (seconds: number) => string; readonly readyLabel: string; readonly onPress: () => void }): ReactNode {
  const authStyles = useAuthStyles();
  const focusRing = useAuthFocusRing();
  const counted = useRef(false);
  if (seconds > 0) counted.current = true;
  const announcement = seconds > 0 ? (RESEND_MILESTONES.includes(seconds) ? soonLabel(seconds) : "") : counted.current ? readyLabel : "";
  const waiting = seconds > 0;
  return (
    <View>
      <Pressable accessibilityRole="link" accessibilityLabel={label} disabled={waiting} aria-disabled={waiting} focusable={!waiting} tabIndex={waiting ? -1 : 0}
        onPress={waiting ? undefined : onPress} style={[authStyles.link, waiting && { opacity: 0.6 }, focusRing]}>
        <Text style={[authStyles.linkText, waiting && { textDecorationLine: "none" }]}>{waiting ? countdownLabel : label}</Text>
      </Pressable>
      <View role="status" accessibilityLiveRegion="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
        <Text>{announcement}</Text>
      </View>
    </View>
  );
}
