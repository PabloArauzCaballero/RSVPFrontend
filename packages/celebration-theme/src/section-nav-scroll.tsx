"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * The section bar. On a phone it scrolls sideways, so it says when there is more: `data-overflow` is «end», «start», «both» or absent,
 * and the CSS fades the edge(s) that hide tabs (a mask, so it follows light and dark; it goes away at the end of the row, nothing animates).
 * Once mounted it moves only the bar (never the page) and only when the current tab is out of view, so «Inicio» on the cover keeps the
 * row at its start and the last tabs stay hinted at the edge.
 */
export function NavScroll({ className, ariaLabel, children }: { readonly className: string; readonly ariaLabel: string; readonly children: ReactNode }): ReactNode {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = ref.current;
    if (!bar) return undefined;
    const mark = (): void => {
      const more = bar.scrollWidth - bar.clientWidth > 1;
      const before = more && bar.scrollLeft > 1;
      const after = more && bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 1;
      if (before && after) bar.dataset["overflow"] = "both";
      else if (after) bar.dataset["overflow"] = "end";
      else if (before) bar.dataset["overflow"] = "start";
      else delete bar.dataset["overflow"];
    };
    const current = bar.querySelector<HTMLElement>('a[aria-current="page"]');
    if (current && (current.offsetLeft < bar.scrollLeft || current.offsetLeft + current.offsetWidth > bar.scrollLeft + bar.clientWidth)) {
      bar.scrollLeft = Math.max(0, current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2);
    }
    mark();
    bar.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", mark);
    return () => { bar.removeEventListener("scroll", mark); window.removeEventListener("resize", mark); };
  }, []);
  return <nav ref={ref} className={className} aria-label={ariaLabel}>{children}</nav>;
}
