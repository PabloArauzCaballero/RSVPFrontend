import { useEffect, useState, useSyncExternalStore, type PropsWithChildren } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { ActionDockContext, createDockStore, keyboardOverlap, type DockStore } from './action-dock-shared';

/**
 * Web. By default nothing to dock: `StickyActions` sticks to the bottom of its parent with `position: sticky`, so the dock is a
 * transparent pass-through. The bar adds no safe-area inset of its own: the one owner of the bottom margin (home indicator) is
 * `SafeFrame` (`apps/universal/src/platform/safe-frame.tsx`), which wraps every screen (V34-b). Adding `env(safe-area-inset-bottom)`
 * here again would bring back the double margin.
 *
 * `fixed` is for screens whose form can be shorter than the screen (sign in, recover): a sticky bar is bounded by the box that
 * holds it, so under a short form it would float in the middle of the page. With `fixed` the dock behaves like the native one:
 * the bar published by a `StickyActions` below it is drawn under the scroll area, full width, so it sits on the bottom edge at any
 * form length and the scroll area simply ends where it begins. The on-screen keyboard (which on mobile browsers overlays the layout
 * viewport) lifts the box by the part of the window that the visual viewport no longer covers.
 */
function DockedBar({ store }: { readonly store: DockStore }) {
  const entry = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  return entry ? <>{entry.node}</> : null;
}

/** How far the keyboard reaches over the bottom of the window, from the visual viewport; zero where the API is missing. */
function useKeyboardLift(enabled: boolean): number {
  const [lift, setLift] = useState(0);
  useEffect(() => {
    const viewport = enabled && typeof window !== 'undefined' ? window.visualViewport : null;
    if (!viewport) return undefined;
    const measure = (): void => setLift(keyboardOverlap(window.innerHeight, viewport.height + viewport.offsetTop));
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => { viewport.removeEventListener('resize', measure); viewport.removeEventListener('scroll', measure); setLift(0); };
  }, [enabled]);
  return lift;
}

export function ActionDock({ children, style, inset, fixed = false }: PropsWithChildren<{ /** Layout of the dock's box (fixed only). */ style?: StyleProp<ViewStyle>; /** Horizontal padding of the docked bar (fixed only). Default 16. */ inset?: number; /** Draw the bar under the scroll area instead of sticking it inside the flow. Decided once per mount. */ fixed?: boolean }>) {
  const [store] = useState(() => createDockStore(inset));
  const lift = useKeyboardLift(fixed);
  if (!fixed) return <>{children}</>;
  return (
    <ActionDockContext.Provider value={store}>
      <View style={[{ flex: 1, paddingBottom: lift }, style]}>
        {children}
        <DockedBar store={store} />
      </View>
    </ActionDockContext.Provider>
  );
}
