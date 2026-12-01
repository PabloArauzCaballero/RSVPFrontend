import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Keyboard } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiProvider } from './theme';
import { stringsFor } from './strings';
import { TimeField } from './time-field.native';

// The platform clock is replaced by a stub that "selects" 07:05 (a local-time Date, as the real module returns).
vi.mock('@react-native-community/datetimepicker', () => ({
  default: ({ value, mode, display, locale, onChange }: { value: Date; mode: string; display: string; locale: string; onChange: (event: { type: string }, date?: Date) => void }) => (
    <button data-mode={mode} data-display={display} data-locale={locale} data-current={`${value.getHours()}:${value.getMinutes()}`} onClick={() => onChange({ type: 'set' }, new Date(2026, 11, 24, 7, 5))}>stub-clock</button>
  )
}));

// Tests run with react-native-web (Platform.OS "web"): every platform but Android takes the iOS path, the bottom sheet.
describe('E6 · native TimePicker: the iOS wheels in a bottom sheet with «Listo», the HH:MM contract kept', () => {
  it('reads the time as people say it in es-BO («19:30»), opens the wheels at that time and only saves on «Listo»', () => {
    const onChange = vi.fn();
    render(<TimeField label="Hora" value="19:30" onChange={onChange} state="default" testID="t" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hora: 19:30' }));
    const clock = screen.getByText('stub-clock');
    expect(clock.getAttribute('data-mode')).toBe('time');
    expect(clock.getAttribute('data-display')).toBe('spinner');
    expect(clock.getAttribute('data-locale')).toBe('es-BO');
    expect(clock.getAttribute('data-current')).toBe('19:30');
    expect(screen.getByRole('dialog', { name: 'Hora' })).toBeTruthy();
    fireEvent.click(clock);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('t-sheet-done'));
    expect(onChange).toHaveBeenCalledWith('07:05');
    expect(screen.queryByText('stub-clock')).toBeNull();
  });
  it('«Cancelar» closes the sheet without changing the value', () => {
    const onChange = vi.fn();
    render(<TimeField label="Hora" value="19:30" onChange={onChange} state="default" testID="t" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hora: 19:30' }));
    fireEvent.click(screen.getByText('stub-clock'));
    fireEvent.click(screen.getByTestId('t-sheet-cancel'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('opening the clock hides the keyboard', () => {
    const dismiss = vi.spyOn(Keyboard, 'dismiss');
    render(<TimeField label="Hora" state="default" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hora: Elegir hora' }));
    expect(dismiss).toHaveBeenCalled();
  });
  it('without a value it invites to choose and starts the wheels at 19:00; «Listo» saves what is shown', () => {
    const onChange = vi.fn();
    render(<TimeField label="Hora" state="default" onChange={onChange} testID="t" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hora: Elegir hora' }));
    expect(screen.getByText('stub-clock').getAttribute('data-current')).toBe('19:0');
    fireEvent.click(screen.getByTestId('t-sheet-done'));
    expect(onChange).toHaveBeenCalledWith('19:00');
  });
  it('en-US reads «7:30 PM» and an optional time can be cleared', () => {
    const onChange = vi.fn();
    render(<UiProvider strings={stringsFor('en-US')}><TimeField label="Time" value="19:30" onChange={onChange} state="default" testID="t" /></UiProvider>);
    fireEvent.click(screen.getByRole('button', { name: /^Time: 7:30\sPM$/ }));
    fireEvent.click(screen.getByTestId('t-clear'));
    expect(onChange).toHaveBeenCalledWith('');
  });
  it('disabled state does not open the clock', () => {
    render(<TimeField label="Hora" state="disabled" />);
    fireEvent.click(screen.getByRole('button', { name: /Hora/ }));
    expect(screen.queryByText('stub-clock')).toBeNull();
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
