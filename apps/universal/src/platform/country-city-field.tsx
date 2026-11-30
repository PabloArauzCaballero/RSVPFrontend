import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { useColors, useTheme } from "@rsvp/ui";
import { DEFAULT_COUNTRY, PLACE_COUNTRIES, citiesOf, isPlaceCountry, placeChoice } from "@rsvp/auth";
import { Field, FilterSelect, useStyles } from "../host/ui";
import { useT } from "./providers";

/**
 * E10 · Country and city, chosen instead of typed: a country picker (Bolivia first and already chosen) and a city picker with a
 * search field inside its sheet (the sheet stays open while the person types; it closes only on a choice or outside). The lists
 * ship with the app (`@rsvp/auth` places), so it works without network. «Otra ciudad» opens a text field for anything else.
 * What is saved stays the contract's: `country` (ISO alpha-2) and `city` as free text.
 */

/** The value of the «Otra ciudad» row; never a city name (city names have spaces and capitals, this does not). */
export const OTHER_CITY = "__other__";

export interface PlaceDraft { readonly country: string; readonly choice: string; readonly otherCity: string }

/** The draft for a saved profile: a city of the list is selected, any other text goes to «Otra ciudad». */
export function placeDraft(country: string | null | undefined, city: string | null | undefined): PlaceDraft {
  const code = (country ?? "").toUpperCase() || DEFAULT_COUNTRY;
  const found = placeChoice(code, city);
  return found.kind === "listed" ? { country: code, choice: found.city, otherCity: "" } : found.kind === "other" ? { country: code, choice: OTHER_CITY, otherCity: found.city } : { country: code, choice: "", otherCity: "" };
}

/** The city text the draft saves: the chosen city, what was typed under «Otra ciudad», or nothing. */
export const placeCity = (draft: PlaceDraft): string => (draft.choice === OTHER_CITY ? draft.otherCity : draft.choice);

export function CountryCityField({ value, onChange, cityError, countryError, onSubmit, testID = "place" }: { readonly value: PlaceDraft; readonly onChange: (next: PlaceDraft) => void; readonly cityError?: string | undefined; readonly countryError?: string | undefined; /** «Intro» in the «Otra ciudad» text field. */ readonly onSubmit?: () => void; readonly testID?: string }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  // The same label as `Field` (the profile's other inputs), not the host screens' sentence-case label.
  const fieldLabel = useTheme().styles.label;
  const countries = isPlaceCountry(value.country) ? PLACE_COUNTRIES : [...PLACE_COUNTRIES, value.country];
  const countryName = (code: string): string => (isPlaceCountry(code) ? t(`places.countries.${code}`) : code);
  const cities = [
    { value: "", label: t("places.cityNone") },
    ...citiesOf(value.country).map((name) => ({ value: name, label: name })),
    { value: OTHER_CITY, label: t("places.cityOther"), pinned: true }
  ];
  return (
    <View style={{ gap: spacing[4] }}>
      <View>
        <Text style={fieldLabel}>{t("places.country")}</Text>
        <FilterSelect label={t("places.country")} value={value.country} options={countries.map((code) => ({ value: code, label: countryName(code) }))} testID={`${testID}-country`}
          onChange={(country) => { if (country !== value.country) onChange({ country, choice: "", otherCity: "" }); }} />
        {countryError ? <Text role="alert" style={[styles.muted, { color: palette.danger, marginTop: spacing[1] }]}>{countryError}</Text> : null}
      </View>
      <View>
        <Text style={fieldLabel}>{t("places.city")}</Text>
        <FilterSelect label={t("places.city")} value={value.choice} options={cities} testID={`${testID}-city`} onChange={(choice) => onChange({ ...value, choice })} />
        {cityError && value.choice !== OTHER_CITY ? <Text role="alert" style={[styles.muted, { color: palette.danger, marginTop: spacing[1] }]}>{cityError}</Text> : null}
      </View>
      {value.choice === OTHER_CITY ? (
        <Field label={t("places.cityOtherLabel")} placeholder={t("places.cityOtherPlaceholder")} value={value.otherCity} onChange={(otherCity) => onChange({ ...value, otherCity })} error={cityError} testID={`${testID}-city-other`} {...(onSubmit ? { onSubmit } : {})} />
      ) : null}
    </View>
  );
}
