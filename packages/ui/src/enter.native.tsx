import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import type { EnterProps } from './enter';

/**
 * Native: NO movement (user decision after BUG-18: with `Animated` + native driver on Fabric the content stayed at opacity 0, and
 * the slides made people dizzy). The content is laid out immediately, at full opacity, with no transform: there is nothing the
 * driver could leave hidden. `play={false}` is the only way to hide it, and only because the caller asked for it explicitly.
 * `onDone` still fires once, right after the first paint of a visible entrance, so callers that chain on it keep working.
 */
export function Enter({ children, play = true, grow = false, testID, onDone }: EnterProps): ReactNode {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (play) done.current?.(); }, [play]);
  return (
    <View testID={testID} style={[grow ? { flexGrow: 1 } : null, play ? null : { opacity: 0 }]}>
      {children}
    </View>
  );
}

export const FadeSlide = Enter;
