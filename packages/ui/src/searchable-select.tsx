import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { radius, spacing, typography } from '@rsvp/design-tokens';
import { fonts } from './fonts';
import { filterBySearch } from './search-text';
import { useTheme } from './theme';
import type { FilterSelectProps } from './filter-select';

const TOUCH = 44;
/** Visible height: on a phone's browser the keyboard shrinks `visualViewport`, not the window, so the sheet follows it. */
function useVisibleHeight(active: boolean): number {
  const { height } = useWindowDimensions();
  const [visible, setVisible] = useState<number | null>(null);
  useEffect(() => {
    const viewport = Platform.OS === 'web' && active ? (globalThis as { visualViewport?: { height: number; addEventListener: (type: string, fn: () => void) => void; removeEventListener: (type: string, fn: () => void) => void } }).visualViewport : undefined;
    if (!viewport) return undefined;
    const update = () => setVisible(viewport.height);
    update();
    viewport.addEventListener('resize', update);
    return () => { viewport.removeEventListener('resize', update); setVisible(null); };
  }, [active]);
  return visible ?? height;
}

const text = (option: { label: string; count?: number }): string => (option.count === undefined ? option.label : `${option.label} (${option.count})`);

/**
 * The sheet opens with `animationType="none"` on purpose: iOS' fade starts the content at opacity 0 and, with the keyboard
 * rising at the same time, the sheet looked blank. The chosen row also carries a check, so the mark never depends on colour alone.
 *
 * Long-list picker (web and native): a button that opens a sheet with a search field on top and the radios under it.
 * Filtering ignores case and accents; "pinned" options stay; an empty result says so. The sheet lifts above the keyboard
 * and the list scrolls inside the room that is left, so the keyboard never covers an option.
 */
export function SearchableSelect<T extends string = string>({ label, options, value, onChange, testID }: FilterSelectProps<T>) {
  const { palette, strings } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const height = useVisibleHeight(open);
  const input = useRef<TextInput>(null);
  const listId = useId();
  const current = options.find((option) => option.value === value) ?? options[0];
  const shown = useMemo(() => filterBySearch(options, query), [options, query]);
  const matches = shown.some((option) => !option.pinned) || (!query.trim() && shown.length > 0);
  if (!current) return null;
  const close = () => { setOpen(false); setQuery(''); };
  // Closing returns the focus to the trigger on web (native restores it by itself).
  const trigger = useRef<View>(null);
  const closeAndFocus = () => { close(); if (Platform.OS === 'web') setTimeout(() => (trigger.current as unknown as HTMLElement | null)?.focus?.(), 0); };
  const box = { minHeight: TOUCH, borderRadius: radius.button, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: palette.surface };

  return (
    <View>
      <Pressable ref={trigger} role="combobox" accessibilityLabel={`${label}: ${text(current)}`} aria-expanded={open} aria-controls={listId} testID={testID} onPress={() => setOpen(true)} style={[box, { justifyContent: 'center', paddingHorizontal: spacing[3] }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] }}>
          <Text style={{ color: palette.text, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontWeight: '500' }}>{text(current)}</Text>
          <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 8, height: 8, marginTop: -4, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: palette.textMuted, transform: [{ rotate: '45deg' }] }} />
        </View>
      </Pressable>
      <Modal transparent statusBarTranslucent visible={open} animationType="none" onRequestClose={closeAndFocus} onShow={() => input.current?.focus()}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined} style={{ flex: 1 }}>
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Pressable role="button" accessibilityLabel={strings.close} onPress={closeAndFocus} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.scrim }} />
            <View style={{ backgroundColor: palette.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderColor: palette.border, padding: spacing[3], paddingBottom: spacing[6], gap: spacing[2], maxHeight: Math.max(240, height * 0.8) }}>
              <TextInput
                ref={input}
                autoFocus
                value={query}
                onChangeText={setQuery}
                accessibilityLabel={`${strings.searchPlaceholder}: ${label}`}
                placeholder={strings.searchPlaceholder}
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                clearButtonMode="while-editing"
                testID={testID ? `${testID}-search` : undefined}
                style={{ minHeight: TOUCH, paddingHorizontal: spacing[3], borderRadius: radius.button, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: palette.surface, color: palette.text, fontFamily: fonts.sans, fontSize: typography.fontSize.base }}
              />
              <Text role="status" accessibilityLiveRegion="polite" style={matches ? { height: 0, overflow: 'hidden' } : { color: palette.textMuted, fontFamily: fonts.sans, fontSize: typography.fontSize.base, paddingHorizontal: spacing[4] }}>{matches ? '' : strings.searchNoResults}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
                <View id={listId} role="radiogroup" accessibilityLabel={label}>
                  {shown.map((option) => {
                    const on = option.value === value;
                    return (
                      <Pressable key={option.value} role="radio" aria-checked={on} accessibilityLabel={text(option)} testID={testID ? `${testID}-option-${option.value}` : undefined} onPress={() => { closeAndFocus(); onChange(option.value); }} style={{ minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: spacing[4], borderRadius: radius.md, backgroundColor: on ? palette.primaryMuted : 'transparent' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] }}>
                          <Text style={{ flexShrink: 1, color: palette.text, fontSize: typography.fontSize.base, fontFamily: fonts.sans, fontWeight: on ? '600' : '400' }}>{text(option)}</Text>
                          {on ? <Text aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ color: palette.primary, fontSize: typography.fontSize.base, fontWeight: '700' }}>✓</Text> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
