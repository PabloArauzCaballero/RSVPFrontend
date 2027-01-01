import { useEffect, useState } from "react";

/** The value once it has stopped changing for `delay` ms: a search asks when the person pauses, not on every key. */
export function useDebounced<TValue>(value: TValue, delay: number): TValue {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
