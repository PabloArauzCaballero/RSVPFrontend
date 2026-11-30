import { useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { radius } from '@rsvp/design-tokens';
import { Button, StateHint, type State } from './index';
import { formatClock } from './date-format';
import { PickerSheet, PickerTrigger } from './picker-sheet.native';
import { useTheme } from './theme';
import type { TimeFieldProps } from './time-field';

const pad = (n: number): string => String(n).padStart(2, '0');
const toTime = (date: Date): string => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
/** Before anything is chosen the wheels start where most celebrations do: on the hour, in the evening. */
const DEFAULT_TIME = '19:00';
/** `HH:MM` to a local Date today at that time; the picker only reads its hour and minute. */
const fromTime = (time: string): Date => {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  const date = new Date();
  date.setHours(match ? Number(match[1]) : 19, match ? Number(match[2]) : 0, 0, 0);
  return date;
};
const unavailable = (state: State): boolean => state === 'disabled' || state === 'loading';

/**
 * iOS and Android: the system clock behind the same value contract (24-hour `HH:MM`). The field reads the time in the person's
 * language («19:30», «7:30 PM»). iOS opens the wheels in a bottom sheet with «Listo» (`PickerSheet`), alone and without the
 * keyboard; Android keeps its own dialog. The time is a wall-clock time of the celebration: it never moves with the phone's zone.
 */
export function TimeField({ label, value, onChange, state, error, testID }: TimeFieldProps) {
  const { strings, scheme, palette } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const locale = strings.formatLocale;
  const open = (): void => { Keyboard.dismiss(); setDraft(value || DEFAULT_TIME); };
  const close = (): void => setDraft(null);
  const done = (): void => { if (draft) onChange?.(draft); close(); };
  const pick = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') { close(); if (event.type === 'set' && date) onChange?.(toTime(date)); return; }
    if (date) setDraft(toTime(date));
  };
  const invalid = state === 'error' || Boolean(error);
  const ink = invalid ? palette.danger : palette.textMuted;
  // A small clock face drawn with a border and two hands: no icon font, same weight as the field's text.
  const glyph = (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 18, height: 18, borderRadius: radius.full, borderWidth: 1.5, borderColor: ink }}>
      <View style={{ position: 'absolute', left: 6.5, top: 2.5, width: 1.5, height: 5.5, backgroundColor: ink }} />
      <View style={{ position: 'absolute', left: 6.5, top: 6.5, width: 4.5, height: 1.5, backgroundColor: ink }} />
    </View>
  );
  const picker = draft !== null
    ? <DateTimePicker testID={testID ? `${testID}-picker` : undefined} value={fromTime(draft)} mode="time" is24Hour={!/^en\b/i.test(locale)} display={Platform.OS === 'android' ? 'default' : 'spinner'} locale={locale} themeVariant={scheme} textColor={palette.text} onChange={pick} />
    : null;
  return (
    <View>
      <PickerTrigger label={label} shown={formatClock(value, locale)} placeholder={strings.timePlaceholder} invalid={invalid} disabled={unavailable(state)} onPress={open} testID={testID} accessibilityHint={error} glyph={glyph} />
      {picker && Platform.OS === 'android' ? picker : null}
      {picker && Platform.OS !== 'android' ? (
        <PickerSheet title={label} onCancel={close} onDone={done} testID={testID ? `${testID}-sheet` : undefined}
          footer={value ? <Button variant="ghost" block onPress={() => { onChange?.(''); close(); }} testID={testID ? `${testID}-clear` : undefined}>{strings.timeClear}</Button> : null}>
          {picker}
        </PickerSheet>
      ) : null}
      <StateHint state={state === 'empty' || state === 'disabled' ? undefined : state} error={error} />
    </View>
  );
}
