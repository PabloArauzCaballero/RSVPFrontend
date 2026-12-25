import { useEffect, useRef, useState, useSyncExternalStore, type PropsWithChildren, type ReactNode, type Ref } from "react";
import { Dimensions, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type KeyboardTypeOptions, type TextInput, type TextInputProps } from "react-native";
import { usePathname, useRouter, type Href } from "expo-router";
import { ApiError } from "@rsvp/api-client";
import { Button, CheckMark, DatePicker, Enter, fonts, Input, NoticeMark, OverlayEnter, overlayAnimation, pressVisual, TimePicker, useColors, useReducedMotion, useTheme } from "@rsvp/ui";
import { LoadingContent, type LoadingKind } from "../platform/loading-content";
import { colors, radius, spacing, typography, type ColorTheme } from "@rsvp/design-tokens";
import type { AppLocale } from "@rsvp/i18n/server";
import { loginHref } from "../auth/routes";
import { useT } from "../platform/providers";
import { saveProblem } from "./save-problems";

/** Building blocks shared by the host and admin screens. No copy lives here: callers pass translated text. */

const fontFamily = fonts.sans;
const fontDisplay = fonts.display;
const MIN_TOUCH = 44;
const MAX_CONTENT_WIDTH = 880;
const SECTION_MAX_WIDTH = 720;
const MULTILINE_HEIGHT = 120;
/** Below this window width a card is on a phone: 32 px of inner padding there took a fifth of the screen and wrapped short lines (M2). */
export const COMPACT_BELOW = 600;
const STATUS_CONFLICT = 409;
const STATUS_FORBIDDEN = 403;
const STATUS_NOT_FOUND = 404;
const STATUS_INVALID = 422;
const STATUS_BAD_REQUEST = 400;
const STATUS_TOO_MANY = 429;
const STATUS_UNAUTHORIZED = 401;

/** Style sheet of one palette. Never build it at module level from a single palette: it is created once per scheme below. */
function createHostStyles(palette: (typeof colors)[ColorTheme], compact: boolean) {
  return StyleSheet.create({
  page: { flexGrow: 1, backgroundColor: palette.canvas },
  content: { width: "100%", maxWidth: MAX_CONTENT_WIDTH, alignSelf: "center", padding: spacing[4], gap: spacing[6] },
  title: { color: palette.text, fontSize: typography.fontSize["2xl"], lineHeight: typography.lineHeight["2xl"], fontWeight: "500", letterSpacing: -0.7, fontFamily: fontDisplay },
  subtitle: { color: palette.text, fontSize: typography.fontSize.xl, lineHeight: typography.lineHeight.xl, fontWeight: "500", letterSpacing: -0.4, fontFamily: fontDisplay },
  itemTitle: { color: palette.text, fontSize: typography.fontSize.base, lineHeight: 22, fontWeight: "600", fontFamily },
  body: { color: palette.text, fontSize: typography.fontSize.base, lineHeight: typography.lineHeight.base, fontFamily },
  muted: { color: palette.textMuted, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm + 2, fontFamily },
  label: { color: palette.text, fontSize: typography.fontSize.sm, fontWeight: "600", fontFamily },
  input: { minHeight: MIN_TOUCH + 4, borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, paddingHorizontal: spacing[3], color: palette.text, backgroundColor: palette.surface, fontSize: typography.fontSize.base, fontFamily },
  inputError: { borderColor: palette.danger },
  // One rhythm for every card: 20 px inside on a phone, 32 px from 600 px. The gap follows so a card never looks emptier inside than around it.
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.lg, padding: compact ? spacing[5] : spacing[8], gap: compact ? spacing[4] : spacing[5] },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing[3], alignItems: "center" },
  nav: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  navItem: { minHeight: MIN_TOUCH, justifyContent: "center", paddingHorizontal: spacing[4], borderRadius: radius.md, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.fieldBorder },
  navItemCurrent: { backgroundColor: palette.surfaceMuted, borderColor: palette.text },
  button: { minHeight: MIN_TOUCH + 4, alignItems: "center", justifyContent: "center", borderRadius: radius.button, paddingHorizontal: spacing[4], backgroundColor: palette.primary },
  buttonSecondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: palette.fieldBorder },
  buttonDanger: { backgroundColor: palette.danger },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: palette.onPrimary, fontWeight: "600", fontSize: typography.fontSize.base, fontFamily },
  buttonTextSecondary: { color: palette.text },
  notice: { borderRadius: radius.md, padding: spacing[4], gap: spacing[2], borderWidth: 1, borderColor: palette.border },
  noticeError: { backgroundColor: palette.dangerBg, borderColor: palette.danger },
  noticeInfo: { backgroundColor: palette.surfaceMuted },
  noticeSuccess: { backgroundColor: palette.successBg },
  option: { minHeight: MIN_TOUCH + 4, justifyContent: "center", paddingHorizontal: spacing[4], paddingVertical: spacing[3], borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, backgroundColor: palette.surface },
  choice: { minHeight: MIN_TOUCH, justifyContent: "center", paddingHorizontal: spacing[4], borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, backgroundColor: palette.surface },
  choiceSelected: { borderColor: palette.text, backgroundColor: palette.surfaceMuted },
  optionSelected: { borderColor: palette.text, backgroundColor: palette.surfaceMuted },
  overlay: { flex: 1, justifyContent: "center", padding: spacing[4], backgroundColor: palette.scrim },
  dialog: { width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.lg, padding: spacing[6], gap: spacing[4] }
  });
}

