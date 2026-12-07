import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useArtClaimed } from './art-scope';
import { Illustration } from './illustration';
import type { IllustrationName } from './illustrations';

/**
 * The two sizes of the header drawing (docs/design/identidad-visual.md §5: 64 px is the minimum for a scene): 64 on a phone,
 * 72 from `wideFrom` (the width where the host `Screen` turns wide, 960). The drawing sizes itself, so no frame can draw it
 * smaller or pick another breakpoint.
 */
export const SCREEN_ART_SIZE = { compact: 64, wide: 72, wideFrom: 960 } as const;

export interface ScreenArtProps {
  name: IllustrationName;
  testID?: string;
}

/**
 * The drawing at the header of a screen, beside its title: small, decorative, out of the reading order and of the focus order.
 * It gives way to any other illustration on the same page (`ArtScope`): one drawing per screen. Never a button, never in a
 * card or a row. The single header drawing of the product: host, guest, provider, admin and directory frames all use it.
 */
export function ScreenArt({ name, testID = 'screen-art' }: ScreenArtProps): ReactNode {
  const claimed = useArtClaimed();
  const wide = useWindowDimensions().width >= SCREEN_ART_SIZE.wideFrom;
  if (claimed) return null;
  return (
    <View testID={testID} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ flexShrink: 0 }}>
      <Illustration name={name} size={wide ? SCREEN_ART_SIZE.wide : SCREEN_ART_SIZE.compact} placement="header" />
    </View>
  );
}
