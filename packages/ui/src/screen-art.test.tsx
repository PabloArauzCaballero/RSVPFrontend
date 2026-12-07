import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { tones } from '@rsvp/design-tokens';
import { afterEach, describe, expect, it } from 'vitest';
import { ILLUSTRATION_GROUPS, ILLUSTRATION_PASTEL, ILLUSTRATIONS } from './illustrations';
import { HOST_ILLUSTRATION_GROUPS, type HostIllustrationName } from './illustrations-host';
import { EmptyState } from './personality';
import { ScreenArt, ScreenArtScope, SCREEN_ART_SIZES } from './screen-art';

afterEach(cleanup);

const HOST_NAMES = Object.keys(HOST_ILLUSTRATION_GROUPS) as HostIllustrationName[];

describe('ScreenArt (C1)', () => {
  it('is decorative: hidden from assistive technology, with nothing to focus or press', () => {
    render(<ScreenArtScope><ScreenArt name="hostHome" /></ScreenArtScope>);
    const wrapper = screen.getByTestId('screen-art');
    expect(wrapper.getAttribute('aria-hidden')).toBe('true');
    expect(wrapper.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(wrapper.querySelector('[tabindex], button, a')).toBeNull();
    expect(wrapper.querySelector('svg')?.getAttribute('width')).toBe(String(SCREEN_ART_SIZES.compact));
  });

  it('is 64 px on a phone and 72 px from 960 px: never big enough to push the action off a 390 × 844 screen', () => {
    render(<ScreenArtScope><ScreenArt name="hostGuests" wide /></ScreenArtScope>);
    expect(screen.getByTestId('screen-art').querySelector('svg')?.getAttribute('width')).toBe('72');
    expect(SCREEN_ART_SIZES.compact).toBeLessThanOrEqual(64);
  });

  it('steps aside while the screen shows an EmptyState, and comes back when it goes: one drawing per screen', () => {
    let toggle: (value: boolean) => void = () => undefined;
    function Body() {
      const [empty, setEmpty] = useState(true);
      toggle = setEmpty;
      return empty ? <EmptyState illustration="guestsEmpty" title="Aquí verás quién viene" body="Agrega a las primeras personas." /> : null;
    }
    render(<ScreenArtScope><ScreenArt name="hostGuests" /><Body /></ScreenArtScope>);
    expect(screen.queryByTestId('screen-art')).toBeNull();
    expect(document.querySelectorAll('svg[data-illustration]')).toHaveLength(1);
    act(() => toggle(false));
    expect(screen.getByTestId('screen-art')).toBeTruthy();
    act(() => toggle(true));
    expect(screen.queryByTestId('screen-art')).toBeNull();
  });

  it('outside a scope, an EmptyState renders as before', () => {
    render(<EmptyState illustration="noGifts" pastel="green" title="Sin regalos" body="Agrega el primero." />);
    expect(document.querySelectorAll('svg[data-illustration="noGifts"]')).toHaveLength(1);
  });
});

describe('host scenes (C1)', () => {
  it('are registered in the one illustration index, never in the yellow host group', () => {
    expect(HOST_NAMES).toHaveLength(9);
    for (const name of HOST_NAMES) {
      expect(ILLUSTRATIONS[name]).toBeTruthy();
      expect(ILLUSTRATION_GROUPS[name]).toBe(HOST_ILLUSTRATION_GROUPS[name]);
      expect(ILLUSTRATION_PASTEL[ILLUSTRATION_GROUPS[name]]).not.toBe('yellow');
    }
  });

  it.each(HOST_NAMES)('%s is a minimal scene: few shapes, no text, no images, no gradients', (name) => {
    const shapes = ILLUSTRATIONS[name];
    expect(shapes.length).toBeLessThanOrEqual(9);
    for (const shape of shapes) expect(shape.d).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/);
  });

  it('an EmptyState can carry another DOne pastel instead of the group one (the host screens drop the yellow)', () => {
    const softFill = (): string | null | undefined => document.querySelector('svg[data-illustration="guestsEmpty"] path[stroke-width="1.25"]')?.getAttribute('fill');
    render(<EmptyState illustration="guestsEmpty" title="t" body="b" />);
    expect(softFill()).toBe(tones.light.yellow.bg);
    cleanup();
    render(<EmptyState illustration="guestsEmpty" pastel="blue" title="t" body="b" />);
    expect(softFill()).toBe(tones.light.blue.bg);
  });
});
