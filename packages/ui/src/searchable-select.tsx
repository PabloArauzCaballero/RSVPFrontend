import { useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { radius, spacing, typography } from '@rsvp/design-tokens';
import { fonts } from './fonts';
import { filterBySearch } from './search-text';
import { useTheme } from './theme';
import type { FilterOption, SearchableSelectProps } from './filter-select';

const TOUCH = 44;
const DESKTOP_MIN_WIDTH = 960;
const DESKTOP_PANEL_SIZE = 480;
/**
 * Room under the sheet's last row. The phone's home indicator (iPhone) or gesture bar must not sit on the last option (V37):
 * native reads the device's safe area from the app's SafeAreaProvider; the web asks the browser (`env(safe-area-inset-bottom)`).
 * Never less than the old fixed margin.
 */
function useSheetBottom(): number {
  const insets = useContext(SafeAreaInsetsContext);
  if (Platform.OS === 'web') return `max(${spacing[6]}px, env(safe-area-inset-bottom))` as unknown as number;
  return Math.max(spacing[6], (insets?.bottom ?? 0) + spacing[2]);
}
/** Visible height: on a phone's browser the keyboard shrinks `visualViewport`, not the window, so the sheet follows it. */
function useVisibleHeight(active: boolean, height: number): number {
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
/** What a row or the closed button draws: the label after its `leading` mark (a flag). The accessible name is `text`, without the mark. */
const drawn = (option: FilterOption, body: string): string => (option.leading ? `${option.leading}  ${body}` : body);

/**
 * The sheet opens with `animationType="none"` on purpose: iOS' fade starts the content at opacity 0 and, with the keyboard
 * rising at the same time, the sheet looked blank. The chosen row also carries a check, so the mark never depends on colour alone.
 *
 * Long-list picker (web and native): a button that opens a sheet with a search field on top and the radios under it.
 * Filtering ignores case and accents; "pinned" options stay; an empty result says so. The sheet lifts above the keyboard
 * and the list scrolls inside the room that is left, so the keyboard never covers an option.
 */
export function SearchableSelect<T extends string = string>({ label, options, value, onChange, testID, compactOnDesktop = false, sheetTitle = false, triggerText, triggerStyle, invalid = false, disabled = false }: SearchableSelectProps<T>) {
  const { palette, strings, styles } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const window = useWindowDimensions();
  const height = useVisibleHeight(open, window.height);
  const sheetBottom = useSheetBottom();
  const desktop = compactOnDesktop && Platform.OS === 'web' && window.width >= DESKTOP_MIN_WIDTH;
  const input = useRef<TextInput>(null);
  const trigger = useRef<View>(null);
  const listId = useId();
  const current = options.find((option) => option.value === value) ?? options[0];
  const shown = useMemo(() => filterBySearch(options, query), [options, query]);
  const matches = shown.some((option) => !option.pinned) || (!query.trim() && shown.length > 0);
  if (!current) return null;
  const close = () => { setOpen(false); setQuery(''); };
  // Closing returns the focus to the trigger on web (native restores it by itself). Calling it on `onDismiss` as well
  // guarantees focus lands on the trigger after react-native-web's ModalFocusTrap unmounts on Escape.
  const focusTrigger = () => { if (Platform.OS === 'web') setTimeout(() => (trigger.current as unknown as HTMLElement | null)?.focus?.(), 0); };
  const closeAndFocus = () => { close(); focusTrigger(); };
  const box = { minHeight: TOUCH, borderRadius: radius.button, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: palette.surface };

  return (
    <View>
      <Pressable ref={trigger} role="combobox" accessibilityLabel={`${label}: ${text(current)}`} aria-expanded={open} aria-controls={listId} aria-disabled={disabled || undefined} accessibilityState={{ disabled, expanded: open }} disabled={disabled} testID={testID} onPress={() => { if (!disabled) setOpen(true); }} style={[box, { justifyContent: 'center', paddingHorizontal: spacing[3] }, triggerStyle, invalid && { borderColor: styles.inputError.borderColor }, disabled && styles.buttonDisabled]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] }}>
          <Text numberOfLines={triggerText ? 1 : undefined} style={{ flexShrink: 1, color: palette.text, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontWeight: '500' }}>{drawn(current, triggerText ? triggerText(current) : text(current))}</Text>
          <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 8, height: 8, marginTop: -4, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: palette.textMuted, transform: [{ rotate: '45deg' }] }} />
        </View>
      </Pressable>
      <Modal transparent statusBarTranslucent visible={open} animationType="none" onDismiss={focusTrigger} onRequestClose={closeAndFocus} onShow={() => input.current?.focus()}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined} style={{ flex: 1 }}>
          <View style={[{ flex: 1, justifyContent: 'flex-end' }, desktop && { justifyContent: 'center', alignItems: 'center', padding: spacing[4] }]}>
            <Pressable role="button" accessibilityLabel={strings.close} onPress={closeAndFocus} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.scrim }} />
            <View
              testID={testID ? `${testID}-panel` : undefined}
              style={[
                { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, padding: spacing[3], gap: spacing[2] },
                desktop
                  ? { width: '100%', maxWidth: DESKTOP_PANEL_SIZE, maxHeight: Math.min(DESKTOP_PANEL_SIZE, height * 0.8), borderRadius: radius.lg }
                  : { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingBottom: sheetBottom, maxHeight: Math.max(240, height * 0.8) }
              ]}
            >
              {/* With `sheetTitle`, the sheet says what is being chosen («Ciudad»), as an iOS sheet does, above its search field. */}
              {sheetTitle ? <Text accessibilityRole="header" aria-level={2} numberOfLines={1} testID={testID ? `${testID}-title` : undefined} style={{ color: palette.text, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontWeight: '600', paddingHorizontal: spacing[1], paddingTop: spacing[1], flexShrink: 0 }}>{label}</Text> : null}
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
                          <Text style={{ flexShrink: 1, color: palette.text, fontSize: typography.fontSize.base, fontFamily: fonts.sans, fontWeight: on ? '600' : '400' }}>{drawn(option, text(option))}</Text>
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
