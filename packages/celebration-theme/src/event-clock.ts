"use client";

import { useCallback, useEffect, useState } from "react";

const MAX_TIMEOUT_MS = 2_147_483_647;

/** One timer for the next visible phase change, even when there are many celebrations. */
export function useEventClock(boundaries: readonly (number | null)[], initialNow?: number, live = true): readonly [number, () => void] {
  const [now, setNow] = useState(() => initialNow ?? Date.now());
  const refresh = useCallback(() => setNow(Date.now()), []);
  let next = Infinity;
  for (const boundary of boundaries) {
    if (boundary !== null && boundary > now && boundary < next) next = boundary;
  }

  useEffect(() => {
    if (!live) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sync = (): void => {
      const current = Date.now();
      setNow(current);
      clearTimeout(timer);
      if (Number.isFinite(next) && next > current) timer = setTimeout(sync, Math.min(next - current, MAX_TIMEOUT_MS));
    };
    sync();
    if (typeof document !== "undefined" && typeof window !== "undefined") {
      window.addEventListener("focus", sync);
      window.addEventListener("pageshow", sync);
      document.addEventListener("visibilitychange", sync);
    }
    return () => {
      clearTimeout(timer);
      if (typeof document !== "undefined" && typeof window !== "undefined") {
        window.removeEventListener("focus", sync);
        window.removeEventListener("pageshow", sync);
        document.removeEventListener("visibilitychange", sync);
      }
    };
  }, [live, next]);

  return [live ? now : initialNow ?? now, refresh];
}
