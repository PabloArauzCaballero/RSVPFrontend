/**
 * The drawing kit of DOne's illustrations: the layers, the geometry helpers on the 120-unit grid and the staging of the scene
 * (stone disc, contact shadow, seal, badge) shared by every set. `illustrations.ts` (the original set and the index) and each
 * set in its own file (`illustrations-guest.ts`, …) draw with these pieces, so a new set never imports the index and the index
 * can merge every set without an import cycle.
 */
/** `knockFill` is a small filled detail in the ground colour of its seal (the glyph inside a solid disc). */
export type Layer = 'ground' | 'shadow' | 'stone' | 'soft' | 'line' | 'solid' | 'knock' | 'knockFill' | 'accent' | 'accentFill' | 'spark';
/** `w` overrides the stroke width (small glyphs inside seals); `o` is the opacity (patterns). */
export interface Shape { readonly d: string; readonly layer: Layer; readonly w?: number; readonly o?: number }

export const n = (value: number): string => String(Math.round(value * 100) / 100);
export const circle = (cx: number, cy: number, r: number): string => `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
export const ellipse = (cx: number, cy: number, rx: number, ry: number): string => `M${n(cx - rx)} ${n(cy)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0Z`;
export const rect = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${n(x + r)} ${n(y)}H${n(x + w - r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r)}V${n(y + h - r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}H${n(x + r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}V${n(y + r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}Z`;
export type Pt = readonly [number, number];
export const poly = (points: readonly Pt[], close = false): string => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${close ? 'Z' : ''}`;
/** The D of the symbol: rounded left corners, a half circle on the right. 0.86 : 1 like the logo. */
export const dShape = (x: number, y: number, h: number): string => {
  const w = 0.86 * h; const r = 0.1 * h; const s = h / 2;
  return `M${n(x + r)} ${n(y)}H${n(x + w - s)}a${n(s)} ${n(s)} 0 0 1 0 ${n(h)}H${n(x + r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}V${n(y + r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}Z`;
};
/** A card with an arched top (door, window, invitation). */
export const archCard = (x: number, y: number, w: number, h: number, r = 12): string =>
  `M${n(x)} ${n(y + h - r)}V${n(y + w / 2)}a${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(w)} 0V${n(y + h - r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}H${n(x + r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}Z`;
/** The tick of the symbol, centred on (cx, cy); `k` scales it (the seal uses 15/15 = 1). */
export const check = (cx: number, cy: number, k: number): string => poly([[cx - 7 * k, cy], [cx - 2 * k, cy + 5 * k], [cx + 7 * k, cy - 6 * k]]);
/** A pill whose axis runs from (x1, y1) to (x2, y2): the rounded link of a chain. */
export const capsule = (x1: number, y1: number, x2: number, y2: number, r: number): string => {
  const len = Math.hypot(x2 - x1, y2 - y1); const nx = ((y2 - y1) / len) * r; const ny = (-(x2 - x1) / len) * r;
  return `M${n(x1 + nx)} ${n(y1 + ny)}L${n(x2 + nx)} ${n(y2 + ny)}A${n(r)} ${n(r)} 0 0 1 ${n(x2 - nx)} ${n(y2 - ny)}L${n(x1 - nx)} ${n(y1 - ny)}A${n(r)} ${n(r)} 0 0 1 ${n(x1 + nx)} ${n(y1 + ny)}Z`;
};
export const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const quad = (a: Pt, b: Pt, c: Pt, t: number): Pt => lerp(lerp(a, b, t), lerp(b, c, t), t);

/**
 * Every drawing is staged the same way (the grammar of the scene): a stone disc behind (`ground`), a flat contact shadow
 * under the object (`shadow`), the object as a filled ink figure (`solid`, details knocked out in the ground colour,
 * secondary pieces in `stone`) and ONE accent piece in the group pastel (`soft`). One idea per drawing; no outlines around
 * the figure, no gradients, no blur.
 */
export const stage = (shadowRx = 32, shadowY = 99): Shape[] => [
  { layer: 'ground', d: circle(60, 56, 46) },
  { layer: 'shadow', d: ellipse(60, shadowY, shadowRx, 5) }
];
/** A solid disc with the tick knocked out (the seal of the symbol), with a ground-coloured halo so it reads over the figure. */
export const seal = (cx: number, cy: number, r: number): Shape[] => [
  { layer: 'knockFill', d: circle(cx, cy, r + 3) },
  { layer: 'solid', d: circle(cx, cy, r) },
  { layer: 'knock', w: 3.5, d: check(cx, cy, r / 15) }
];
/** The pastel badge with an ink tick: the accent of the "done" drawings. */
export const badge = (cx: number, cy: number, r: number): Shape[] => [
  { layer: 'knockFill', d: circle(cx, cy, r + 3) },
  { layer: 'soft', d: circle(cx, cy, r) },
  { layer: 'line', w: 3, d: check(cx, cy, r / 14) }
];
/** The bow of the gift, moved `dx` to the side. */
export const bow = (dx: number): string => {
  const x = (value: number): string => n(value + dx);
  return `M${x(60)} 44C${x(52)} 26 ${x(36)} 30 ${x(42)} 40C${x(45)} 44 ${x(52)} 44 ${x(60)} 44ZM${x(60)} 44C${x(68)} 26 ${x(84)} 30 ${x(78)} 40C${x(75)} 44 ${x(68)} 44 ${x(60)} 44Z`;
};
/** The gift: an ink box and lid, the ribbon and bow are the pastel light. */
export const gift = (dx: number): Shape[] => [
  { layer: 'solid', d: rect(30 + dx, 56, 60, 42, 8) },
  { layer: 'solid', d: rect(26 + dx, 44, 68, 14, 6) },
  { layer: 'knock', w: 2.5, d: `M${30 + dx} 58H${90 + dx}` },
  { layer: 'soft', d: rect(55 + dx, 44, 10, 54, 2) + bow(dx) },
  { layer: 'line', w: 2.5, d: bow(dx) }
];
export const TAG = poly([[30, 30], [62, 30], [96, 64], [64, 96], [30, 62]], true);
/** The calendar body shared by `calendar` and `freeAgenda`. */
export const calendarBody: Shape[] = [
  { layer: 'solid', d: rect(28, 34, 64, 62, 10) },
  { layer: 'line', w: 5, d: 'M44 26V40M76 26V40' },
  { layer: 'knock', w: 3, d: 'M28 50H92' },
  { layer: 'knockFill', d: [[40, 62], [52, 62], [64, 62], [76, 62], [40, 78], [52, 78]].map(([x, y]) => circle(x!, y!, 3.2)).join('') }
];
export const D = { x: 32, y: 26, h: 68 };
export const dTick = (x: number, y: number, h: number, w = 6): Shape => ({ layer: 'knock', w, d: check(x + 0.43 * h, y + 0.5 * h, h / 28) });
/** Magnifier: an ink ring with a pastel glass and a handle. */
export const lens: Shape[] = [
  { layer: 'solid', d: capsule(68, 68, 88, 88, 6.5) },
  { layer: 'solid', d: circle(52, 52, 26) },
  { layer: 'soft', d: circle(52, 52, 18) }
];
