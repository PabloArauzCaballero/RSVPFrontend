/**
 * Test stub of react-native-reanimated: the library runs its worklets on the native UI thread, and even its own `mock` loads the
 * native worklets module, which jsdom has not. Only the API the app uses, with the same semantics where a test can see them:
 * an animated style is computed once from the current values (the resting frame), `interpolate` is the real clamp/linear
 * mapping and an animated ref is a plain ref to the scroll view. Loaded per file with `vi.mock`, never globally.
 */
import { createElement, forwardRef, useRef, type ComponentProps, type ReactNode } from "react";
import { ScrollView, View } from "react-native";

export interface SharedValue<T> { value: T }
export const useSharedValue = <T,>(initial: T): SharedValue<T> => useRef({ value: initial }).current;
export const useAnimatedStyle = <T,>(worklet: () => T): T => worklet();
export const useAnimatedScrollHandler = (handler: (event: { contentOffset: { x: number; y: number } }) => void) =>
  (event: { nativeEvent: { contentOffset: { x: number; y: number } } }) => handler(event.nativeEvent);
export const useAnimatedReaction = (): void => undefined;
export const useAnimatedRef = <T,>() => useRef<T>(null);
export const runOnJS = <A extends unknown[]>(fn: (...args: A) => void) => fn;
export const withTiming = <T,>(value: T): T => value;
export const Easing = { bezier: () => (t: number) => t };
export enum Extrapolation { CLAMP = "clamp", EXTEND = "extend", IDENTITY = "identity" }

export function interpolate(value: number, input: readonly number[], output: readonly number[], extrapolate?: Extrapolation): number {
  const last = input.length - 1;
  if (value <= input[0]!) return extrapolate === Extrapolation.CLAMP ? output[0]! : output[0]! + ((value - input[0]!) * (output[1]! - output[0]!)) / (input[1]! - input[0]!);
  if (value >= input[last]!) return output[last]!;
  let i = 0;
  while (value > input[i + 1]!) i += 1;
  return output[i]! + ((value - input[i]!) * (output[i + 1]! - output[i]!)) / (input[i + 1]! - input[i]!);
}

const AnimatedView = forwardRef<View, ComponentProps<typeof View>>((props, ref) => createElement(View, { ...props, ref }));
const AnimatedScrollView = forwardRef<ScrollView, ComponentProps<typeof ScrollView>>((props, ref) => createElement(ScrollView, { ...props, ref }));
const Animated = { View: AnimatedView, ScrollView: AnimatedScrollView } as const;
// The type positions (`Animated.ScrollView` as a ref type) resolve against the real package; the stub only supplies values.
export type AnimatedNode = ReactNode;
export default Animated;
