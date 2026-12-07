import { forwardRef, useState } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type View, type ViewStyle } from 'react-native';

/** A style, or a style that depends on whether the control is being pressed. */
export type PressStyle = StyleProp<ViewStyle> | ((state: { readonly pressed: boolean }) => StyleProp<ViewStyle>);

export interface StatefulPressableProps extends Omit<PressableProps, 'style'> {
  readonly style?: PressStyle;
}

/**
 * A `Pressable` whose style may depend on the press, and that still keeps its style on iOS and Android.
 *
 * The app compiles JSX through NativeWind (`jsxImportSource: 'nativewind'`), so every `Pressable` is wrapped by react-native-css-interop.
 * On native, that wrapper copies the inline style with `{ ...declaration }` (`native-interop.js`, `applyRules`): a style FUNCTION
 * (`style={({ pressed }) => …}`) becomes `{}`, and the control loses its row, border, padding and 44 pt height. The web keeps the
 * function, so only a phone shows it (the message picker on build 38: the radio circle above its name, the icon above the label).
 * This component resolves the function itself with its own pressed state and hands `Pressable` a plain style. Lint forbids a function
 * `style` on a bare `Pressable` (`packages/config-eslint/base.js`).
 */
export const StatefulPressable = forwardRef<View, StatefulPressableProps>(function StatefulPressable({ style, onPressIn, onPressOut, ...rest }, ref) {
  const [pressed, setPressed] = useState(false);
  const resolved = typeof style === 'function' ? style({ pressed }) : style;
  return (
    <Pressable
      ref={ref}
      {...rest}
      onPressIn={(event: GestureResponderEvent) => { setPressed(true); onPressIn?.(event); }}
      onPressOut={(event: GestureResponderEvent) => { setPressed(false); onPressOut?.(event); }}
      style={resolved}
    />
  );
});
