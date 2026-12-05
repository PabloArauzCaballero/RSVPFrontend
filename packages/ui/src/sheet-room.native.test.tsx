import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { cleanup(); vi.resetModules(); vi.doUnmock('react-native'); });

/**
 * V37 · the bottom sheets of `FilterSelect` (up to 8 options) and `OverflowMenu` («⋯») on an iPhone: capped at 80 % of the window with the
 * options scrolling inside, and the last one above the home indicator. Before, the sheet grew with its options (it ran off the top with large
 * text or many rows) and ended 24 px above the bottom edge, on top of the indicator.
 */
async function load(options: { bottomInset?: number; height?: number } = {}) {
  vi.resetModules();
  const rn = await import('react-native');
  vi.doMock('react-native', () => ({
    ...rn,
    Platform: { ...rn.Platform, OS: 'ios', select: (spec: Record<string, unknown>) => spec.ios ?? spec.default },
    Modal: (props: { visible?: boolean; children?: unknown }) => (props.visible ? props.children : null),
    useWindowDimensions: () => ({ width: 375, height: options.height ?? 667, scale: 2, fontScale: 1 })
  }));
  const { FilterSelect } = await import('./filter-select');
  const { OverflowMenu } = await import('./overflow-menu');
  const { UiProvider } = await import('./theme');
  const { SafeAreaInsetsContext } = await import('react-native-safe-area-context');
  const groups = ['Familia', 'Amigos', 'Trabajo', 'Colegio', 'Vecinos'].map((label) => ({ value: label, label }));
  function Harness() {
    const [value, setValue] = useState('Familia');
    const tree = (
      <UiProvider>
        <FilterSelect label="Grupo" options={groups} value={value} onChange={setValue} testID="group" />
        <OverflowMenu testID="more" items={['Duplicar', 'Archivar', 'Eliminar'].map((label) => ({ key: label, label, onPress: () => undefined }))} />
      </UiProvider>
    );
    return options.bottomInset === undefined ? tree : <SafeAreaInsetsContext.Provider value={{ top: 47, bottom: options.bottomInset, left: 0, right: 0 }}>{tree}</SafeAreaInsetsContext.Provider>;
  }
  render(<Harness />);
}

describe('bottom sheets on iOS (V37)', () => {
  it('FilterSelect: the options scroll inside a sheet capped at 80 % of the window, and the last one clears the home indicator', async () => {
    await load({ bottomInset: 34, height: 667 });
    fireEvent.click(screen.getByRole('combobox'));
    const sheet = screen.getByTestId('group-sheet');
    expect(getComputedStyle(sheet).maxHeight).toBe('534px');
    expect(getComputedStyle(sheet).paddingBottom).toBe('42px');
    // The radios live in the scrolling list, not in a plain view that grows with them.
    const list = screen.getByRole('radiogroup', { name: 'Grupo' });
    expect(getComputedStyle(list).overflowY).toBe('auto');
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    fireEvent.click(screen.getByRole('radio', { name: 'Vecinos' }));
    expect(screen.queryByTestId('group-sheet')).toBeNull();
    expect(screen.getByRole('combobox').getAttribute('aria-label')).toBe('Grupo: Vecinos');
  });

  it('OverflowMenu: the same cap, scroll and safe area', async () => {
    await load({ bottomInset: 34, height: 844 });
    fireEvent.click(screen.getByRole('button', { name: /más|more/i }));
    const sheet = screen.getByTestId('more-sheet');
    expect(getComputedStyle(sheet).maxHeight).toBe('675px');
    expect(getComputedStyle(sheet).paddingBottom).toBe('42px');
    expect(getComputedStyle(screen.getByRole('menu')).overflowY).toBe('auto');
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
  });

  it('keeps the old 24 px margin without a home indicator, and at least 240 px of sheet on a phone on its side', async () => {
    await load({ height: 280 });
    fireEvent.click(screen.getByRole('combobox'));
    const sheet = screen.getByTestId('group-sheet');
    expect(getComputedStyle(sheet).paddingBottom).toBe('24px');
    expect(getComputedStyle(sheet).maxHeight).toBe('240px');
  });

  it('a tap on the sheet outside an option does not close it (it used to reach the scrim)', async () => {
    await load();
    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(screen.getByTestId('group-sheet'));
    expect(screen.getByTestId('group-sheet')).toBeTruthy();
  });
});