type HostStyles = ReturnType<typeof createHostStyles>;
const sheets: Readonly<Record<ColorTheme, Readonly<Record<"wide" | "compact", HostStyles>>>> = {
  light: { wide: createHostStyles(colors.light, false), compact: createHostStyles(colors.light, true) },
  dark: { wide: createHostStyles(colors.dark, false), compact: createHostStyles(colors.dark, true) }
};

const subscribeToWindow = (onChange: () => void): (() => void) => {
  const subscription = Dimensions.addEventListener("change", onChange);
  return () => subscription.remove();
};
const isCompactWindow = (): boolean => Dimensions.get("window").width < COMPACT_BELOW;

/**
 * True on a phone-sized window (below `COMPACT_BELOW`): cards and tiles tighten their inner padding.
 * It reads a boolean snapshot, not the width: `useStyles()` runs in hundreds of components, and a resize or a rotation
 * only re-renders them when the window crosses 600 px, never for every pixel (`useWindowDimensions` would).
 */
export function useCompact(): boolean {
  return useSyncExternalStore(subscribeToWindow, isCompactWindow, isCompactWindow);
}

/** The shared host/admin/provider styles for the active scheme and window size. Call it in the component that draws. */
export function useStyles(): HostStyles {
  const compact = useCompact();
  return sheets[useTheme().scheme][compact ? "compact" : "wide"];
}

export { BackRow, Screen, type NavItem, type NavTab, type ScreenBack } from "./shell";
/** Personality primitives (docs/design/primitives.md): screens import them from here next to `Screen`, `Section`, `Notice`. */
export { ScreenActions, useScreenActionsInHeader } from "./shell";
export { CheckMark, Celebrate, EmptyState, FILTER_SELECT_THRESHOLD, FilterSelect, Illustration, OverflowMenu, PageIntro, StickyActions, SuccessNote, type FilterOption, type OverflowMenuItem } from "@rsvp/ui";

/** A form or settings block. Capped at a readable measure so fields never stretch across a wide screen. */
export function Section({ title, children }: PropsWithChildren<{ readonly title: string }>): ReactNode {
  const styles = useStyles();
  return <View style={[styles.card, { maxWidth: SECTION_MAX_WIDTH }]}><Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{title}</Text>{children}</View>;
}

export interface FieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly help?: string;
  readonly error?: string;
  readonly multiline?: boolean;
  readonly placeholder?: string;
  readonly keyboardType?: KeyboardTypeOptions;
  readonly testID?: string;
  /** Enter in a single-line field. */
  readonly onSubmit?: () => void;
  readonly trailing?: ReactNode;
  readonly inputRef?: Ref<TextInput>;
  readonly maxLength?: number;
  readonly editable?: boolean;
  /** Data, not prose (a CSV, a code): the mono face. It also keeps a very long unbroken paste fast: kerning a 200 000-character run in Geist took seconds. */
  readonly mono?: boolean;
  /** Leaving the field: the moment a form shows what is wrong with it, never on each key (V2). */
  readonly onBlur?: () => void;
  /**
   * What the field holds, so the phone and the browser can offer the saved value (V43): `"name"`, `"given-name"`, `"email"`, `"tel"`,
   * `"url"`, `"street-address"`… Email, web address and phone keyboards get theirs by default; a name field must say so.
   */
  readonly autoComplete?: TextInputProps["autoComplete"];
  /** iOS' own name for the same thing (`"name"`, `"emailAddress"`, `"URL"`…); defaults like `autoComplete`. */
  readonly textContentType?: TextInputProps["textContentType"];
  /** Overrides the capitalisation the keyboard picks (V43): email and web addresses never start with a capital; a name uses `"words"`. */
  readonly autoCapitalize?: TextInputProps["autoCapitalize"];
}

