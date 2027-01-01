import { createElement, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { SearchableSelect } from './searchable-select';
import { sheetMaxHeight, useSheetBottom } from './sheet-room';
import { radius, spacing, typography } from '@rsvp/design-tokens';
import { fonts } from './fonts';
import { useTheme } from './theme';

export interface FilterOption<T extends string = string> {
  value: T;
  /** Already translated. */
  label: string;
  /** Optional count shown as "Label (n)". */
  count?: number;
  /** Stays visible while searching (e.g. "Otra ciudad"). */
  pinned?: boolean;
  /** Drawn before the label and hidden from screen readers (a flag): the label alone names the option. Searchable pickers only. */
  leading?: string;
  /** More text the search matches, not shown (another language's name, a code). */
  keywords?: string;
}

export interface FilterSelectProps<T extends string = string> {
  /** Accessible name of the control (translated), e.g. "Filtrar invitados". */
  label: string;
  options: readonly FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Searchable pickers: a `pinned` option chosen with something written in the search field comes here with that text, when given («Otro…» → «telescopio»). */
  onPickPinned?: (value: T, query: string) => void;
  testID?: string;
  /** Center the searchable picker within a bounded panel on desktop web. */
  compactOnDesktop?: boolean;
  /** The searchable sheet shows `label` as its title above the search field (opt-in; off keeps every existing sheet as it is). */
  sheetTitle?: boolean;
}

export interface SearchableSelectProps<T extends string = string> extends FilterSelectProps<T> {
  /** A short text for the closed button when the option's label is too long for it (the phone field shows «+591»); the accessible name keeps the full label. */
  triggerText?: (option: FilterOption<T>) => string;
  /** Style of the closed button's box (the phone field fixes its width beside the number). */
  triggerStyle?: StyleProp<ViewStyle>;
  /** The closed button is drawn as invalid (red border), like the field next to it. */
  invalid?: boolean;
  /** The closed button cannot be opened (the form is saving): the value cannot change under a request on its way. */
  disabled?: boolean;
}

/** Up to this many options a row of chips reads better; above it, use `FilterSelect`. */
export const FILTER_SELECT_THRESHOLD = 3;
/** Above this many options the picker gets a search field (web and native). */
export const SEARCH_THRESHOLD = 8;
const TOUCH = 44;
const text = (option: FilterOption): string => (option.count === undefined ? option.label : `${option.label} (${option.count})`);

/**
 * Filter picker for more than `FILTER_SELECT_THRESHOLD` options. Web: a native `<select>` (keyboard, mobile pickers and
 * screen readers for free; 44 px tall; themed with `color-scheme`). Native: a button that opens a sheet of radios.
 */
export function FilterSelect<T extends string = string>({ label, options, value, onChange, onPickPinned, testID, compactOnDesktop = false, sheetTitle = false }: FilterSelectProps<T>) {
  const { palette, scheme } = useTheme();
  const [open, setOpen] = useState(false);
  const { height } = useWindowDimensions();
  const sheetBottom = useSheetBottom();
  const current = options.find((option) => option.value === value) ?? options[0];
  if (!current) return null;
  if (options.length > SEARCH_THRESHOLD) return <SearchableSelect label={label} options={options} value={value} onChange={onChange} compactOnDesktop={compactOnDesktop} sheetTitle={sheetTitle} {...(onPickPinned ? { onPickPinned } : {})} {...(testID ? { testID } : {})} />;
  const box = { minHeight: TOUCH, borderRadius: radius.button, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: palette.surface };

  if (Platform.OS === 'web') {
    const chevron = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="12" height="8" viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="${palette.textMuted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    return createElement(
      'select',
      {
        'aria-label': label,
        'data-testid': testID,
        value,
        onChange: (event: { target: { value: string } }) => onChange(event.target.value as T),
        style: {
          boxSizing: 'border-box', minHeight: TOUCH, maxWidth: '100%', padding: `0 ${spacing[8]}px 0 ${spacing[3]}px`, borderRadius: radius.button, border: `1px solid ${palette.fieldBorder}`,
          backgroundColor: palette.surface, color: palette.text, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontWeight: 500, cursor: 'pointer', colorScheme: scheme,
          appearance: 'none', WebkitAppearance: 'none', backgroundImage: `url("data:image/svg+xml,${chevron}")`, backgroundRepeat: 'no-repeat', backgroundPosition: `right ${spacing[3]}px center`
        }
      },
      options.map((option) => createElement('option', { key: option.value, value: option.value }, text(option)))
    );
  }

  return (
    <View>
      <Pressable role="combobox" accessibilityLabel={`${label}: ${text(current)}`} aria-expanded={open} testID={testID} onPress={() => setOpen(true)} style={[box, { justifyContent: 'center', paddingHorizontal: spacing[3] }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] }}>
          <Text style={{ color: palette.text, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontWeight: '500' }}>{text(current)}</Text>
          <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 8, height: 8, marginTop: -4, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: palette.textMuted, transform: [{ rotate: '45deg' }] }} />
        </View>
      </Pressable>
      <Modal transparent visible={open} animationType="none" onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityLabel={label} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: palette.scrim }} onPress={() => setOpen(false)}>
          {/* Capped at 80 % of the window: the rows scroll inside it and the last one clears the home indicator (V37). A press inside never reaches the scrim. */}
          <Pressable accessible={false} onPress={(event) => event.stopPropagation()} {...(testID ? { testID: `${testID}-sheet` } : {})} style={{ maxHeight: sheetMaxHeight(height), backgroundColor: palette.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderColor: palette.border, paddingTop: spacing[3], paddingBottom: sheetBottom }}>
            <ScrollView role="radiogroup" accessibilityLabel={label} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: spacing[3] }}>
            {options.map((option) => {
              const on = option.value === value;
              return (
                <Pressable key={option.value} role="radio" aria-checked={on} accessibilityLabel={text(option)} onPress={() => { setOpen(false); onChange(option.value); }} style={{ minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: spacing[4], borderRadius: radius.md, backgroundColor: on ? palette.primaryMuted : 'transparent' }}>
                  <Text style={{ color: palette.text, fontSize: typography.fontSize.base, fontFamily: fonts.sans, fontWeight: on ? '600' : '400' }}>{text(option)}</Text>
                </Pressable>
              );
            })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
