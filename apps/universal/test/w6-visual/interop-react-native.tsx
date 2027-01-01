// Native-look harness only (vite.native.config.ts): react-native-web with the `Pressable` that NativeWind's css interop leaves on iOS and
// Android. The interop copies an inline style with `{ ...declaration }` (react-native-css-interop 0.2.7, `native-interop.js`, `applyRules`),
// so a style FUNCTION arrives as `{}`; react-native-web alone keeps the function and hides the bug. With this, the web capture shows what
// the iPhone showed on build 38. It is a model of one behaviour of the interop, not the native renderer: the PR still asks for the device.
import { forwardRef, type ComponentProps, type ElementRef } from "react";
import { Pressable as WebPressable } from "react-native-web";

export * from "react-native-web";

type Props = ComponentProps<typeof WebPressable>;
export const Pressable = forwardRef<ElementRef<typeof WebPressable>, Props>(function InteropPressable({ style, ...props }, ref) {
  return <WebPressable ref={ref} {...props} style={typeof style === "function" ? { ...style } : style} />;
});