/**
 * What a keyboard type implies for the field (V43): an email or a web address is typed as is (no capital, no correction) and the device
 * may offer the saved one; a phone number may be filled in too. An explicit prop on `Field` always wins.
 */
const KEYBOARD_DEFAULTS: Readonly<Partial<Record<KeyboardTypeOptions, Pick<TextInputProps, "autoComplete" | "textContentType" | "autoCapitalize" | "autoCorrect">>>> = {
  "email-address": { autoComplete: "email", textContentType: "emailAddress", autoCapitalize: "none", autoCorrect: false },
  url: { autoComplete: "url", textContentType: "URL", autoCapitalize: "none", autoCorrect: false },
  "phone-pad": { autoComplete: "tel", textContentType: "telephoneNumber" }
};

/** The typing props `Field` hands to its input: the keyboard's defaults, then what the caller states. Exported for its unit test. */
export function fieldTyping({ keyboardType, autoComplete, textContentType, autoCapitalize }: Pick<FieldProps, "keyboardType" | "autoComplete" | "textContentType" | "autoCapitalize">): Pick<TextInputProps, "autoComplete" | "textContentType" | "autoCapitalize" | "autoCorrect"> {
  const defaults = (keyboardType ? KEYBOARD_DEFAULTS[keyboardType] : undefined) ?? {};
  return {
    ...defaults,
    ...(autoComplete ? { autoComplete } : {}),
    ...(textContentType ? { textContentType } : {}),
    ...(autoCapitalize ? { autoCapitalize } : {})
  };
}

export function Field({ label, value, onChange, help, error, multiline, placeholder, keyboardType, testID, onSubmit, trailing, inputRef, maxLength, editable = true, mono = false, onBlur, autoComplete, textContentType, autoCapitalize }: FieldProps): ReactNode {
  const styles = useStyles();
  const typing = fieldTyping({ keyboardType, autoComplete, textContentType, autoCapitalize });
  return (
    <View style={{ gap: spacing[1] }}>
      <Input inputRef={inputRef} label={label} accessibilityHint={help} value={value} onChangeText={onChange} {...(onBlur ? { onBlur } : {})} placeholder={placeholder} keyboardType={keyboardType} testID={testID} error={error} state={editable ? "default" : "disabled"} trailing={trailing}
        multiline={multiline} maxLength={maxLength} {...typing} onSubmitEditing={multiline ? undefined : onSubmit} returnKeyType={onSubmit && !multiline ? "go" : undefined} style={[multiline ? { minHeight: MULTILINE_HEIGHT, paddingVertical: spacing[2], textAlignVertical: "top" as const } : null, mono ? { fontFamily: fonts.mono } : null]} />
      {help ? <Text style={styles.muted}>{help}</Text> : null}
    </View>
  );
}

export interface PickerInputProps { readonly label: string; readonly value: string; readonly onChange: (value: string) => void; readonly help?: string; readonly error?: string; readonly testID?: string }

/** The invitation calendar uses the celebration's zone for its Today shortcut. */
export function DateInput({ label, value, onChange, help, error, testID, calendar, minimumDate }: PickerInputProps & {
  readonly calendar?: { readonly locale: AppLocale; readonly timeZone: string };
  readonly minimumDate?: string;
}): ReactNode {
  const styles = useStyles();
  return (
    <View style={{ gap: spacing[1] }}>
      <DatePicker label={label} value={value} onChange={onChange} {...(calendar ? { calendar } : {})} {...(minimumDate ? { minimumDate } : {})} {...(error ? { error } : {})} {...(testID ? { testID } : {})} />
      {help ? <Text style={styles.muted}>{help}</Text> : null}
    </View>
  );
}

/** A time of day chosen with the device's clock; the value stays 24-hour `HH:MM`. */
export function TimeInput({ label, value, onChange, help, error, testID }: PickerInputProps): ReactNode {
  const styles = useStyles();
  return (
    <View style={{ gap: spacing[1] }}>
      <TimePicker label={label} value={value} onChange={onChange} {...(error ? { error } : {})} {...(testID ? { testID } : {})} />
      {help ? <Text style={styles.muted}>{help}</Text> : null}
    </View>
  );
}

