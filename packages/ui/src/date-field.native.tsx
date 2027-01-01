import { useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Button, StateHint, type State } from './index';
import { formatDay, todayIn } from './date-format';
import { PickerSheet, PickerTrigger } from './picker-sheet.native';
import { useTheme } from './theme';
import type { DateFieldProps } from './date-field';

const pad = (n: number): string => String(n).padStart(2, '0');
const toIso = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
/** ISO date to a local Date at noon, so no timezone shifts the calendar day. */
const fromIso = (iso?: string): Date => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12) : new Date();
};
const unavailable = (state: State): boolean => state === 'disabled' || state === 'loading';

/**
 * iOS and Android: the system date picker behind the same value contract (ISO `YYYY-MM-DD`). The field reads the day as people say
 * it («18 de diciembre de 2026»). iOS opens the calendar in a bottom sheet with «Listo» (`PickerSheet`): never inline in the form,
 * never together with another picker and never with the keyboard up. Android keeps its own dialog. With `calendar`, «today» is the
 * celebration's day, not the phone's.
 */
export function DateField({ label, value, onChange, state, error, testID, minimumDate, calendar }: DateFieldProps) {
  const { strings, scheme, palette } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const locale = calendar?.locale ?? strings.formatLocale;
  const minDate = minimumDate ? fromIso(minimumDate) : undefined;
  const start = value || (minimumDate && minimumDate > todayIn(calendar?.timeZone) ? minimumDate : todayIn(calendar?.timeZone));
  const current = fromIso(draft ?? start);
  const pickerValue = minDate && current < minDate ? minDate : current;
  const open = (): void => { Keyboard.dismiss(); setDraft(toIso(pickerValue)); };
  const close = (): void => setDraft(null);
  const done = (): void => { if (draft) onChange?.(draft); close(); };
  const pick = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') { close(); if (event.type === 'set' && date) onChange?.(toIso(date)); return; }
    if (date) setDraft(toIso(date));
  };
  const invalid = state === 'error' || Boolean(error);
  const glyph = (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 16, height: 16, borderRadius: 3, borderWidth: 1.5, borderTopWidth: 4, borderColor: invalid ? palette.danger : palette.textMuted }} />
  );
  const picker = draft !== null
    ? <DateTimePicker testID={testID ? `${testID}-picker` : undefined} value={pickerValue} minimumDate={minDate} mode="date" display={Platform.OS === 'android' ? 'default' : 'inline'} locale={locale} themeVariant={scheme} onChange={pick} />
    : null;
  return (
    <View>
      <PickerTrigger label={label} shown={formatDay(value, locale)} placeholder={strings.datePlaceholder} invalid={invalid} disabled={unavailable(state)} onPress={open} testID={testID} accessibilityHint={error} glyph={glyph} />
      {picker && Platform.OS === 'android' ? picker : null}
      {picker && Platform.OS !== 'android' ? (
        <PickerSheet title={label} onCancel={close} onDone={done} testID={testID ? `${testID}-sheet` : undefined}
          footer={value ? <Button variant="ghost" block onPress={() => { onChange?.(''); close(); }} testID={testID ? `${testID}-clear` : undefined}>{strings.dateClear}</Button> : null}>
          {picker}
        </PickerSheet>
      ) : null}
      <StateHint state={state === 'empty' || state === 'disabled' ? undefined : state} error={error} />
    </View>
  );
}
