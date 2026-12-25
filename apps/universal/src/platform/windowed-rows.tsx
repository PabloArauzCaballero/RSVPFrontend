import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Dimensions, Platform, View } from "react-native";
import { useScreenActive } from "@rsvp/query-hooks";
import { Stagger } from "@rsvp/ui";
import { onScrollTick } from "./scroll-ticks";

/** Up to this many rows everything is drawn: windowing a short list costs more than it saves. */
export const WINDOW_FROM = 30;
const CHUNK = 10;
/** How far beyond the screen, in screens, a chunk is drawn: a fast flick finds the rows ready. */
const AHEAD = 1.5;

interface Box { readonly top: number; readonly height: number }
/**
 * AN-3 · a screen the stack put away has no box: everything measures 0 at 0, which reads as «at the top of the screen», and a long list drew
 * itself whole (and asked for every picture) the moment the person left it.
 */
const isPutAway = (node: HTMLElement): boolean => typeof node.checkVisibility === "function" && !node.checkVisibility();
/** Where the element is on the screen now, whatever scrolls it. */
function measure(node: View | null, done: (box: Box) => void): void {
  if (!node) return;
  if (Platform.OS === "web") { if (isPutAway(node as unknown as HTMLElement)) return; const rect = (node as unknown as HTMLElement).getBoundingClientRect(); done({ top: rect.top, height: rect.height }); return; }
  node.measureInWindow((_x, y, _width, height) => done({ top: y, height: height ?? 0 }));
}
const isNear = ({ top, height }: Box, ahead: number): boolean => { const screen = Dimensions.get("window").height; return top + height >= -screen * ahead && top <= screen * (1 + ahead); };
/** The rows somebody is typing in or has the keyboard focus on are never taken away. */
const holdsFocus = (node: View | null): boolean => Platform.OS === "web" && Boolean(node && document.activeElement && (node as unknown as HTMLElement).contains(document.activeElement));

function useOnScreen(onBox: (box: Box, node: View | null) => void): { readonly ref: React.RefObject<View | null>; readonly check: () => void } {
  const ref = useRef<View>(null);
  const latest = useRef(onBox);
  latest.current = onBox;
  const active = useScreenActive();
  const inFront = useRef(active);
  inFront.current = active;
  // Asked again when the answer arrives: on a phone the measure takes a turn, and the screen may have been left meanwhile.
  const check = useCallback(() => { if (inFront.current) measure(ref.current, (box) => { if (inFront.current) latest.current(box, ref.current); }); }, []);
  useEffect(() => onScrollTick(check), [check]);
  // Every render too: a form that opens or a page that arrives above moves this one without any scroll.
  useEffect(check);
  return { ref, check };
}

/** A stretch of rows: drawn while it is near the screen, an empty box of the same height when it is not, so nothing jumps. */
function Chunk({ estimate, initial, children }: { readonly estimate: number; readonly initial: boolean; readonly children: () => ReactNode }): ReactNode {
  const [drawn, setDrawn] = useState(initial);
  const height = useRef(estimate);
  const { ref, check } = useOnScreen((box, node) => {
    const near = isNear(box, AHEAD);
    if (near === drawn || (!near && holdsFocus(node))) return;
    if (!near) height.current = box.height;
    setDrawn(near);
  });
  return <View ref={ref} onLayout={check} testID={drawn ? "rows-drawn" : "rows-waiting"} style={drawn ? undefined : { height: height.current }}>{drawn ? children() : null}</View>;
}

export interface WindowedRowsProps<T> {
  readonly items: readonly T[];
  readonly renderRow: (item: T, index: number) => ReactNode;
  readonly keyOf: (item: T) => string;
  /** The usual height of a row: only the first guess, each stretch remembers its own once drawn. */
  readonly rowHeight: number;
  /** No entrance: the person is filtering or searching, and rows that keep entering under their eyes would be noise. */
  readonly still?: boolean;
}

/**
 * A long list inside a page that already scrolls (header, filters and forms around it), where a `FlatList` cannot go: with more than `WINDOW_FROM` rows
 * only the stretches near the screen are mounted. A short list is drawn whole, with its usual entrance.
 */
export function WindowedRows<T>({ items, renderRow, keyOf, rowHeight, still = false }: WindowedRowsProps<T>): ReactNode {
  if (items.length <= WINDOW_FROM) return still ? <>{items.map(renderRow)}</> : <Stagger>{items.map(renderRow)}</Stagger>;
  const chunks = Array.from({ length: Math.ceil(items.length / CHUNK) }, (_unused, index) => items.slice(index * CHUNK, (index + 1) * CHUNK));
  return <>{chunks.map((rows, index) => <Chunk key={index} initial={index === 0} estimate={rows.length * rowHeight}>{() => rows.map((item, place) => <View key={keyOf(item)}>{renderRow(item, index * CHUNK + place)}</View>)}</Chunk>)}</>;
}

/** Calls `onNear` once each time the end of a list comes near the screen (the next page of a catalog). */
export function NearEnd({ onNear, enabled }: { readonly onNear: () => void; readonly enabled: boolean }): ReactNode {
  const { ref, check } = useOnScreen((box) => { if (enabled && isNear(box, 1)) onNear(); });
  return <View ref={ref} onLayout={check} />;
}
