import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { cleanup(); vi.resetModules(); vi.doUnmock('react-native'); });

const cities = ['La Paz', 'El Alto', 'Santa Cruz', 'Cochabamba', 'Sucre', 'Oruro', 'Potosí', 'Tarija', 'Trinidad', 'Cobija'].map((name) => ({ value: name, label: name }));

/** Renders the picker as an iPhone would (`Platform.OS === 'ios'`) and records the props the Modal receives. */
async function load(extra: { disabled?: boolean; bottomInset?: number } = {}) {
  vi.resetModules();
  const rn = await import('react-native');
  const modalProps: Array<Record<string, unknown>> = [];
  vi.doMock('react-native', () => ({
    ...rn,
    Platform: { ...rn.Platform, OS: 'ios', select: (spec: Record<string, unknown>) => spec.ios ?? spec.default },
    Modal: (props: Record<string, unknown> & { visible?: boolean; children?: unknown }) => { modalProps.push(props); return props.visible ? props.children : null; }
  }));
  const { SearchableSelect } = await import('./searchable-select');
  const { UiProvider } = await import('./theme');
  const { SafeAreaInsetsContext } = await import('react-native-safe-area-context');
  function Harness() {
    const [value, setValue] = useState('La Paz');
    const select = <UiProvider><SearchableSelect label="Ciudad" options={cities} value={value} onChange={setValue} testID="city" disabled={extra.disabled ?? false} /></UiProvider>;
    return extra.bottomInset === undefined ? select : <SafeAreaInsetsContext.Provider value={{ top: 47, bottom: extra.bottomInset, left: 0, right: 0 }}>{select}</SafeAreaInsetsContext.Provider>;
  }
  render(<Harness />);
  return modalProps;
}

describe('SearchableSelect on iOS', () => {
  it('opens its sheet with no opacity animation (a fade left it blank on the iPhone)', async () => {
    const modalProps = await load();
    fireEvent.click(screen.getByRole('combobox'));
    expect(modalProps.at(-1)?.visible).toBe(true);
    expect(modalProps.every((props) => props.animationType === 'none')).toBe(true);
    expect(screen.getAllByRole('radio')).toHaveLength(10);
  });

  it('marks the tapped city, closes the sheet and shows it on the trigger', async () => {
    const modalProps = await load();
    fireEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('radio', { name: 'La Paz' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Sucre' }));
    expect(modalProps.at(-1)?.visible).toBe(false);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByRole('combobox').getAttribute('aria-label')).toBe('Ciudad: Sucre');
    fireEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('radio', { name: 'Sucre' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'La Paz' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getAllByText('✓')).toHaveLength(1);
  });

  it('draws a short text and the option mark on the button, while the accessible name keeps the full label', async () => {
    vi.resetModules();
    const { SearchableSelect } = await import('./searchable-select');
    const { UiProvider } = await import('./theme');
    const countries = cities.map((city, index) => ({ value: city.value, label: `${city.label} (+${index + 1})`, leading: '🏳', keywords: `code${index + 1}` }));
    render(<UiProvider><SearchableSelect label="Código de país" options={countries} value="Sucre" onChange={() => undefined} testID="country" triggerText={(option) => option.label.replace(/^.* /, '')} /></UiProvider>);
    const trigger = screen.getByRole('combobox');
    expect(trigger.getAttribute('aria-label')).toBe('Código de país: Sucre (+5)');
    expect(trigger.textContent).toContain('🏳  (+5)');
    expect(trigger.textContent).not.toContain('Sucre');
    fireEvent.click(trigger);
    fireEvent.change(screen.getByTestId('country-search'), { target: { value: 'code3' } });
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual(['Santa Cruz (+3)']);
  });

  it('keeps the last option above the home indicator: the sheet ends past the device safe area (V37)', async () => {
    await load({ bottomInset: 34 });
    fireEvent.click(screen.getByRole('combobox'));
    const panel = screen.getByTestId('city-panel');
    // 34 px of home indicator + 8 px of air: more than the old fixed 24 px that left Zimbabue on the indicator.
    expect(getComputedStyle(panel).paddingBottom).toBe('42px');
  });

  it('keeps the old margin on a phone without a home indicator or outside a SafeAreaProvider', async () => {
    await load();
    fireEvent.click(screen.getByRole('combobox'));
    expect(getComputedStyle(screen.getByTestId('city-panel')).paddingBottom).toBe('24px');
  });

  it('cannot be opened while disabled, so the value cannot change while the form is being sent', async () => {
    const modalProps = await load({ disabled: true });
    const trigger = screen.getByRole('combobox');
    expect(trigger.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(trigger);
    expect(modalProps.every((props) => props.visible !== true)).toBe(true);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(trigger.getAttribute('aria-label')).toBe('Ciudad: La Paz');
  });
});
