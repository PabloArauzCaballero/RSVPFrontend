import type { PropsWithChildren } from 'react';
import { useContext, useState } from 'react';
import { ActivityIndicator, Modal as NativeModal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { avatars, chips, radius, spacing, typography } from '@rsvp/design-tokens';
import { fonts } from './fonts';
import { useTheme } from './theme';
import { ButtonAlignContext, pressVisual } from './press-visual';
import { ActionDockContext } from './action-dock-shared';
import { Enter } from './enter';
import { NavIcon } from './nav-icon';
import { useReducedMotion, MOTION } from './motion';

export { UiProvider, useTheme, useColors, useTones, useThemedStyles, tracking, depth, type ColorScheme, type Palette, type Tones } from './theme';
import { DateField, type DateFieldProps } from './date-field';
import { TimeField } from './time-field';
export { Logo, type LogoProps, type LogoTone } from './logo';
export { CheckMark, type CheckMarkProps } from './scheme-check';
export { NoticeMark, type NoticeMarkProps, type NoticeMarkTone } from './notice-mark';
export { NavIcon, type NavIconProps } from './nav-icon';
export { Illustration, type IllustrationProps } from './illustration';
export { ArtScope, useArtClaimed } from './art-scope';
export { SCREEN_ART_SIZE, ScreenArt, type ScreenArtProps } from './screen-art';
export { ILLUSTRATION_GROUPS, ILLUSTRATION_NAMES, ILLUSTRATION_PASTEL, type IllustrationName, type IllustrationTone } from './illustrations';
export * from './identity';
export { fonts } from './fonts';
export { EmptyState, PageIntro, SuccessNote, Celebrate, type EmptyStateProps } from './personality';
export { StickyActions, type StickyActionsProps } from './sticky-actions';
export { ActionDock } from './action-dock';
export { OverflowMenu, type OverflowMenuItem, type OverflowMenuProps } from './overflow-menu';
export { FilterSelect, FILTER_SELECT_THRESHOLD, type FilterOption, type FilterSelectProps, type SearchableSelectProps } from './filter-select';
export { SearchableSelect } from './searchable-select';
export { sheetMaxHeight, useSheetBottom, type SheetBottomOptions } from './sheet-room';
export { ButtonAlignContext, pressVisual } from './press-visual';
export { StatefulPressable, type PressStyle, type StatefulPressableProps } from './stateful-pressable';
export { useReducedMotion, MOTION } from './motion';
export * from './motion-kit';
export { defaultStrings, stringsFor, type UiStrings } from './strings';
export { formatClock, formatDay, formatWallClock } from './date-format';

export type State = 'default' | 'loading' | 'error' | 'empty' | 'disabled';
export const componentStates: State[] = ['default', 'loading', 'error', 'empty', 'disabled'];
const unavailable = (state: State) => state === 'disabled' || state === 'loading';

export function StateHint({ state, error }: { state?: State; error?: string }) {
  const { palette, styles, strings } = useTheme();
  if (state === 'loading') return <ActivityIndicator accessibilityLabel={strings.loading} color={palette.primary} />;
  if (state === 'empty') return <Text accessibilityRole="text" style={styles.body}>{strings.empty}</Text>;
  if (state === 'error' || error) return <Text accessibilityRole="alert" style={styles.help}>{error ?? strings.genericError}</Text>;
  return null;
}

export function Surface({ title, description }: { title: string; description: string }) {
  const { styles } = useTheme();
  return <View style={styles.page}><Text accessibilityRole="header" style={styles.title}>{title}</Text><Text style={styles.body}>{description}</Text></View>;
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/** House rule: a button is always icon + text. When the caller names no icon, the variant brings a neutral one. */
const VARIANT_ICON: Record<ButtonVariant, string> = { primary: 'check', secondary: 'arrow', ghost: 'arrow', danger: 'trash' };

const WIDE_BUTTONS = 640;

/** Under a mouse a button rises a hair: a soft shadow in light, a slightly brighter face in dark. Touch never hovers, so nothing moves on a phone. */
const hoverLift = (variant: ButtonVariant, scheme: 'light' | 'dark'): ViewStyle => (
  scheme === 'dark'
    ? ({ opacity: variant === 'primary' ? 0.92 : 1, boxShadow: variant === 'primary' ? '0 6px 20px -8px rgb(255 255 255 / 0.25)' : 'inset 0 0 0 1px rgb(255 255 255 / 0.14)' } as unknown as ViewStyle)
    : ({ boxShadow: '0 8px 20px -10px rgb(11 11 12 / 0.45)' } as unknown as ViewStyle)
);

/** Full width on a phone (a thumb target), content width from 640 px up, unless `block`. */
/** A long label breaks into two lines before it leaves the screen (200 % of zoom, a large system font). */
const SHRINKABLE = { maxWidth: '100%' } as const;
const SHRINKABLE_LABEL = { flexShrink: 1 } as const;

export function Button({ children, onPress, variant = 'primary', state = 'default', accessibilityLabel, testID, block = false, icon, buttonRef }: PropsWithChildren<{ /** The pressable itself, for a screen that has to put the focus back on it. */ buttonRef?: React.Ref<View> | undefined; icon?: string; onPress?: () => void; variant?: ButtonVariant; state?: State; accessibilityLabel?: string; testID?: string; block?: boolean }>) {
  const { palette, styles, strings, scheme } = useTheme();
  const { width } = useWindowDimensions();
  const align = useContext(ButtonAlignContext);
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const disabled = unavailable(state);
  const variantStyle = variant === 'secondary' ? styles.buttonSecondary : variant === 'ghost' ? styles.buttonGhost : variant === 'danger' ? styles.buttonDanger : undefined;
  const textStyle = variant === 'secondary' ? styles.buttonTextSecondary : variant === 'ghost' ? styles.buttonTextGhost : variant === 'danger' ? styles.buttonTextDanger : undefined;
  const iconColor = variant === 'primary' ? palette.onPrimary : variant === 'danger' ? palette.danger : palette.text;
  const spinner = variant === 'primary' ? palette.onPrimary : variant === 'danger' ? palette.danger : palette.text;
  const place = width >= WIDE_BUTTONS && !block ? { alignSelf: align === 'center' ? 'center' : 'flex-start' } as const : undefined;
  return (
    <Pressable
      ref={buttonRef}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (typeof children === 'string' ? children : strings.action)}
      accessibilityState={{ disabled, busy: state === 'loading' }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={testID}
      style={[SHRINKABLE, place]}
    >
      <View style={[styles.button, variantStyle, disabled && styles.buttonDisabled, pressVisual(pressed && !disabled, reduced), hovered && !pressed && !disabled && !reduced && variant !== 'ghost' ? hoverLift(variant, scheme) : null]}>
        {state === 'loading' ? <ActivityIndicator color={spinner} accessibilityLabel={strings.loading} /> : <><NavIcon name={icon ?? VARIANT_ICON[variant]} size={18} color={iconColor} /><Text style={[SHRINKABLE_LABEL, styles.buttonText, textStyle]}>{children}</Text></>}
      </View>
    </Pressable>
  );
}

export function Input({ label, error, state = 'default', style, trailing, inputRef, ...props }: { label: string; error?: string; state?: State; trailing?: React.ReactNode; inputRef?: React.Ref<TextInput> | undefined } & React.ComponentProps<typeof TextInput>) {
  const { palette, styles } = useTheme();
  const disabled = unavailable(state);
  const invalid = state === 'error' || Boolean(error);
  const control = <TextInput ref={inputRef} accessibilityLabel={label} accessibilityState={{ disabled }} aria-invalid={invalid || undefined} editable={!disabled} placeholderTextColor={palette.textMuted} style={[styles.input, invalid && styles.inputError, trailing ? { flex: 1, minWidth: 0 } : null, style]} {...props} />;
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      {state === 'empty' ? <StateHint state={state} /> : trailing ? (
        <View style={{ flexDirection: 'row', gap: spacing[2], alignItems: 'center' }}>
          {control}<View>{trailing}</View>
        </View>
      ) : control}
      <StateHint state={state === 'empty' ? undefined : state} error={error} />
    </View>
  );
}

export function Select({ label, options, value, onChange, state = 'default', error }: { label: string; options: { label: string; value: string }[]; value?: string; onChange?: (value: string) => void; state?: State; error?: string }) {
  const { palette, styles } = useTheme();
  const disabled = unavailable(state);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      {state === 'empty' ? <StateHint state={state} /> : (
        <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.picker}>
          {options.map((option) => (
            <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} aria-checked={value === option.value} accessibilityState={{ checked: value === option.value, disabled }} disabled={disabled} onPress={() => onChange?.(option.value)} style={[styles.option, value === option.value && styles.optionSelected]}>
              <Text style={[styles.body, value === option.value && { color: palette.text, fontWeight: '600' }]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <StateHint state={state === 'empty' ? undefined : state} error={error} />
    </View>
  );
}

export function Checkbox({ label, value, onChange, state = 'default', error }: { label: string; value: boolean; onChange?: (value: boolean) => void; state?: State; error?: string }) {
  const { palette, styles } = useTheme();
  const disabled = unavailable(state);
  return (
    <View>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={label} aria-checked={value} accessibilityState={{ checked: value, disabled }} disabled={disabled} style={[styles.checkboxRow, disabled && styles.buttonDisabled]} onPress={() => onChange?.(!value)}>
        <View style={[styles.checkbox, value && styles.selected]}>{value && <View style={{ width: 6, height: 11, marginTop: -2, borderRightWidth: 2, borderBottomWidth: 2, borderColor: palette.onPrimary, transform: [{ rotate: '45deg' }] }} />}</View>
        <Text style={styles.body}>{label}</Text>
      </Pressable>
      <StateHint state={state === 'empty' ? undefined : state} error={error} />
    </View>
  );
}

const SWITCH_ROW_MIN_HEIGHT = 56;
const TRACK = { width: 42, height: 24, radius: 12, knob: 16 };
/** react-native-web understands outline styles that the native types do not declare. */
const focusRing = (color: string): object => (Platform.select({ web: { outlineColor: color, outlineWidth: 2, outlineOffset: 2 }, default: {} }) as object);

/**
 * On/off setting as a whole row (WAI-ARIA switch): the row is the touch target (56 px high, never the 20 px native Switch),
 * the track is only the picture of the state. Space and Enter toggle on the web, as does a tap; disabled rows ignore all three.
 */
export function SwitchRow({ label, hint, value, onChange, disabled = false, testID }: { label: string; hint?: string; value: boolean; onChange?: (value: boolean) => void; disabled?: boolean; testID?: string }) {
  const { palette, styles } = useTheme();
  const toggle = () => { if (!disabled) onChange?.(!value); };
  // rn-web's Pressable answers Enter and touch but not the space bar; a switch must answer it too.
  const keyboard = { onKeyDown: (event: { key: string; preventDefault: () => void }) => { if (event.key === ' ' || event.key === 'Spacebar') { event.preventDefault(); toggle(); } } };
  return (
    <Pressable
      accessibilityRole="switch" role="switch" aria-checked={value} aria-disabled={disabled} accessibilityLabel={label} accessibilityState={{ checked: value, disabled }}
      disabled={disabled} focusable={!disabled} tabIndex={disabled ? -1 : 0} onPress={toggle} {...(testID ? { testID } : {})} {...(keyboard as object)}
      style={[{ minHeight: SWITCH_ROW_MIN_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[4] }, disabled && styles.buttonDisabled, focusRing(palette.primary)]}
    >
      <View style={{ flexShrink: 1 }}>
        <Text style={[styles.body, { color: palette.text }]}>{label}</Text>
        {hint ? <Text style={[styles.body, { fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm }]}>{hint}</Text> : null}
      </View>
      <View style={{ width: TRACK.width, height: TRACK.height, borderRadius: TRACK.radius, borderWidth: 1, borderColor: value ? palette.primary : palette.fieldBorder, padding: 2, justifyContent: 'center', backgroundColor: value ? palette.primary : palette.surfaceMuted }}>
        <View style={{ width: TRACK.knob, height: TRACK.knob, borderRadius: TRACK.knob / 2, backgroundColor: value ? palette.onPrimary : palette.textMuted, alignSelf: value ? 'flex-end' : 'flex-start' }} />
      </View>
    </Pressable>
  );
}

export function Card({ children, state = 'default', style }: PropsWithChildren<{ state?: State; style?: ViewStyle }>) {
  const { styles } = useTheme();
  return <View accessibilityRole="summary" style={[styles.card, style]}><StateHint state={state} />{state === 'default' || state === 'disabled' ? children : null}</View>;
}

/**
 * Web draws the opening with `Enter` (opacity + a short rise, reduced-motion aware) and turns the platform animation off;
 * native has NO opening motion either (user decision after BUG-18): the sheet or dialog appears at once. The argument is kept
 * so call sites still say what the overlay is.
 */
export const overlayAnimation = (_native: 'slide' | 'fade'): 'none' => 'none';

/** Opening motion of a sheet or dialog on web; a plain wrapper on native. Keeps the width of a sheet (full) and of a dialog (centred). */
export function OverlayEnter({ from, children }: PropsWithChildren<{ from: 'down' | 'none' }>) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return <Enter from={from} distance={from === 'down' ? 16 : 8} durationMs={MOTION.overlayMs} grow={from === 'none'}>{children}</Enter>;
}

type OverlayProps = PropsWithChildren<{ visible: boolean; onClose: () => void; title: string; state?: State }>;

export function Sheet({ visible, onClose, title, children, state = 'default' }: OverlayProps) {
  const { styles, strings } = useTheme();
  return (
    <NativeModal visible={visible} transparent animationType={overlayAnimation('slide')} onRequestClose={onClose}>
      <ActionDockContext.Provider value={null}><Pressable accessibilityLabel={strings.close} style={styles.overlay} onPress={onClose}>
        <OverlayEnter from="down">
          <Pressable accessibilityViewIsModal style={styles.sheet} onPress={(event) => event.stopPropagation()}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text><StateHint state={state} />{state === 'default' && children}
            <Button variant="secondary" onPress={onClose}>{strings.close}</Button>
          </Pressable>
        </OverlayEnter>
      </Pressable></ActionDockContext.Provider>
    </NativeModal>
  );
}

export function Modal({ visible, onClose, title, children, state = 'default' }: OverlayProps) {
  const { styles, strings } = useTheme();
  return (
    <NativeModal visible={visible} transparent animationType={overlayAnimation('fade')} onRequestClose={onClose}>
      <ActionDockContext.Provider value={null}><View style={styles.overlay}><OverlayEnter from="none"><View accessibilityViewIsModal style={styles.modal}>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text><StateHint state={state} />{state === 'default' && children}
        <Button variant="secondary" onPress={onClose}>{strings.close}</Button>
      </View></OverlayEnter></View></ActionDockContext.Provider>
    </NativeModal>
  );
}

export type ToastTone = 'neutral' | 'success' | 'error';

export function Toast({ message, visible, onDismiss, state = 'default', tone }: { message: string; visible: boolean; onDismiss?: () => void; state?: State; tone?: ToastTone }) {
  const { styles, strings } = useTheme();
  if (!visible) return null;
  const resolved: ToastTone = tone ?? (state === 'error' ? 'error' : 'neutral');
  const text = state === 'error' && !tone ? strings.genericError : message;
  return (
    <Pressable accessibilityRole="alert" accessibilityLabel={text} accessibilityHint={onDismiss ? strings.dismiss : undefined} onPress={onDismiss} style={[styles.toast, resolved === 'success' && styles.toastSuccess, resolved === 'error' && styles.toastError]}>
      <Text style={resolved === 'success' ? styles.toastTextSuccess : resolved === 'error' ? styles.toastTextError : styles.toastText}>{text}</Text>
    </Pressable>
  );
}

export function Table({ columns, rows, state = 'default', emptyMessage }: { columns: string[]; rows: string[][]; state?: State; emptyMessage?: string }) {
  const { styles, strings } = useTheme();
  return (
    <View accessibilityRole="summary" accessibilityLabel={`${columns.join(', ')}: ${rows.length}`} style={styles.card}>
      <View style={styles.tableHead}>{columns.map((column) => <Text key={column} style={styles.cell}>{column}</Text>)}</View>
      {state === 'loading' || state === 'error' ? <StateHint state={state} />
        : rows.length === 0 || state === 'empty' ? <Text style={styles.body}>{emptyMessage ?? strings.emptyTable}</Text>
        : rows.map((row, index) => <View key={index} style={styles.tableRow}>{row.map((cell, cellIndex) => <Text key={cellIndex} style={styles.cell}>{cell}</Text>)}</View>)}
    </View>
  );
}

/** Calendar input with an ISO `YYYY-MM-DD` value on each platform. */
export function DatePicker({ state = 'default', ...props }: Omit<DateFieldProps, 'state'> & { state?: State }) {
  return <DateField {...props} state={state} />;
}

/** 24-hour `HH:MM` value behind the device's clock: the system picker on iOS/Android (`time-field.native.tsx`), the browser's on web. */
export function TimePicker({ label, value, onChange, state = 'default', error, testID }: { label: string; value?: string; onChange?: (value: string) => void; state?: State; error?: string; testID?: string }) {
  return <TimeField label={label} value={value} onChange={onChange} state={state} error={error} testID={testID} />;
}

export function FileUpload({ label, fileName, onSelect, state = 'default', error }: { label: string; fileName?: string; onSelect?: () => void; state?: State; error?: string }) {
  const { styles, strings } = useTheme();
  const disabled = unavailable(state);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      {state === 'empty' ? <StateHint state={state} /> : <Button accessibilityLabel={label} variant="secondary" state={disabled ? 'disabled' : 'default'} onPress={onSelect}>{fileName ?? strings.chooseFile}</Button>}
      <StateHint state={state === 'empty' ? undefined : state === 'disabled' ? undefined : state} error={error} />
    </View>
  );
}

export function SwitchWithConsequence({ label, value, consequence, pendingCount = 0, onChange }: { label: string; value: boolean; consequence: string; pendingCount?: number; onChange: (value: boolean) => void }) {
  const { palette, styles, strings } = useTheme();
  const [confirmation, setConfirmation] = useState<boolean | null>(null);
  const requestedValue = confirmation ?? value;
  return <Card><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[3] }}><View style={{ flex: 1 }}><Text style={styles.label}>{label}</Text><Text style={styles.body}>{consequence}</Text></View><Switch accessibilityLabel={label} trackColor={{ false: palette.fieldBorder, true: palette.primary }} thumbColor={palette.surface} value={requestedValue} onValueChange={setConfirmation} /></View>{confirmation !== null && confirmation !== value ? <View style={{ gap: spacing[2] }}><Text accessibilityRole="alert" style={styles.body}>{pendingCount > 0 ? `Hay ${pendingCount} solicitudes pendientes; este cambio no las modifica.` : 'El cambio solo afectará las solicitudes futuras.'}</Text><Button onPress={() => { onChange(confirmation); setConfirmation(null); }}>{strings.confirmChange}</Button><Button variant="secondary" onPress={() => setConfirmation(null)}>{strings.cancel}</Button></View> : null}</Card>;
}