export interface Choice<TValue extends string> { readonly value: TValue; readonly label: string; readonly description?: string; /** Language-independent handle for browser and device tests. */ readonly testID?: string }

export function ChoiceGroup<TValue extends string>({ label, choices, value, onChange, disabled = false, fill = false }: { /** Short options share the row evenly instead of leaving a ragged edge (admin filters). */ readonly fill?: boolean; readonly label: string; readonly choices: readonly Choice<TValue>[]; readonly value: TValue | null; readonly onChange: (value: TValue) => void; /** Blocks changes while a request that depends on the choice is in flight. */ readonly disabled?: boolean }): ReactNode {
  const styles = useStyles();
  // Short labels read as one wrapped row of options; a choice that needs an explanation gets its own row.
  const described = choices.some((choice) => choice.description);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: spacing[3] }}>
      <Text style={styles.label}>{label}</Text>
      <View style={described ? { gap: spacing[2] } : styles.row}>
        {choices.map((choice) => {
          const selected = choice.value === value;
          return (
            <Pressable key={choice.value} {...(choice.testID ? { testID: choice.testID } : {})} accessibilityRole="radio" aria-checked={selected} aria-disabled={disabled} disabled={disabled} accessibilityLabel={choice.label} onPress={() => onChange(choice.value)} style={[described ? styles.option : styles.choice, !described && fill ? { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, alignItems: "center", paddingHorizontal: spacing[2] } : null, selected && (described ? styles.optionSelected : styles.choiceSelected), disabled && styles.buttonDisabled]}>
              <Text style={[styles.body, selected && { fontWeight: "600" }]}>{choice.label}</Text>
              {choice.description ? <Text style={styles.muted}>{choice.description}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** An on/off option in a group (destinations, weekdays). On is the filled outline, a drawn tick and a heavier label: never colour alone.
 *  `locked` is an option that cannot change but is not unavailable (the main language): not pressable, yet it keeps its normal look. */
export function ToggleChip({ label, on, onPress, testID, disabled = false, locked = false }: { readonly label: string; readonly on: boolean; readonly onPress: () => void; readonly testID?: string; readonly disabled?: boolean; readonly locked?: boolean }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable role="checkbox" aria-checked={on} aria-disabled={disabled || locked} disabled={disabled || locked} accessibilityLabel={label} onPress={onPress} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)} {...(testID ? { testID } : {})}>
      <View style={[styles.choice, { flexDirection: "row", alignItems: "center", gap: spacing[2] }, on && styles.choiceSelected, disabled && styles.buttonDisabled, pressVisual(pressed && !disabled && !locked, reduced)]}>
        {on ? <View style={{ width: 5, height: 10, marginTop: -2, borderRightWidth: 2, borderBottomWidth: 2, borderColor: palette.primary, transform: [{ rotate: "45deg" }] }} /> : null}
        <Text style={[styles.body, on && { fontWeight: "600" }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** Host and admin actions are the shared `@rsvp/ui` Button; only the busy/disabled vocabulary is adapted here. */
export function ActionButton({ label, onPress, variant = "primary", busy = false, disabled = false, testID, icon, accessibilityLabel, buttonRef }: { readonly buttonRef?: Ref<View>; readonly icon?: string; readonly label: string; /** The name a screen reader says, when the visible label alone does not say what it acts on. */ readonly accessibilityLabel?: string; readonly onPress: () => void; readonly variant?: "primary" | "secondary" | "danger"; readonly busy?: boolean; readonly disabled?: boolean; readonly testID?: string }): ReactNode {
  return <Button accessibilityLabel={accessibilityLabel ?? label} icon={icon} variant={variant} state={busy ? "loading" : disabled ? "disabled" : "default"} onPress={onPress} testID={testID} buttonRef={buttonRef}>{label}</Button>;
}

/**
 * A notice beside the content. `label` gives the region an accessible name (its visible title, so the reader and the eye agree), and `role`
 * overrides the default live role: a lasting problem that is not the answer to what the person just did is "status", not an interrupting "alert".
 */
export function Notice({ kind = "info", label, role, testID, children }: PropsWithChildren<{ readonly kind?: "info" | "error" | "success"; readonly label?: string; readonly role?: "status" | "alert"; readonly testID?: string }>): ReactNode {
  const styles = useStyles();
  const tone = { info: styles.noticeInfo, error: styles.noticeError, success: styles.noticeSuccess }[kind];
  const content = typeof children === "string" ? <Text style={styles.body}>{children}</Text> : children;
  // Success carries the drawn check of the D: the one celebratory gesture of the product.
  const named = { ...(label ? { "aria-label": label } : {}), ...(testID ? { testID } : {}) };
  if (kind === "success") return <Enter from="down"><View role={role ?? "status"} {...named} style={[styles.notice, tone, { flexDirection: "row", alignItems: "center", gap: spacing[3] }]}><CheckMark size={24} tone="success" /><View style={{ flex: 1, gap: spacing[2] }}>{content}</View></View></Enter>;
  // Errors and information pair the same way: one drawn mark (a disc with a stem and a dot) beside the words, top-aligned with the first line.
  return <Enter from="down"><View role={role ?? (kind === "error" ? "alert" : "status")} {...named} style={[styles.notice, tone, { flexDirection: "row", alignItems: "flex-start", gap: spacing[3] }]}><View style={{ paddingTop: 1 }}><NoticeMark tone={kind === "error" ? "error" : "info"} /></View><View style={{ flex: 1, minWidth: 0, gap: spacing[2] }}>{content}</View></View></Enter>;
}

/** Translates an API failure into what the person can do about it. */
const SERVER_ERROR_CLASS = 5;
const isServerError = (status: number): boolean => Math.floor(status / 100) === SERVER_ERROR_CLASS;
/** 409 codes that are not "someone saved first": each has its own wording under `host.errors`. */
const CONFLICT_CODE_KEY: Readonly<Record<string, string>> = { SLUG_TAKEN: "slugTaken", SLUG_IMMUTABLE: "slugImmutable", CELEBRATION_ARCHIVED: "archived", INVALID_TRANSITION: "invalidTransition" };

export function errorMessage(error: unknown, t: ReturnType<typeof useT>, typed = true): string {
  if (!(error instanceof ApiError)) return error instanceof TypeError ? t(typed ? "host.errors.network" : "host.errors.networkLoad") : t("host.common.error");
  const conflictKey = error.status === STATUS_CONFLICT ? CONFLICT_CODE_KEY[error.problem?.code ?? ""] : undefined;
  if (conflictKey) return t(`host.errors.${conflictKey}`);
  if (isServerError(error.status)) return t(typed ? "host.errors.server" : "host.errors.serverLoad");
  const problem = saveProblem(error);
  if (problem && !problem.generic) return t(problem.key);
  const byStatus: Readonly<Record<number, () => string>> = {
    [STATUS_UNAUTHORIZED]: () => t("errors.unauthorized"),
    [STATUS_CONFLICT]: () => t("host.common.conflict"),
    [STATUS_FORBIDDEN]: () => t("host.common.forbidden"),
    [STATUS_NOT_FOUND]: () => t("host.common.notFound"),
    // Never the server's `title`: it is English for developers ("Validation failed"), not for the host (V40). A known code was mapped above.
    [STATUS_INVALID]: () => t("host.errors.save.INVALID"),
    [STATUS_BAD_REQUEST]: () => t("host.errors.save.BAD_REQUEST"),
    [STATUS_TOO_MANY]: () => (error.retryAfterSeconds ? t("errors.tooManyWait", { seconds: Math.ceil(error.retryAfterSeconds) }) : t("errors.tooMany"))
  };
  return byStatus[error.status]?.() ?? t("host.common.error");
}

/** A stale-version conflict (the reload makes sense); other 409 codes are final answers about the request itself. */
export const isConflict = (error: unknown): boolean => error instanceof ApiError && error.status === STATUS_CONFLICT && !CONFLICT_CODE_KEY[error.problem?.code ?? ""];

export const isUnauthorized = (error: unknown): boolean => error instanceof ApiError && error.status === STATUS_UNAUTHORIZED;

/** Its own component, so only a lost session follows the app's path (AN-3: it changes for every mounted screen on every navigation). */
function SignInAgain(): ReactNode {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  return <ActionButton variant="secondary" label={t("errors.signInAgain")} onPress={() => router.replace(loginHref(pathname) as Href)} />;
}

/**
 * Failure notice with the next step per status (REQ-F04-06): 409 offers a reload, 401 (the silent
 * refresh already failed) offers signing in again and comes back to this page, 403/422/404 explain.
 */
export function ErrorNotice({ error, onReload, typed = true }: { /** `false` for a button or a switch: nothing was written, so «tus cambios siguen aquí» would not be true. */ readonly typed?: boolean; readonly error: unknown; readonly onReload?: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  if (!error) return null;
  return (
    <Notice kind="error">
      <Text style={styles.body}>{errorMessage(error, t, typed)}</Text>
      {isConflict(error) && onReload ? <ActionButton icon="refresh" variant="secondary" label={t("host.common.reload")} onPress={onReload} /> : null}
      {isUnauthorized(error) ? <SignInAgain /> : null}
    </Notice>
  );
}

/** Loading state of a whole screen or section: rows shaped like the content that is coming (never a lone spinner). */
export function Loading({ kind = "list" }: { readonly kind?: LoadingKind }): ReactNode {
  return <LoadingContent kind={kind} />;
}

/**
 * `busy` shows the confirm button as loading and refuses a second confirm, Cancel and Escape until the request ends.
 * On the web, Escape is Cancel from inside the dialog itself: react-native-web's Modal only hears Escape (and only traps the focus) once it
 * calls itself active, one render after the dialog is already on screen. `focusCancel` puts the focus on the safe button as it opens
 * (a dialog asked for by something else than a button of the screen, such as leaving with unsaved edits); closing gives it back to where it was.
 */
export function ConfirmDialog({ visible, title, body, confirmLabel, cancelLabel, danger, busy = false, still = false, confirmTestID, cancelTestID, focusCancel = false, onConfirm, onCancel, onDismiss, children }: PropsWithChildren<{ readonly visible: boolean; readonly title: string; readonly body: string; readonly confirmLabel: string; /** When «Cancelar» would be ambiguous (the action itself cancels something), name the way back. */ readonly cancelLabel?: string; readonly danger?: boolean; readonly busy?: boolean; /** No opening motion on any platform (the table of events: decision 7, nothing moves on the phone). */ readonly still?: boolean; readonly confirmTestID?: string; readonly cancelTestID?: string; /** Web: the focus goes to Cancel when the dialog opens. */ readonly focusCancel?: boolean; readonly onConfirm: () => void; readonly onCancel: () => void; readonly onDismiss?: () => void }>): ReactNode {
  const styles = useStyles();
  const t = useT();
  const cancelButton = useRef<View>(null);
  useEffect(() => { if (visible && focusCancel && Platform.OS === "web") cancelButton.current?.focus(); }, [visible, focusCancel]);
  // react-native-web forwards onKeyUp to the DOM node but the View types do not declare it, hence the `as object` cast. Stopping the
  // event keeps the Modal's own Escape listener (on the document) from cancelling a second time.
  const escape = Platform.OS === "web" ? ({ onKeyUp: (event: { readonly key: string; stopPropagation: () => void }) => { if (event.key !== "Escape") return; event.stopPropagation(); if (!busy) onCancel(); } } as object) : {};
  return (
    <Modal visible={visible} accessibilityLabel={title} transparent animationType={still ? "none" : overlayAnimation("fade")} onDismiss={onDismiss} onRequestClose={busy ? () => undefined : onCancel}>
      {/* A dialog with a field (duplicate, unpublish with a reason, a code): the keyboard shrinks the room and the dialog scrolls in what is left,
          so its buttons are never under the keyboard (V38). iOS pads the bottom; Android resizes the window, so it lowers the height. */}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.overlay, { padding: 0 }]}>
        <ScrollView testID="confirm-dialog-scroll" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: spacing[4] }} keyboardShouldPersistTaps="handled">
        <OverlayEnter from="none"><View accessibilityViewIsModal accessibilityRole="alert" style={styles.dialog} {...escape}>
          <Text accessibilityRole="header" style={styles.subtitle}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          {children}
          <View style={styles.row}>
            <ActionButton label={confirmLabel} variant={danger ? "danger" : "primary"} busy={busy} onPress={onConfirm} {...(confirmTestID ? { testID: confirmTestID } : {})} />
            <ActionButton icon="close" label={cancelLabel ?? t("host.common.cancel")} variant="secondary" disabled={busy} onPress={onCancel} buttonRef={cancelButton} {...(cancelTestID ? { testID: cancelTestID } : {})} />
          </View>
        </View></OverlayEnter>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
