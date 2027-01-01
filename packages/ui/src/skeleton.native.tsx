import { View } from 'react-native';
import { SkeletonRow } from './skeleton-shapes';
import { useTheme } from './theme';
import type { SkeletonListProps } from './skeleton';

export { Skeleton, SkeletonRow, type SkeletonProps, type SkeletonRowProps } from './skeleton-shapes';

/** Native: the placeholder rows are static (no pulse; user decision: no movement on native). One busy region named by the loading text. */
export function SkeletonList({ count = 5, row, label, children }: SkeletonListProps) {
  const { strings } = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label ?? strings.loading} accessibilityState={{ busy: true }} importantForAccessibility="yes">
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {children ?? Array.from({ length: count }, (_, index) => <SkeletonRow key={index} {...row} />)}
      </View>
    </View>
  );
}
