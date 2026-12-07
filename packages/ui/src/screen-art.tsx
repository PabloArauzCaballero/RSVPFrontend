import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Illustration } from './illustration';
import type { IllustrationName } from './illustrations';

/**
 * One drawing per screen (docs/design/identidad-visual.md §8). A screen may carry a small scene in its header (`ScreenArt`);
 * when its content shows an `EmptyState` (which has its own, larger drawing) the header one steps aside, so the screen never
 * shows two. `ScreenArtScope` wraps the screen (header and content); `EmptyState` registers itself while mounted.
 */
const RegisterContext = createContext<(() => () => void) | null>(null);
const HiddenContext = createContext(false);

export function ScreenArtScope({ children }: { readonly children: ReactNode }) {
  const [count, setCount] = useState(0);
  const register = useCallback(() => {
    setCount((value) => value + 1);
    return () => setCount((value) => value - 1);
  }, []);
  return <RegisterContext.Provider value={register}><HiddenContext.Provider value={count > 0}>{children}</HiddenContext.Provider></RegisterContext.Provider>;
}

/** Called by `EmptyState`: while it is mounted, the header drawing of the enclosing screen is not drawn. Outside a scope, nothing. */
export function useClaimScreenArt(): void {
  const register = useContext(RegisterContext);
  useLayoutEffect(() => register?.(), [register]);
}

/** Phone 64 (the smallest scene size, §5), from 960 px 72: beside the intro, it grows the header band by less than one line of cards. */
export const SCREEN_ART_SIZES = { compact: 64, wide: 72 } as const;

/**
 * The header drawing of a screen. Always decorative: hidden from screen readers on web (`aria-hidden`) and native
 * (`accessibilityElementsHidden`, `importantForAccessibility`), never focusable, never pressed.
 */
export function ScreenArt({ name, wide = false }: { readonly name: IllustrationName; readonly wide?: boolean }) {
  const hidden = useContext(HiddenContext);
  if (hidden) return null;
  return (
    <View testID="screen-art" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ flexShrink: 0 }}>
      <Illustration name={name} size={wide ? SCREEN_ART_SIZES.wide : SCREEN_ART_SIZES.compact} />
    </View>
  );
}
