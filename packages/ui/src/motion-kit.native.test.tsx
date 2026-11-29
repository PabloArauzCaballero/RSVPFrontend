import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { cleanup(); vi.resetModules(); vi.doUnmock('react-native'); });

/** The native files run here on react-native-web: the logic (reduced motion cache, props, a11y) is checked, the native driver is not. */
async function load(reduced: boolean) {
  vi.resetModules();
  const rn = await import('react-native');
  vi.doMock('react-native', () => ({
    ...rn,
    AccessibilityInfo: { ...rn.AccessibilityInfo, isReduceMotionEnabled: () => Promise.resolve(reduced), addEventListener: () => ({ remove: () => undefined }), announceForAccessibility: vi.fn(), setAccessibilityFocus: vi.fn() }
  }));
  const motion = await import('./motion.native');
  await act(async () => { await Promise.resolve(); });
  return { motion, rn: await import('react-native') };
}

describe('native motion', () => {
  it('caches the Reduce Motion answer app-wide so a later mount already knows it', async () => {
    const { motion } = await load(false);
    const Probe = () => <span data-testid="p">{String(motion.useReducedMotion())}</span>;
    const first = render(<Probe />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('p').textContent).toBe('false');
    first.unmount();
    render(<Probe />);
    expect(screen.getByTestId('p').textContent).toBe('false');
  });

  it('exposes the same tokens as web', async () => {
    const { motion } = await load(true);
    const web = await import('./motion');
    expect(motion.MOTION).toEqual(web.MOTION);
    expect(motion.staggerDelay(8)).toBeUndefined();
  });

  it.each([false, true])('Enter shows its content at once, opaque and without transform (Reduce Motion = %s)', async (reduced) => {
    await load(reduced);
    const { Enter } = await import('./enter.native');
    const onDone = vi.fn();
    render(<Enter testID="e" from="down" delay={500} onDone={onDone}>hola</Enter>);
    expect(screen.getByText('hola')).toBeTruthy();
    const style = (screen.getByTestId('e') as HTMLElement).style;
    expect(style.opacity === '' || style.opacity === '1').toBe(true);
    expect(style.transform === '' || style.transform === 'none').toBe(true);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('native files no longer use Animated or the native driver for anything that shows content', async () => {
    const { readFileSync } = await import('node:fs');
    for (const file of ['enter', 'step-transition', 'screen-transition', 'press-feedback', 'check-mark', 'skeleton']) {
      const source = readFileSync(`${process.cwd()}/src/${file}.native.tsx`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(source, file).not.toMatch(/\bAnimated\b|useNativeDriver|Reanimated|LayoutAnimation/);
    }
  });

  it('PressFeedback keeps the 44 point target and the button role', async () => {
    await load(false);
    const { PressFeedback } = await import('./press-feedback.native');
    render(<PressFeedback accessibilityLabel="Guardar"><span>x</span></PressFeedback>);
    const button = screen.getByRole('button', { name: 'Guardar' });
    expect(button.style.minWidth).toBe('44px');
    expect(button.style.minHeight).toBe('44px');
  });

  it('SkeletonList is one busy region named by the loading text', async () => {
    await load(true);
    const { SkeletonList } = await import('./skeleton.native');
    render(<SkeletonList label="Cargando invitados" count={2} />);
    expect(screen.getByLabelText('Cargando invitados')).toBeTruthy();
  });

  it('StepTransition announces the step on change and leaves the first one alone', async () => {
    const { rn } = await load(true);
    const { StepTransition } = await import('./step-transition.native');
    const { rerender } = render(<StepTransition step={1} announce="Paso 1 de 3">uno</StepTransition>);
    expect(rn.AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    rerender(<StepTransition step={2} announce="Paso 2 de 3">dos</StepTransition>);
    expect(rn.AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Paso 2 de 3');
  });

  it('ScreenTransition announces the title after navigating, never on the first screen', async () => {
    const { rn } = await load(true);
    const { ScreenTransition, resetScreenHistory } = await import('./screen-transition.native');
    resetScreenHistory();
    const { rerender } = render(<ScreenTransition routeKey="a" groupKey="g" title="Inicio">x</ScreenTransition>);
    expect(rn.AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    rerender(<ScreenTransition routeKey="b" groupKey="g" title="Invitados">y</ScreenTransition>);
    expect(rn.AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Invitados');
  });

  it('moveScreenFocus gives VoiceOver/TalkBack the node, and reads the title aloud when there is none', async () => {
    const { rn } = await load(true);
    const { moveScreenFocus } = await import('./screen-transition.native');
    const focus = vi.spyOn(rn.AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    vi.spyOn(rn, 'findNodeHandle').mockReturnValue(7);
    const node = {};
    expect(moveScreenFocus(node, 'Invitados')).toBe(node);
    expect(focus).toHaveBeenCalledWith(7);
    expect(moveScreenFocus(null, 'Regalos')).toBeNull();
    expect(rn.AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Regalos');
  });
});
