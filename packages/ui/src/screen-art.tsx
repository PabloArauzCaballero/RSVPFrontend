import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useArtClaimed } from './art-scope';
import { Illustration } from './illustration';
import type { ILLUSTRATION_SIZES, IllustrationName } from './illustrations';

export interface ScreenArtProps {
  name: IllustrationName;
  size?: keyof typeof ILLUSTRATION_SIZES | number;
  testID?: string;
}

/**
 * The drawing at the header of a screen: small, decorative, out of the reading order and of the focus order. It gives way to any
 * other illustration on the same page (`ArtScope`): one drawing per screen. Never a button, never in a card or a row.
 */
export function ScreenArt({ name, size = 'sm', testID = 'screen-art' }: ScreenArtProps): ReactNode {
  const claimed = useArtClaimed();
  if (claimed) return null;
  return (
    <View testID={testID} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ flexShrink: 0 }}>
      <Illustration name={name} size={size} placement="header" />
    </View>
  );
}
