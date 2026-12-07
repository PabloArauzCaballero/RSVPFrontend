import { createContext, useCallback, useContext, useLayoutEffect, useState, type PropsWithChildren, type ReactNode } from 'react';

/**
 * One drawing per screen (docs/design/identidad-visual.md §8). A screen frame wraps its page in `ArtScope`; its header drawing
 * (`ScreenArt`) steps aside while any other illustration is on the page (an empty state, an error, a welcome), so the person
 * never sees two drawings at once. An `Illustration` claims the scope while it is mounted; the header one does not.
 * Two contexts: the claim function never changes, so claiming re-renders only the header drawing, never the page.
 */
const ClaimContext = createContext<(() => () => void) | null>(null);
const ClaimedContext = createContext(false);

export function ArtScope({ children }: PropsWithChildren): ReactNode {
  const [count, setCount] = useState(0);
  const claim = useCallback(() => { setCount((value) => value + 1); return () => setCount((value) => value - 1); }, []);
  return <ClaimContext.Provider value={claim}><ClaimedContext.Provider value={count > 0}>{children}</ClaimedContext.Provider></ClaimContext.Provider>;
}

/** Called by every `Illustration` that is not a header drawing: while it is mounted, the header drawing of its scope hides. */
export function useArtClaim(active: boolean): void {
  const claim = useContext(ClaimContext);
  // Layout effect: the header drawing hides before the frame is painted, so it never flashes beside an empty state.
  useLayoutEffect(() => (active && claim ? claim() : undefined), [active, claim]);
}

/** True while another illustration is on the page of this scope. */
export const useArtClaimed = (): boolean => useContext(ClaimedContext);
