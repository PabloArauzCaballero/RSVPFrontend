import { forwardRef, useCallback, useEffect, useState, type PropsWithChildren, type ReactNode } from "react";
import { Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { NavIcon, useColors } from "@rsvp/ui";
import { useStyles } from "../ui";

/** iOS and Android touch target floor (Apple HIG 44 pt, Material 48 dp is met by the 44 + spacing around it). */
export const TOUCH = 44;

/**
 * The editor's pressable: its look while pressed is a plain style (`pressedStyle`), never a style FUNCTION. On iOS and Android the
 * app's css interop (NativeWind, `jsxImportSource`) replaces a Pressable's style function with an empty object, so every size,
 * `flexDirection` and `flexGrow` written in it is lost on the phone while react-native-web applies it: in build 38 the bottom bar's
 * five tools collapsed into «PlantillasTextosSeccionesEstiloPublicar» and «Atrás» fell under its arrow. `test/native-press-style.test.tsx`
 * keeps function styles out of the native editor.
 */
export const Tap = forwardRef<View, Omit<PressableProps, "style"> & { readonly style?: StyleProp<ViewStyle>; readonly pressedStyle?: StyleProp<ViewStyle> }>(function Tap({ style, pressedStyle, disabled, onPressIn, onPressOut, ...rest }, ref) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable ref={ref} {...rest} disabled={disabled}
      onPressIn={(event) => { setPressed(true); onPressIn?.(event); }}
      onPressOut={(event) => { setPressed(false); onPressOut?.(event); }}
      style={[style, pressed && !disabled ? pressedStyle : null]} />
  );
});

/** A square icon button of 44 pt with an accessible name: the header's history and the order arrows of the sections. */
export function IconButton({ icon, label, onPress, disabled = false, testID }: { readonly icon: string; readonly label: string; readonly onPress: () => void; readonly disabled?: boolean; readonly testID?: string }): ReactNode {
  const palette = useColors();
  return (
    <Tap accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} aria-disabled={disabled} disabled={disabled} onPress={onPress} hitSlop={2} testID={testID}
      style={{ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", borderRadius: radius.control, backgroundColor: "transparent" }} pressedStyle={{ backgroundColor: palette.surfaceMuted }}>
      {/* Disabled is a lighter ink, not a faded one: it still reads at 3:1 (WCAG 1.4.11) so the host sees the arrow is there. */}
      <NavIcon name={icon} size={22} color={disabled ? palette.textMuted : palette.text} />
    </Tap>
  );
}

/** A group of controls inside a tool's sheet, titled for the screen reader's headings rotor. */
export function SheetGroup({ title, hint, children }: PropsWithChildren<{ readonly title?: string; readonly hint?: string }>): ReactNode {
  const styles = useStyles();
  return (
    <View style={{ gap: spacing[3] }}>
      {title ? <Text accessibilityRole="header" style={[styles.itemTitle]}>{title}</Text> : null}
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
      {children}
    </View>
  );
}

/** A short line of state inside a sheet (loading, error with retry). */
export function SheetStatus({ text, retry, retryLabel, busy = false }: { readonly text: string; readonly retry?: () => void; readonly retryLabel?: string; readonly busy?: boolean }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  return (
    <View role={retry ? "alert" : "status"} aria-busy={busy || undefined} style={{ gap: spacing[2] }}>
      <Text style={styles.muted}>{text}</Text>
      {retry && retryLabel ? (
        <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: TOUCH, alignSelf: "flex-start", justifyContent: "center", paddingHorizontal: spacing[4], borderRadius: radius.control, borderWidth: 1, borderColor: palette.fieldBorder }}>
          <Text style={[styles.body, { fontWeight: "600" }]}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A selectable card or chip: a clear border and a check when chosen, never colour alone. */
export function chosenStyle(chosen: boolean, palette: ReturnType<typeof useColors>) {
  return { borderWidth: chosen ? 2 : 1, borderColor: chosen ? palette.text : palette.fieldBorder, backgroundColor: palette.surface } as const;
}

export const smallText = { fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm } as const;

type Load<T> = { readonly state: "loading" | "error" } | { readonly state: "ready"; readonly items: readonly T[] };

/** Loads a list from an editor source once: loading, error with retry and ready are three distinct states, never a silent absence. */
export function useSourceList<T>(source: { readonly list: () => Promise<readonly T[]> }): readonly [Load<T>, () => void] {
  const [load, setLoad] = useState<Load<T>>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setLoad({ state: "loading" });
    source.list().then((items) => { if (live) setLoad({ state: "ready", items }); }, () => { if (live) setLoad({ state: "error" }); });
    return () => { live = false; };
  }, [source, attempt]);
  return [load, useCallback(() => setAttempt((count) => count + 1), [])];
}
