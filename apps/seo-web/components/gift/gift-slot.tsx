'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Up to this many gifts the whole list is drawn. */
export const WINDOW_FROM = 30;
/** Rows of a long list that are there from the first paint (and in the server's HTML). */
export const FIRST_ROWS = 10;
/** How far from the screen a row is still drawn, so a fast scroll finds it ready. */
const AHEAD = '1200px 0px';
const USUAL_HEIGHT = 260;

/**
 * The place of a gift in a long list: the gift itself while it is near the screen, and an empty box of the same height when it is not, so nothing jumps
 * and a list of hundreds neither mounts nor asks the catalog for every row at once. A row that holds the keyboard focus (a form being filled in) stays.
 * Without IntersectionObserver every row is drawn.
 */
export function GiftSlot({ windowed, first, children }: { readonly windowed: boolean; readonly first: boolean; readonly children: ReactNode }): ReactNode {
  const ref = useRef<HTMLLIElement>(null);
  const height = useRef(USUAL_HEIGHT);
  const [near, setNear] = useState(first);
  useEffect(() => {
    const node = ref.current;
    if (!windowed || !node) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      if (!entry.isIntersecting) {
        if (node.contains(document.activeElement)) return;
        height.current = entry.boundingClientRect.height || height.current;
      }
      setNear(entry.isIntersecting);
    }, { rootMargin: AHEAD });
    observer.observe(node);
    return () => observer.disconnect();
  }, [windowed]);
  const drawn = !windowed || near;
  return <li ref={ref} className="gift-slot" {...(drawn ? {} : { style: { height: height.current }, 'aria-hidden': true })}>{drawn ? children : null}</li>;
}
