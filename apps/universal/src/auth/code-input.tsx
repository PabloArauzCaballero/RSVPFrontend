import { useState, type ReactNode } from "react";
import { Platform, Text, TextInput, View } from "react-native";
import { REGISTRATION_CODE_LENGTH } from "@rsvp/auth";
import { colors, radius, spacing, typography } from "@rsvp/design-tokens";
import { fonts, useTheme } from "@rsvp/ui";
import { useAuthStyles } from "./auth-ui";

/** The box's height at the default text size; with a larger system text the box grows with its digit (V30) instead of cutting it. */
const BOX_HEIGHT = 56;
/**
 * V30 · how far the digit follows the system text size. Six boxes share a phone's width (about 50 pt each at 390): up to 1.6× the
 * digit still fits inside its box; beyond that it would be cut on the sides, and the code is already large.
 */
export const CODE_DIGIT_MAX_SCALE = 1.6;
const BOX_MAX_WIDTH = 56;
/** What can only be typed on the web: the text of the real field is invisible, the boxes show it. */
const hiddenInk = Platform.select({ web: { caretColor: "transparent", outlineStyle: "none", boxShadow: "none" }, default: {} }) as object;

export interface CodeInputProps {
  readonly label: string;
  readonly value: string;
  /** Receives only digits, at most {@link REGISTRATION_CODE_LENGTH}. Pasting "123 456" or "123-456" gives 123456. */
  readonly onChange: (digits: string) => void;
  /** Called once when the last digit lands (typing or pasting): the screen sends the code without another tap. */
  readonly onComplete?: (digits: string) => void;
  readonly error?: string;
  readonly editable?: boolean;
  readonly autoFocus?: boolean;
  readonly testID?: string;
}

/**
 * Six boxes for a code e-mailed to the person. Behind them is ONE real text field (digits keyboard, `one-time-code` autofill, paste),
 * so the browser and the phone treat it as a code field and a screen reader reads "label, edit text" with the digits, never six
 * unlabelled inputs. The boxes are drawing only (hidden from assistive technology). The active box and a ring show the focus.
 */
export function CodeInput({ label, value, onChange, onComplete, error, editable = true, autoFocus = false, testID }: CodeInputProps): ReactNode {
  const authStyles = useAuthStyles();
  const palette = colors[useTheme().scheme];
  const [focused, setFocused] = useState(false);
  const errorId = `${testID ?? "code"}-error`;
  const handle = (text: string): void => {
    const digits = text.replace(/\D/g, "").slice(0, REGISTRATION_CODE_LENGTH);
    onChange(digits);
    if (digits.length === REGISTRATION_CODE_LENGTH && digits !== value) onComplete?.(digits);
  };
  const active = Math.min(value.length, REGISTRATION_CODE_LENGTH - 1);
  return (
    <View style={{ gap: spacing[1] }}>
      <Text style={authStyles.label}>{label}</Text>
      <View style={{ position: "relative", opacity: editable ? 1 : 0.6 }}>
        <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: "row", gap: spacing[2], justifyContent: "space-between" }} pointerEvents="none">
          {Array.from({ length: REGISTRATION_CODE_LENGTH }, (_, index) => {
            const isActive = focused && index === active && editable;
            return (
              <View key={index} testID={testID ? `${testID}-box-${index}` : undefined}
                style={{ flex: 1, maxWidth: BOX_MAX_WIDTH, minWidth: 0, minHeight: BOX_HEIGHT, paddingVertical: spacing[1], alignItems: "center", justifyContent: "center", borderRadius: radius.md, backgroundColor: palette.surface,
                  borderWidth: isActive ? 2 : 1, borderColor: error ? palette.danger : isActive ? palette.text : palette.fieldBorder }}>
                <Text maxFontSizeMultiplier={CODE_DIGIT_MAX_SCALE} style={{ color: palette.text, fontSize: typography.fontSize["2xl"], fontFamily: fonts.display, fontWeight: "500" }}>{value[index] ?? ""}</Text>
              </View>
            );
          })}
        </View>
        <TextInput
          accessibilityLabel={label} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} aria-required
          value={value} onChangeText={handle} editable={editable} testID={testID} autoFocus={autoFocus}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          keyboardType="number-pad" inputMode="numeric" autoComplete="one-time-code" textContentType="oneTimeCode" autoCapitalize="none" autoCorrect={false} spellCheck={false}
          selectionColor="transparent" caretHidden
          style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%", color: "transparent", backgroundColor: "transparent", borderWidth: 0, fontSize: typography.fontSize["2xl"], letterSpacing: 24 }, hiddenInk]}
        />
      </View>
      {error ? <Text nativeID={errorId} accessibilityRole="alert" style={authStyles.fieldError}>{error}</Text> : null}
    </View>
  );
}
