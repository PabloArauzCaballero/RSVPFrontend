import { forwardRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { MIN_TARGET, MOTION } from './motion';
import type { PressFeedbackProps } from './press-feedback';

/**
 * Native: no scale and no `Animated` (user decision: no movement on native). The press is still seen: the content dims while
 * pressed. The 44 pt hit area and the button role are intact. The style is a plain array, never a function: the css interop of the
 * app drops function styles on iOS, and the bottom bar lost its `flex: 1`.
 */
export const PressFeedback = forwardRef<View, PressFeedbackProps>(function PressFeedback({ children, style, minTarget = true, hoverTint: _hover, accessibilityRole = 'button', disabled, onPressIn, onPressOut, ...rest }, ref) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      ref={ref}
      {...rest}
      accessibilityRole={accessibilityRole}
      disabled={disabled}
      onPressIn={(event) => { setPressed(true); onPressIn?.(event); }}
      onPressOut={(event) => { setPressed(false); onPressOut?.(event); }}
      style={[minTarget ? { minWidth: MIN_TARGET, minHeight: MIN_TARGET } : null, style, pressed && !disabled ? { opacity: MOTION.pressReducedOpacity } : null]}
    >
      <View style={{ flexGrow: 1, justifyContent: 'center' }}>{children}</View>
    </Pressable>
  );
});
