import { act, cleanup, render } from '@testing-library/react';
import axe from 'axe-core';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ArtScope, EmptyState, Illustration, ScreenArt, UiProvider } from './index';
import { ILLUSTRATION_GROUPS, ILLUSTRATION_NAMES, ILLUSTRATIONS } from './illustrations';
import { GUEST_SET, GUEST_SET_GROUPS, type GuestSetName } from './illustrations-guest';

afterEach(cleanup);

const C2 = Object.keys(GUEST_SET) as GuestSetName[];
const headerArt = (root: HTMLElement) => root.querySelector('[data-testid="screen-art"] svg');

describe('C2 · the drawings of the guest, provider, admin and public screens', () => {
  it('registers every drawing of its own file in the index, with its group', () => {
    for (const name of C2) {
      expect(ILLUSTRATION_NAMES).toContain(name);
      expect(ILLUSTRATIONS[name]).toBe(GUEST_SET[name]);
      expect(ILLUSTRATION_GROUPS[name]).toBe(GUEST_SET_GROUPS[name]);
    }
  });

  it('never uses the host group, so no new drawing is yellow', () => {
    for (const name of C2) expect(GUEST_SET_GROUPS[name]).not.toBe('host');
  });

  it('draws no text and no image: only paths from the kit', () => {
    for (const name of C2) for (const shape of GUEST_SET[name]) expect(shape.d).toMatch(/^[MmLlHhVvCcAaQqZz0-9 .,-]+$/);
  });
});

describe('ScreenArt · one drawing per screen', () => {
  it('shows the header drawing, decorative and outside the focus order', async () => {
    const { container } = render(<UiProvider><ArtScope><ScreenArt name="quoteNote" /></ArtScope></UiProvider>);
    const svg = headerArt(container);
    expect(svg?.getAttribute('data-illustration')).toBe('quoteNote');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('[data-testid="screen-art"]')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('[tabindex], button, a')).toBeNull();
    const result = await axe.run(container);
    expect(result.violations).toEqual([]);
  });

  it('gives way to an empty state on the same page and comes back when it leaves', () => {
    function Page() {
      const [empty, setEmpty] = useState(true);
      return (
        <ArtScope>
          <ScreenArt name="productBox" />
          {empty ? <EmptyState illustration="noOffers" title="Aún sin ofertas" body="Publica la primera." /> : null}
          <button type="button" onClick={() => setEmpty(false)}>listo</button>
        </ArtScope>
      );
    }
    const { container, getByText } = render(<UiProvider><Page /></UiProvider>);
    expect(headerArt(container)).toBeNull();
    expect(container.querySelectorAll('svg[data-illustration]')).toHaveLength(1);
    act(() => { getByText('listo').click(); });
    expect(headerArt(container)?.getAttribute('data-illustration')).toBe('productBox');
  });

  it('a header drawing never hides another header drawing, and an inline one outside the scope changes nothing', () => {
    const { container } = render(
      <UiProvider>
        <Illustration name="offline" />
        <ArtScope><ScreenArt name="adminPanel" /></ArtScope>
      </UiProvider>
    );
    expect(headerArt(container)?.getAttribute('data-illustration')).toBe('adminPanel');
  });
});