export type ChipTone = 'yes' | 'maybe' | 'wait' | 'no';
/** RSVP status pill from the kit: a dot and a word, never colour alone. */
export function Chip({ tone, children }: PropsWithChildren<{ tone: ChipTone }>) {
  const { scheme } = useTheme();
  const c: { bg: string; fg: string; dot: string; border?: string } = chips[scheme][tone];
  return (
    <View accessibilityRole="text" style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, height: 24, paddingHorizontal: 10, borderRadius: radius.full, backgroundColor: c.bg, borderWidth: c.border ? 1 : 0, borderColor: c.border }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.dot }} />
      <Text style={{ color: c.fg, fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' }}>{children}</Text>
    </View>
  );
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');

/** Initials in ink on one of four pastel grounds, picked from the name so the same person keeps the same colour. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const { scheme } = useTheme();
  const grounds = avatars[scheme];
  const c = grounds[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % grounds.length]!;
  return (
    // Decorative: the name is always written next to it. `aria-hidden` is the web's switch (react-native-web ignores the other two), so the
    // initials never lead a row's accessible name («AP Ana Pérez», W6-10).
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.fg, fontFamily: fonts.sans, fontSize: Math.round(size * 0.36), fontWeight: '600' }}>{initials(name)}</Text>
    </View>
  );
}

const catalogRow: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] };

export function ComponentCatalog() {
  const { styles, palette, strings: t } = useTheme();
  const demoRows = [[t.catalogRowName, t.catalogRowStatus]];
  const [checked, setChecked] = useState(false); const [selected, setSelected] = useState('uno');
  const [modal, setModal] = useState(false); const [sheet, setSheet] = useState(false); const [toast, setToast] = useState(false);
  const options = [{ label: t.catalogOptionOne, value: 'uno' }, { label: t.catalogOptionTwo, value: 'dos' }];
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>{t.catalogTitle}</Text>
      {/* The colours come from the active theme so text and surface always flip together (light, dark). */}
      <View testID="intro-panel" style={{ borderRadius: radius.lg, borderWidth: 1, padding: spacing[4], backgroundColor: palette.surfaceMuted, borderColor: palette.border }}><Text style={styles.body}>{t.catalogIntro}</Text></View>
      <View style={catalogRow}>
        {(['primary', 'secondary', 'ghost', 'danger'] as const).map((variant) => <Button key={variant} variant={variant} onPress={() => setToast(true)}>{variant}</Button>)}
      </View>
      <View style={catalogRow}><Button variant="secondary" onPress={() => setModal(true)}>{t.catalogOpenDialog}</Button><Button variant="secondary" onPress={() => setSheet(true)}>{t.catalogOpenPanel}</Button></View>
      {componentStates.map((state) => (
        <View key={state} style={{ gap: spacing[3] }} accessibilityLabel={`${t.catalogState} ${state}`}>
          <Text accessibilityRole="header" style={styles.title}>{t.catalogState} {state}</Text>
          <Button state={state}>{t.action}</Button>
          <Input label={t.catalogName} placeholder={t.catalogNamePlaceholder} state={state} error={state === 'error' ? t.catalogNameError : undefined} />
          <Select label={t.catalogOption} value={selected} onChange={setSelected} options={options} state={state} error={state === 'error' ? t.catalogOptionError : undefined} />
          <Checkbox label={t.catalogTerms} value={checked} onChange={setChecked} state={state} error={state === 'error' ? t.catalogTermsError : undefined} />
          <DatePicker label={t.catalogDate} state={state} />
          <FileUpload label={t.catalogAttachment} state={state} />
          <Card state={state}><Text style={styles.body}>{t.catalogCard}</Text></Card>
          <Table columns={[t.catalogColName, t.catalogColStatus]} rows={demoRows} state={state} />
        </View>
      ))}
      <Sheet visible={sheet} onClose={() => setSheet(false)} title={t.catalogPanel}><Text style={styles.body}>{t.catalogPanelBody}</Text></Sheet>
      <Modal visible={modal} onClose={() => setModal(false)} title={t.catalogDialog}><Text style={styles.body}>{t.catalogDialogBody}</Text></Modal>
      <Toast visible={toast} tone="success" message={t.catalogDone} onDismiss={() => setToast(false)} />
    </ScrollView>
  );
}
