import { useEffect, type PropsWithChildren, type ReactNode } from 'react';
import { Keyboard, Modal as NativeModal, Platform, Pressable, Text, View } from 'react-native';
import { radius, spacing, typography } from '@rsvp/design-tokens';
import { fonts } from './fonts';
import { ActionDockContext } from './action-dock-shared';
import { overlayAnimation } from './index';
import { useTheme } from './theme';

const TOUCH = 44;
/** The home indicator of a Face ID iPhone: the sheet's last row never sits under it (the modal covers the whole screen). */
const HOME_INDICATOR = 34;
const FIELD_HEIGHT = 48;

/**
 * iOS: the bottom sheet that holds the system picker of a date or time field. «Cancelar» on the left, the field's name in the
 * middle and «Listo» on the right, as iOS draws its own sheets; tapping outside also cancels. Opening it hides the keyboard, and
 * because it is a modal over the whole screen (no opening motion on native, as every overlay: `overlayAnimation`), a second picker can never be open at the same time.
 */
export function PickerSheet({ title, onCancel, onDone, testID, footer, children }: PropsWithChildren<{ readonly title: string; readonly onCancel: () => void; readonly onDone: () => void; readonly testID?: string | undefined; readonly footer?: ReactNode }>) {
  const { palette, strings } = useTheme();
  useEffect(() => { Keyboard.dismiss(); }, []);
  const headerButton = (label: string, onPress: () => void, id: string | undefined, strong: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={id} hitSlop={4}
      style={{ minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center', paddingHorizontal: spacing[2] }}>
      <Text style={{ color: palette.primary, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontWeight: strong ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
  return (
    <NativeModal visible transparent animationType={overlayAnimation('slide')} onRequestClose={onCancel}>
      <ActionDockContext.Provider value={null}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable accessibilityLabel={strings.close} onPress={onCancel} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.scrim }} />
          <View accessibilityViewIsModal role="dialog" aria-label={title} testID={testID}
            style={{ backgroundColor: palette.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderColor: palette.border, paddingBottom: Platform.OS === 'ios' ? HOME_INDICATOR : spacing[4] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing[2], borderBottomWidth: 1, borderBottomColor: palette.border }}>
              {headerButton(strings.cancel, onCancel, testID ? `${testID}-cancel` : undefined, false)}
              <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: palette.text, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontWeight: '600', textAlign: 'center' }}>{title}</Text>
              {headerButton(strings.timeDone, onDone, testID ? `${testID}-done` : undefined, true)}
            </View>
            <View style={{ alignItems: 'center', paddingHorizontal: spacing[3], paddingTop: spacing[2] }}>{children}</View>
            {footer ? <View style={{ paddingHorizontal: spacing[4], paddingTop: spacing[2] }}>{footer}</View> : null}
          </View>
        </View>
      </ActionDockContext.Provider>
    </NativeModal>
  );
}

/** The field that opens a picker: its label, the value as people read it (or the placeholder) and a red edge when invalid. */
export function PickerTrigger({ label, shown, placeholder, invalid, disabled, onPress, testID, accessibilityHint, glyph }: { readonly label: string; readonly shown: string; readonly placeholder: string; readonly invalid: boolean; readonly disabled: boolean; readonly onPress: () => void; readonly testID?: string | undefined; readonly accessibilityHint?: string | undefined; readonly glyph: ReactNode }) {
  const { palette, styles } = useTheme();
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}: ${shown || placeholder}`} accessibilityHint={accessibilityHint} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
        style={{ minHeight: FIELD_HEIGHT, justifyContent: 'center', paddingHorizontal: spacing[3], borderRadius: radius.button, borderWidth: 1, borderColor: invalid ? palette.danger : palette.fieldBorder, backgroundColor: palette.surface, opacity: disabled ? 0.6 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, color: shown ? palette.text : palette.textMuted, fontFamily: fonts.sans, fontSize: typography.fontSize.base, fontVariant: ['tabular-nums'] }}>{shown || placeholder}</Text>
          {glyph}
        </View>
      </Pressable>
    </>
  );
}
