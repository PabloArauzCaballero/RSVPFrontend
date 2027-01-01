import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Keyboard } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { DateField } from './date-field.native';
import { TimeField } from './time-field.native';

// The platform picker is replaced by a stub that "selects" 2026-12-24 (a local-time Date, as the real module returns).
vi.mock('@react-native-community/datetimepicker', () => ({
  default: ({ value, minimumDate, mode, display, locale, onChange }: { value: Date; minimumDate?: Date; mode: string; display: string; locale: string; onChange: (event: { type: string }, date?: Date) => void }) => (
    <button data-mode={mode} data-display={display} data-locale={locale} data-current={value.getDate()} data-min={minimumDate?.getDate()} onClick={() => onChange({ type: 'set' }, new Date(2026, 11, 24, 23, 30))}>{`stub-${mode}`}</button>
  )
}));

// Tests run with react-native-web (Platform.OS "web"): every platform but Android takes the iOS path, the bottom sheet.
describe('REQ-F03-01 · E6 · native DatePicker: the iOS calendar in a bottom sheet, the ISO contract kept', () => {
  it('reads «5 de enero de 2026», opens the calendar in a sheet and reports YYYY-MM-DD on «Listo» without a timezone shift', () => {
    const onChange = vi.fn();
    render(<DateField label="Fecha" value="2026-01-05" onChange={onChange} state="default" testID="d" />);
    fireEvent.click(screen.getByRole('button', { name: 'Fecha: 5 de enero de 2026' }));
    const picker = screen.getByText('stub-date');
    expect(picker.getAttribute('data-current')).toBe('5');
    expect(picker.getAttribute('data-display')).toBe('inline');
    expect(screen.getByRole('dialog', { name: 'Fecha' })).toBeTruthy();
    fireEvent.click(picker);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('d-sheet-done'));
    expect(onChange).toHaveBeenCalledWith('2026-12-24');
  });
  it('uses the celebration language for the field and the calendar', () => {
    render(<DateField label="Date" value="2026-12-18" calendar={{ locale: 'en-US', timeZone: 'America/La_Paz' }} state="default" />);
    fireEvent.click(screen.getByRole('button', { name: 'Date: December 18, 2026' }));
    expect(screen.getByText('stub-date').getAttribute('data-locale')).toBe('en-US');
  });
  it('opening the calendar hides the keyboard', () => {
    const dismiss = vi.spyOn(Keyboard, 'dismiss');
    render(<DateField label="Fecha" state="default" />);
    fireEvent.click(screen.getByRole('button', { name: 'Fecha: Elegir fecha' }));
    expect(dismiss).toHaveBeenCalled();
  });
  it('disabled state does not open the picker', () => {
    render(<DateField label="Fecha" state="disabled" />);
    fireEvent.click(screen.getByRole('button', { name: /Fecha/ }));
    expect(screen.queryByText('stub-date')).toBeNull();
  });
  it('opens on the first allowed day when the displayed date is earlier', () => {
    const onChange = vi.fn();
    render(<DateField label="Fecha" value="2026-12-05" minimumDate="2026-12-20" onChange={onChange} state="default" />);
    fireEvent.click(screen.getByRole('button', { name: 'Fecha: 5 de diciembre de 2026' }));
    const picker = screen.getByText('stub-date');
    expect(picker.getAttribute('data-current')).toBe('20');
    expect(picker.getAttribute('data-min')).toBe('20');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('the date and the time never open together: opening one cancels the other, even with the first still open', () => {
    const onDate = vi.fn();
    render(<><DateField label="Fecha" state="default" onChange={onDate} testID="d" /><TimeField label="Hora" state="default" testID="t" /></>);
    fireEvent.click(screen.getByTestId('d'));
    expect(screen.getByTestId('d-sheet')).toBeTruthy();
    expect(screen.queryByTestId('t-sheet')).toBeNull();
    // The date sheet is still open: the time field is opened anyway (no cancel first).
    fireEvent.click(screen.getByTestId('t'));
    expect(screen.getByTestId('t-sheet')).toBeTruthy();
    expect(screen.queryByTestId('d-sheet')).toBeNull();
    expect(screen.queryByText('stub-date')).toBeNull();
    expect(onDate).not.toHaveBeenCalled();
  });
  it('the sheet clears the home indicator with the device safe area, and keeps a plain margin without one', () => {
    const { unmount } = render(<SafeAreaInsetsContext.Provider value={{ top: 47, bottom: 34, left: 0, right: 0 }}><DateField label="Fecha" state="default" testID="d" /></SafeAreaInsetsContext.Provider>);
    fireEvent.click(screen.getByTestId('d'));
    expect(getComputedStyle(screen.getByTestId('d-sheet')).paddingBottom).toBe('34px');
    unmount();
    render(<DateField label="Fecha" state="default" testID="d" />);
    fireEvent.click(screen.getByTestId('d'));
    expect(getComputedStyle(screen.getByTestId('d-sheet')).paddingBottom).toBe('16px');
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
