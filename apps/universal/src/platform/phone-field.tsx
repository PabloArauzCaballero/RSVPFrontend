import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { Text, TextInput, View, type StyleProp, type TextStyle } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { SearchableSelect, useTheme, type FilterOption } from "@rsvp/ui";
import { dialCountry, flagOf, parsePhone, phoneCountries, phoneNameLocale, toE164, type PhoneParts } from "@rsvp/forms";
import { useStyles } from "../host/ui";
import { useLocale, useT } from "./providers";

/**
 * V1–V4 · The one phone and WhatsApp field of the app: a country picker (flag and calling code, a search by name or code inside its
 * sheet, Bolivia first and already chosen) and the local number in its own input. The value going in and out is what is saved:
 * E.164 (`+59177377232`) or "" when nothing was typed. A saved number is shown split back into country and number.
 *
 * The field never judges while the person types (V2): the screen passes `error` once the person leaves the field (`onBlur`) or
 * tries to save. Checking is `isValidPhone` from `@rsvp/forms`.
 */

/** Looks of the label, the input and the texts under it, for screens that do not use the forms' style (sign-up). */
export interface PhoneFieldAppearance {
  readonly label?: StyleProp<TextStyle>;
  readonly input?: StyleProp<TextStyle>;
  readonly inputError?: StyleProp<TextStyle>;
  readonly help?: StyleProp<TextStyle>;
  readonly error?: StyleProp<TextStyle>;
}

export interface PhoneFieldProps {
  readonly label: string;
  /** Saved form: E.164 or "". An older number without `+` is shown as a Bolivian (or `defaultCountry`) one. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Leaving the number: the moment to show an error (V2). */
  readonly onBlur?: () => void;
  readonly help?: string;
  readonly error?: string | undefined;
  readonly testID?: string;
  /** false while the form is being sent: neither the number nor the country can change under the request. */
  readonly editable?: boolean;
  /** The person's own number (sign-up, profile, partner request): the phone may offer to fill it. Off for someone else's number (a guest's). */
  readonly own?: boolean;
  readonly onSubmit?: () => void;
  readonly returnKeyType?: "next" | "go" | "done";
  readonly inputRef?: Ref<TextInput>;
  /** Country chosen when the value is empty. Bolivia unless the screen knows better. */
  readonly defaultCountry?: string;
  readonly appearance?: PhoneFieldAppearance;
}

/** The picker's options in the reader's language: «🇧🇴  Bolivia (+591)», found by any language's name, ISO code or calling code. */
export function phoneCountryOptions(locale: string): FilterOption[] {
  const lang = phoneNameLocale(locale);
  return phoneCountries(locale).map((country) => ({
    value: country.iso,
    label: `${country.names[lang]} (+${country.dial})`,
    leading: flagOf(country.iso),
    keywords: [country.iso, country.names.es, country.names.en, country.names.pt, ...country.areas.map((area) => `+${country.dial} ${area}`)].join(" ")
  }));
}

const INTERNATIONAL = /^\s*(\+|00)/;
/** A Bolivian mobile as the empty field's example: the shape of what to type next to +591, with no code. */
const BOLIVIAN_EXAMPLE = "71234567";

export function PhoneField({ label, value, onChange, onBlur, help, error, testID = "phone", editable = true, own = false, onSubmit, returnKeyType, inputRef, defaultCountry, appearance }: PhoneFieldProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const { palette, styles } = useTheme();
  const formStyles = useStyles();
  const options = useMemo(() => phoneCountryOptions(locale), [locale]);
  const [parts, setParts] = useState<PhoneParts>(() => parsePhone(value, defaultCountry));
  // What this field last sent up. A different value coming down (the form was reset or loaded) is shown again, split.
  const sent = useRef(value);
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    setParts((current) => parsePhone(value, current.country));
  }, [value]);

  const change = (next: PhoneParts): void => {
    setParts(next);
    const saved = toE164(next);
    sent.current = saved;
    if (saved !== value) onChange(saved);
  };
  const blur = (): void => {
    // A number pasted or auto-filled with its own code (+54…) moves that code to the picker once the person is done with it.
    if (INTERNATIONAL.test(parts.local)) setParts(parsePhone(toE164(parts), parts.country));
    onBlur?.();
  };
  const dial = dialCountry(parts.country)?.dial;
  const invalid = Boolean(error);
  // The error is tied to the number (`aria-describedby` on the web), not only announced once as an alert.
  const errorId = `${useId()}-error`;

  return (
    <View style={{ gap: spacing[1] }}>
      <Text style={appearance?.label ?? styles.label}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "stretch", gap: spacing[2] }}>
        <SearchableSelect label={t("phoneField.country")} options={options} value={parts.country} sheetTitle compactOnDesktop testID={`${testID}-country`} invalid={invalid} disabled={!editable}
          triggerText={() => (dial ? `+${dial}` : parts.country)} triggerStyle={{ minHeight: 48, flexShrink: 0 }}
          onChange={(country) => change({ ...parts, country })} />
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          {...(help ? { accessibilityHint: help } : {})}
          aria-invalid={invalid || undefined}
          {...(invalid ? { "aria-describedby": errorId } : {})}
          value={parts.local}
          onChangeText={(local) => change({ ...parts, local })}
          onBlur={blur}
          editable={editable}
          keyboardType="phone-pad"
          inputMode="tel"
          autoComplete={own ? "tel" : "off"}
          textContentType={own ? "telephoneNumber" : "none"}
          autoCorrect={false}
          {...(parts.country === "BO" ? { placeholder: BOLIVIAN_EXAMPLE } : {})}
          placeholderTextColor={palette.textMuted}
          maxLength={24}
          testID={testID}
          {...(onSubmit ? { onSubmitEditing: onSubmit } : {})}
          {...(returnKeyType ? { returnKeyType } : onSubmit ? { returnKeyType: "go" as const } : {})}
          style={[appearance?.input ?? styles.input, { flex: 1, minWidth: 0 }, invalid ? (appearance?.inputError ?? styles.inputError) : null]}
        />
      </View>
      {error ? <Text id={errorId} nativeID={errorId} accessibilityRole="alert" style={appearance?.error ?? styles.help}>{error}</Text> : null}
      {help ? <Text style={appearance?.help ?? formStyles.muted}>{help}</Text> : null}
    </View>
  );
}
