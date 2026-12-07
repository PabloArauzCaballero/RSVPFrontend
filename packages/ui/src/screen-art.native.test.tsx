import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The native props of the wrapper (VoiceOver and TalkBack read `accessibilityElementsHidden` / `importantForAccessibility`, not
// `aria-hidden`): `View` is replaced by a DOM element that keeps every prop, so they can be inspected without a device.
vi.mock('react-native', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-native');
  const View = ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) => {
    const data = Object.fromEntries(Object.entries(props).filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value)).map(([key, value]) => [`data-${key.toLowerCase()}`, String(value)]));
    return <div data-native="View" {...data}>{children}</div>;
  };
  return { ...actual, View };
});
vi.mock('react-native-svg', () => {
  const tag = (name: string) => ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) => <div data-native={name} data-accessibilityelementshidden={String(props['accessibilityElementsHidden'])}>{children}</div>;
  return { default: tag('Svg'), Path: tag('Path'), Circle: tag('Circle') };
});
vi.mock('./art-svg', async () => import('./art-svg.native'));
vi.mock('./illustration', async () => import('./illustration.native'));

import { ScreenArt, ScreenArtScope } from './screen-art';

afterEach(cleanup);

describe('native ScreenArt', () => {
  it('hides the whole drawing from VoiceOver and TalkBack and never takes a touch', () => {
    const { container } = render(<ScreenArtScope><ScreenArt name="hostChecklist" /></ScreenArtScope>);
    const wrapper = container.querySelector('[data-native="View"][data-testid="screen-art"]');
    expect(wrapper?.getAttribute('data-accessibilityelementshidden')).toBe('true');
    expect(wrapper?.getAttribute('data-importantforaccessibility')).toBe('no-hide-descendants');
    expect(wrapper?.getAttribute('data-pointerevents')).toBe('none');
    expect(container.querySelector('[data-native="Svg"]')?.getAttribute('data-accessibilityelementshidden')).toBe('true');
  });
});
