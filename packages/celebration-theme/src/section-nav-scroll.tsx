"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * The section bar. On a phone it scrolls sideways; once mounted it brings the current tab into view by moving only the bar
 * (never the page), so the guest always sees where they are even when the tab sits past the right edge.
 */
export function NavScroll({ className, ariaLabel, children }: { readonly className: string; readonly ariaLabel: string; readonly children: ReactNode }): ReactNode {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = ref.current;
    const current = bar?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!bar || !current || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollLeft = Math.max(0, current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2);
  }, []);
  return <nav ref={ref} className={className} aria-label={ariaLabel}>{children}</nav>;
}
