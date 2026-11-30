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

/** Below this the editor stops shrinking (a phone with its keyboard open still shows the bar, a line of invitation and the field). */
const MIN_FIT = 220;
/** A visible height this much shorter than the tallest seen, with a field being typed in, is the on-screen keyboard. */
const KEYBOARD_MIN = 120;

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
      const viewport = window.visualViewport;
      // The bottom of what is visible: the box that scrolls the editor, cut by the on-screen keyboard (M6: on iOS the keyboard only
      // shrinks the visual viewport, so the box alone would leave the sheet and the field being typed under the keyboard).
      const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      const box = parent ? parent.getBoundingClientRect() : { top: 0, height: window.innerHeight };
      // Where the shell starts (as if nothing were scrolled), and where its room ends.
      const top = node.getBoundingClientRect().top + (parent ? parent.scrollTop : 0);
      const bottom = Math.min(box.top + box.height, visibleBottom);
      const next = Math.max(MIN_FIT, Math.floor(bottom - Math.max(box.top, top)));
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

const typing = (): boolean => {
  const node = typeof window === "undefined" ? null : window.document.activeElement;
  if (node instanceof HTMLTextAreaElement) return true;
  if (node instanceof HTMLInputElement) return !["color", "checkbox", "radio", "range", "button", "file"].includes(node.type);
  return node instanceof HTMLElement && node.isContentEditable;
};

/**
 * True while the on-screen keyboard is up (phone, M6): a field is being typed in and the visible height dropped well below the tallest
 * seen at this width. The bottom tool bar then steps aside so the field and a line of the invitation keep the room.
 */
export function useKeyboardOpen(enabled: boolean): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled || typeof window === "undefined") { setOpen(false); return undefined; }
    let tallest = 0;
    let width = window.innerWidth;
    const visible = (): number => window.visualViewport?.height ?? window.innerHeight;
    const check = (): void => {
      if (window.innerWidth !== width) { width = window.innerWidth; tallest = 0; }
      const now = visible();
      if (!typing() || tallest === 0) tallest = Math.max(tallest, now);
      const next = typing() && tallest - now > KEYBOARD_MIN;
      setOpen((last) => (last === next ? last : next));
    };
    check();
    window.visualViewport?.addEventListener("resize", check);
    window.addEventListener("resize", check);
    window.document.addEventListener("focusin", check);
    window.document.addEventListener("focusout", check);
    return () => {
      window.visualViewport?.removeEventListener("resize", check);
      window.removeEventListener("resize", check);
      window.document.removeEventListener("focusin", check);
      window.document.removeEventListener("focusout", check);
    };
  }, [enabled]);
  return open;
}
