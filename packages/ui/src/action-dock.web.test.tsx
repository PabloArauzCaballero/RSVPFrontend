import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ActionDock } from './action-dock';
import { Button, UiProvider } from './index';
import { StickyActions } from './sticky-actions';

afterEach(cleanup);

const Form = () => (
  <div data-testid="scroll"><StickyActions label="Acciones" testID="bar"><Button>Guardar</Button></StickyActions></div>
);

describe('web ActionDock', () => {
  it('is a pass-through by default: the bar stays in the flow (sticky)', () => {
    render(<UiProvider scheme="light"><ActionDock><Form /></ActionDock></UiProvider>);
    expect(screen.getByTestId('scroll').contains(screen.getByTestId('bar'))).toBe(true);
  });

  it('fixed: the bar is drawn under the scroll area, full width, so a short form still ends on the bottom edge', () => {
    render(<UiProvider scheme="light"><ActionDock fixed inset={24}><Form /></ActionDock></UiProvider>);
    const scroll = screen.getByTestId('scroll');
    const bar = screen.getByTestId('bar');
    expect(scroll.contains(bar)).toBe(false);
    expect(scroll.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(scroll.parentElement).toBe(bar.parentElement);
    expect(getComputedStyle(bar).position).not.toBe('sticky');
    expect(getComputedStyle(bar).paddingLeft).toBe('24px');
    // 12 px of air and no inset of its own: the app's root SafeFrame keeps the home indicator clear, once (V34-b; it was added twice).
    expect(getComputedStyle(bar).paddingBottom).toBe('12px');
    expect(bar.getAttribute('style') ?? bar.outerHTML).not.toContain('safe-area-inset');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeTruthy();
  });
});
