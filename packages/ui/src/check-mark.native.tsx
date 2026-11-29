import { useEffect, useRef } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { CHECK_PATH, CHECK_GROUND_R, CHECK_STROKE, CHECK_TONES, CHECK_VIEWBOX } from './check-geometry';
import type { CheckMarkProps } from './check-mark';

/** Native: the tick is drawn complete at once (no stroke animation; user decision: no movement on native). `onDone` fires once after the first paint when it plays. */
export function CheckMark({ size = 48, tone = 'inkLight', ground = true, play = true, label, onDone }: CheckMarkProps) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (play) done.current?.(); }, [play]);
  const a11y = label ? { accessibilityRole: 'image' as const, accessibilityLabel: label } : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  return (
    <Svg {...a11y} viewBox={`0 0 ${CHECK_VIEWBOX} ${CHECK_VIEWBOX}`} width={size} height={size}>
      {ground ? <Circle cx={24} cy={24} r={CHECK_GROUND_R} fill={CHECK_TONES[tone].ground} /> : null}
      <Path d={CHECK_PATH} fill="none" stroke={CHECK_TONES[tone].stroke} strokeWidth={CHECK_STROKE} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
