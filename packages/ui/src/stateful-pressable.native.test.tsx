import { forwardRef, type ComponentProps, type ElementRef } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as ReactNative from 'react-native';
import { Text } from 'react-native';
import { StatefulPressable } from './stateful-pressable';

/**
 * On iOS and Android every `Pressable` goes through react-native-css-interop (NativeWind's JSX), which copies an inline style with
 * `{ ...declaration }` (`native-interop.js`, `applyRules`): a style function arrives as `{}`. react-native-web keeps the function, so a
 * plain render cannot see the bug. Here `Pressable` does what the interop does on a phone and shows the style it ends up with.
 */
vi.mock('react-native', async (original) => {
  const actual = await original<typeof ReactNative>();
  type Props = ComponentProps<typeof actual.Pressable>;
  const Pressable = forwardRef<ElementRef<typeof actual.Pressable>, Props>(function InteropPressable({ style, ...props }, ref) {
    const kept = typeof style === 'function' ? { ...style } : style;
    // `dataSet` is react-native-web's (not in PressableProps), hence the spread.
    return <actual.Pressable ref={ref} {...props} style={kept} {...{ dataSet: { nativeStyle: JSON.stringify(actual.StyleSheet.flatten(kept) ?? {}) } }} />;
  });
  return { ...actual, Pressable };
});

afterEach(cleanup);

const nativeStyle = (id: string): Record<string, unknown> => JSON.parse(screen.getByTestId(id).getAttribute('data-native-style') ?? '{}') as Record<string, unknown>;

describe('StatefulPressable · the style survives the native css interop', () => {
  it('a bare Pressable with a style function loses it (the bug this component exists for)', () => {
    render(<ReactNative.Pressable testID="bare" style={() => ({ flexDirection: 'row', minHeight: 44 })}><Text>a</Text></ReactNative.Pressable>);
    expect(nativeStyle('bare')).toEqual({});
  });

  it('keeps a style function as a plain style', () => {
    render(<StatefulPressable testID="row" accessibilityRole="button" onPress={() => undefined} style={({ pressed }) => [{ flexDirection: 'row', minHeight: 44 }, pressed ? { opacity: 0.85 } : null]}><Text>a</Text></StatefulPressable>);
    expect(nativeStyle('row')).toEqual({ flexDirection: 'row', minHeight: 44 });
  });

  it('passes a plain style through', () => {
    render(<StatefulPressable testID="plain" style={{ padding: 8 }}><Text>a</Text></StatefulPressable>);
    expect(nativeStyle('plain')).toEqual({ padding: 8 });
  });
});
