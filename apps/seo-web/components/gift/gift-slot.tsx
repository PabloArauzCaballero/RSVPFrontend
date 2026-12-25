'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Up to this many gifts the whole list is drawn. */
export const WINDOW_FROM = 30;
/** Rows of a long list that are there from the first paint (and in the server's HTML). */
export const FIRST_ROWS = 10;
/** How far beyond the screen, in screens, a row is still drawn, so a fast scroll finds it ready. */
const AHEAD = 1.5;
const USUAL_HEIGHT = 260;

/** One listener for every row, at most once per frame. `capture` hears whichever element scrolls (an observer's margin stops at an inner scroller). */
const checks = new Set<() => void>();
let queued = false;
function tick(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; checks.forEach((check) => check()); });
}
function onMove(check: () => void): () => void {
  if (checks.size === 0) { document.addEventListener('scroll', tick, { capture: true, passive: true }); window.addEventListener('resize', tick); }
  checks.add(check);
  return () => {
    checks.delete(check);
    if (checks.size === 0) { document.removeEventListener('scroll', tick, { capture: true }); window.removeEventListener('resize', tick); }
  };
}

/**
 * The place of a gift in a long list: the gift itself while it is near the screen, and an empty box of the same height when it is not, so nothing jumps
 * and a list of hundreds neither mounts nor asks the catalog for every row at once. A row that holds the keyboard focus (a form being filled in) stays.
 */
export function GiftSlot({ windowed, first, children }: { readonly windowed: boolean; readonly first: boolean; readonly children: ReactNode }): ReactNode {
  const ref = useRef<HTMLLIElement>(null);
  const height = useRef(USUAL_HEIGHT);
  const [near, setNear] = useState(first);
  useEffect(() => {
    if (!windowed) return undefined;
    const check = (): void => {
      const node = ref.current;
      if (!node) return;
      const box = node.getBoundingClientRect();
      const reach = window.innerHeight * AHEAD;
      const now = box.bottom >= -reach && box.top <= window.innerHeight + reach;
      if (!now && node.contains(document.activeElement)) return;
      if (!now && node.childElementCount > 0) height.current = box.height;
      setNear(now);
    };
    check();
    return onMove(check);
  }, [windowed]);
  const drawn = !windowed || near;
  return <li ref={ref} className="gift-slot" {...(drawn ? {} : { style: { height: height.current }, 'aria-hidden': true })}>{drawn ? children : null}</li>;
}
