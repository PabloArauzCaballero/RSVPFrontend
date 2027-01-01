import { useEffect, useState } from "react";

const TICK_MS = 1000;

/** Whole seconds left until `until` (epoch ms); 0 once it passed. Re-renders every second while it runs. */
export function useSecondsUntil(until: number): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (until <= Date.now()) return undefined;
    const timer = setInterval(() => { tick((count) => count + 1); if (Date.now() >= until) clearInterval(timer); }, TICK_MS);
    return () => clearInterval(timer);
  }, [until]);
  return Math.max(0, Math.ceil((until - Date.now()) / TICK_MS));
}
