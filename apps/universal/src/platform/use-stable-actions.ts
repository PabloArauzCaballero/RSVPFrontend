import { useRef, useState } from "react";

/**
 * AN-3 · the actions a memoized row receives: always the same functions, each one running the latest version its screen drew. Without it a
 * new closure per render makes every row of a long list draw itself again for a letter typed in the search box. The set of names is fixed.
 */
export function useStableActions<T extends { readonly [K in keyof T]: (...args: never[]) => void }>(actions: T): T {
  const latest = useRef(actions);
  latest.current = actions;
  return useState(() => Object.fromEntries((Object.keys(actions) as (keyof T)[]).map((name) => [name, (...args: never[]) => latest.current[name](...args)])) as T)[0];
}
