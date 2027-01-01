import { useEffect, useState, type RefObject } from "react";

const scrolls = (node: HTMLElement): boolean => {
  const overflow = window.getComputedStyle(node).overflowY;
  return overflow === "auto" || overflow === "scroll";
};

/** The nearest ancestor that scrolls (the app's ScrollView on web), or null when the page itself scrolls. */
export function scrollParent(node: HTMLElement | null): HTMLElement | null {
  for (let current = node?.parentElement ?? null; current; current = current.parentElement) {
    if (scrolls(current)) return current;
  }
  return null;
}

/**
 * The height the editor can take without the page scrolling: from its top to the bottom of the box that scrolls it (the app's
 * ScrollView) or of the viewport. With it the invitation and the tools share one screen and the invitation never scrolls away
 * while a control changes it. Null until measured (and on the server): the editor then flows as a normal page.
 */
export function useFitHeight(ref: RefObject<HTMLElement | null>, enabled: boolean): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node || typeof window === "undefined") { setHeight(null); return undefined; }
    const parent = scrollParent(node);
    const measure = (): void => {
      const box = parent ? parent.getBoundingClientRect() : { top: 0, height: window.visualViewport?.height ?? window.innerHeight };
      // Where the shell starts inside the scrolled box, whatever is scrolled now.
      const offset = node.getBoundingClientRect().top - box.top + (parent ? parent.scrollTop : 0);
      const next = Math.max(360, Math.floor(box.height - Math.max(0, offset)));
      setHeight((last) => (last === next ? last : next));
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (parent) observer?.observe(parent);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => { observer?.disconnect(); window.removeEventListener("resize", measure); window.visualViewport?.removeEventListener("resize", measure); };
  }, [ref, enabled]);
  return height;
}

/** The height of an element, kept up to date (the stage's free height, given to the live view so it fills it). */
export function useBoxHeight(ref: RefObject<HTMLElement | null>, enabled: boolean): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node || typeof ResizeObserver === "undefined") { setHeight(null); return undefined; }
    const observer = new ResizeObserver(() => { const next = Math.floor(node.getBoundingClientRect().height); setHeight((last) => (last === next ? last : next)); });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, enabled]);
  return height;
}
