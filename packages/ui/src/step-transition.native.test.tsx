import { act, cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.restoreAllMocks(); cleanup(); vi.resetModules(); vi.doUnmock('react-native'); });

type Listener = (reduced: boolean) => void;

/**
 * Runs the NATIVE files (`step-transition.native`, `enter.native`, `motion.native`) on react-native-web. Vitest does not resolve
 * `.native`, so `./enter` and `./motion` are redirected to their native twins for this file only.
 * BUG-18: native has no motion at all, so there is no animation clock to wait for: content must be visible on the first frame.
 */
async function load(reduced: boolean) {
  vi.resetModules();
  const rn = await import('react-native');
  const announce = vi.fn();
  const listeners: Listener[] = [];
  vi.doMock('react-native', () => ({
    ...rn,
    AccessibilityInfo: { ...rn.AccessibilityInfo, isReduceMotionEnabled: () => Promise.resolve(reduced), addEventListener: (_: string, l: Listener) => { listeners.push(l); return { remove: () => undefined }; }, announceForAccessibility: announce, setAccessibilityFocus: vi.fn() }
  }));
  vi.doMock('./motion', () => import('./motion.native'));
  vi.doMock('./enter', () => import('./enter.native'));
  await import('./motion.native');
  await act(async () => { await Promise.resolve(); });
  const { StepTransition } = await import('./step-transition.native');
  const { Enter } = await import('./enter.native');
  return { StepTransition, Enter, announce, system: (value: boolean) => act(async () => { listeners.forEach((l) => l(value)); }) };
}

/** Every ancestor of the node, up to the document body: none may be transparent or displaced. */
function assertVisible(id: string): void {
  for (let node: HTMLElement | null = screen.getByTestId(id); node && node !== document.body; node = node.parentElement) {
    expect(node.style.opacity === '' || node.style.opacity === '1').toBe(true);
    expect(node.style.transform === '' || node.style.transform === 'none').toBe(true);
  }
}
const step = (n: number, StepTransition: Awaited<ReturnType<typeof load>>['StepTransition'], extra = 0, announce?: string) => (
  <StepTransition step={n} announce={announce}><span data-testid="body">{`paso ${n} ${extra}`}</span></StepTransition>
);

describe.each([false, true])('native StepTransition with Reduce Motion = %s', (reduced) => {
  it('shows every step immediately, with no opacity or slide, on 1 to 2 to 3', async () => {
    const { StepTransition } = await load(reduced);
    const view = render(step(1, StepTransition));
    assertVisible('body');
    view.rerender(step(2, StepTransition));
    assertVisible('body');
    view.rerender(step(3, StepTransition));
    assertVisible('body');
    expect(screen.getByText('paso 3 0')).toBeTruthy();
  });

  it('a Reduce Motion answer that arrives later never changes the visibility of the step', async () => {
    const { StepTransition, system } = await load(reduced);
    const view = render(step(1, StepTransition));
    view.rerender(step(2, StepTransition));
    await system(!reduced);
    view.rerender(step(3, StepTransition));
    assertVisible('body');
    await system(reduced);
    assertVisible('body');
  });

  it('announces the step on change (no DOM focus to move) and leaves the first one alone', async () => {
    const { StepTransition, announce } = await load(reduced);
    const view = render(step(1, StepTransition, 0, 'Paso 1 de 3'));
    expect(announce).not.toHaveBeenCalled();
    view.rerender(step(2, StepTransition, 0, 'Paso 2 de 3'));
    expect(announce).toHaveBeenCalledWith('Paso 2 de 3');
  });
});

describe('native Enter', () => {
  it('is visible and static on the first frame, also under StrictMode and re-renders, and calls onDone once', async () => {
    const { Enter } = await load(false);
    const onDone = vi.fn();
    const ui = (n: number) => <StrictMode><Enter grow from="down" testID="outer" onDone={onDone}><span data-testid="inner">{`x ${n}`}</span></Enter></StrictMode>;
    const view = render(ui(0));
    assertVisible('outer');
    assertVisible('inner');
    for (let n = 1; n < 4; n++) view.rerender(ui(n));
    assertVisible('inner');
    expect(onDone).toHaveBeenCalledTimes(2); // StrictMode runs the mount effect twice in development
  });

  it('play false is the only way to hide it', async () => {
    const { Enter } = await load(false);
    render(<Enter testID="e" play={false}>x</Enter>);
    expect(screen.getByTestId('e').style.opacity).toBe('0');
  });
});
