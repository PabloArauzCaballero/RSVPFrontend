import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, findNodeHandle, View } from 'react-native';
import { commitScreenChange, peekScreenChange } from './motion-history';
import type { ScreenTransitionProps } from './screen-transition';

export { resetScreenHistory } from './motion-history';

export interface NativeScreenTransitionProps extends ScreenTransitionProps {
  /** The screen's heading (`Text` of the title): accessibility focus goes there after navigating. */
  headingRef?: RefObject<unknown>;
  /** The screen's `ScrollView`: back to the top after navigating. */
  scrollRef?: RefObject<{ scrollTo?: (options: { y: number; animated: boolean }) => void } | null>;
}

/** Native twin of the web `moveScreenFocus`: VoiceOver/TalkBack focus on `node`, or the title read aloud when there is no node. */
export function moveScreenFocus(node: unknown, announce?: string): unknown {
  const handle = node ? findNodeHandle(node as Parameters<typeof findNodeHandle>[0]) : null;
  if (handle) { AccessibilityInfo.setAccessibilityFocus(handle); return node; }
  if (announce) AccessibilityInfo.announceForAccessibility(announce);
  return null;
}

/** Native has no document to ask: a node that was focused and is being redrawn by the same screen has to be focused again. */
export function screenFocusWasLost(node: unknown): boolean {
  return node !== null && node !== undefined && !findNodeHandle(node as Parameters<typeof findNodeHandle>[0]);
}

function Panel({ groupKey, title, headingRef, scrollRef, focusHeading, resetScroll, children }: Omit<NativeScreenTransitionProps, 'routeKey'>) {
  const [change] = useState(() => peekScreenChange(groupKey));
  useEffect(() => {
    if (!change.initial) {
      if (resetScroll !== false) scrollRef?.current?.scrollTo?.({ y: 0, animated: false });
      if (focusHeading !== false) moveScreenFocus(headingRef?.current, title);
    }
    commitScreenChange(groupKey);
  }, [change.initial, groupKey, title, headingRef, scrollRef, focusHeading, resetScroll]);
  // No rise or fade on native (user decision after BUG-18): the screen is laid out immediately; only focus/scroll handling remains.
  if (change.initial) return <>{children}</>;
  return <View style={{ flexGrow: 1 }}>{children}</View>;
}

/** Native: same contract as web. Heading focus uses VoiceOver/TalkBack (`setAccessibilityFocus`), falling back to announcing the title. */
export function ScreenTransition({ routeKey, ...rest }: NativeScreenTransitionProps): ReactNode {
  return <Panel key={routeKey} {...rest} />;
}
