/**
 * «Something scrolled»: what a windowed list needs to know, whichever element scrolls. On the web one capture listener on the document hears every
 * scroller; on iOS and Android the page's own `ScrollView` calls `scrollTick` from its `onScroll` (host/shell.tsx, guest/frame.tsx).
 */
import { Dimensions, Platform } from "react-native";

const listeners = new Set<() => void>();
let queued = false;

/** At most one pass per frame, however many scroll events arrive. */
export function scrollTick(): void {
  if (queued || listeners.size === 0) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; listeners.forEach((listener) => listener()); });
}

let stop: (() => void) | null = null;
function start(): () => void {
  const window = Dimensions.addEventListener("change", scrollTick);
  if (Platform.OS !== "web") return () => window.remove();
  document.addEventListener("scroll", scrollTick, { capture: true, passive: true });
  return () => { window.remove(); document.removeEventListener("scroll", scrollTick, { capture: true }); };
}

export function onScrollTick(listener: () => void): () => void {
  listeners.add(listener);
  stop ??= start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) { stop?.(); stop = null; }
  };
}
