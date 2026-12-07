import type { IllustrationGroup, Shape } from './illustrations';

/**
 * Host scenes (C1, pedido de Pablo del 7-12: «dibujitos minimalistas en la mayoría de pantallas»). One drawing per host
 * screen, shown by `Screen art` beside the warm line under the title (`ScreenArt`), or as the screen's empty state.
 *
 * Same construction as every illustration of `illustrations.ts`: the stone disc and the flat contact shadow (`stage`), the
 * object as a filled ink figure (knocked-out details, secondary pieces in stone) and ONE pastel piece. No text, no faces,
 * no gradients.
 *
 * Colour: Pablo forbids yellow (decision of 2026-11-21), and the `host` group's pastel is yellow. So, as the sign-up drawings
 * already do (MV-D4), each host scene sits in a group whose pastel is not yellow: `guest` (blue) for the people and the
 * celebration itself, `provider` (green) for messages, gifts and vendors. No colour is added: both are `tones` of DOne.
 */
export type HostIllustrationName =
  | 'hostHome' | 'hostGuests' | 'hostGuestCard' | 'hostMessages' | 'hostGifts' | 'hostVendors' | 'hostChecklist' | 'hostSettings' | 'hostAccount';

export const HOST_ILLUSTRATION_GROUPS: Record<HostIllustrationName, Exclude<IllustrationGroup, 'host'>> = {
  hostHome: 'guest', hostGuests: 'guest', hostGuestCard: 'guest', hostChecklist: 'guest', hostSettings: 'guest', hostAccount: 'guest',
  hostMessages: 'provider', hostGifts: 'provider', hostVendors: 'provider'
};

/** The drawing helpers of `illustrations.ts`, handed in so this file never imports it at run time (no import cycle). */
export interface SceneKit {
  readonly stage: (shadowRx?: number, shadowY?: number) => Shape[];
  readonly badge: (cx: number, cy: number, r: number) => Shape[];
  readonly circle: (cx: number, cy: number, r: number) => string;
  readonly rect: (x: number, y: number, w: number, h: number, r: number) => string;
  readonly archCard: (x: number, y: number, w: number, h: number, r?: number) => string;
  readonly check: (cx: number, cy: number, k: number) => string;
}

/** The scalloped awning of a stall, from (x, y) `w` wide, `n` scallops; the same outline as `welcomeProvider`. */
const awning = (x: number, y: number, w: number, drop: number, n: number): string => {
  const r = (w + 12) / n / 2;
  return `M${x} ${y}H${x + w}L${x + w + 6} ${y + drop}${`a${r} ${r} 0 0 1-${2 * r} 0`.repeat(n)}Z`;
};

export function drawHostIllustrations({ stage, badge, circle, rect, archCard, check }: SceneKit): Record<HostIllustrationName, readonly Shape[]> {
  return {
    /** Inicio: the party cake, the ink tier below, the pastel tier on top and one candle. */
    hostHome: [
      ...stage(36),
      { layer: 'solid', d: rect(24, 66, 72, 32, 8) },
      { layer: 'knock', w: 3, d: 'M24 77c6 6 12 6 18 0s12-6 18 0s12 6 18 0s12-6 18 0' },
      { layer: 'soft', d: rect(36, 44, 48, 24, 7) },
      { layer: 'line', w: 4, d: 'M60 43V32' },
      { layer: 'solid', d: 'M60 16C65 22 66 26 63 29C61 31 59 31 57 29C54 26 55 22 60 16Z' }
    ],
    /** The guest list: two place cards, the front one in ink with its pastel seal. */
    hostGuests: [
      ...stage(36),
      { layer: 'stone', d: rect(58, 30, 40, 48, 7) },
      { layer: 'solid', d: rect(22, 44, 52, 54, 8) },
      { layer: 'knock', w: 3, d: 'M32 74H64M36 84H58' },
      { layer: 'knockFill', d: circle(48, 58, 11) },
      { layer: 'soft', d: circle(48, 58, 8) }
    ],
    /** One guest: their chair, with the pastel cushion of the place kept for them. */
    hostGuestCard: [
      ...stage(30),
      { layer: 'solid', d: rect(40, 18, 40, 46, 10) },
      { layer: 'knock', w: 3, d: 'M50 32H70M50 44H70' },
      { layer: 'solid', d: rect(38, 70, 7, 28, 3) + rect(75, 70, 7, 28, 3) },
      { layer: 'soft', d: rect(32, 58, 56, 14, 7) }
    ],
    /** «Mis mensajes»: the ink message with its three dots and the pastel reply behind it. */
    hostMessages: [
      ...stage(),
      { layer: 'soft', d: `${rect(54, 22, 48, 32, 12)}M86 50L98 66L74 52Z` },
      { layer: 'solid', d: rect(18, 44, 62, 42, 14) },
      { layer: 'solid', d: 'M30 80L26 98L50 84Z' },
      { layer: 'knockFill', d: circle(36, 65, 4) + circle(49, 65, 4) + circle(62, 65, 4) }
    ],
    /** Host gifts: two boxes, the front one in ink with the pastel ribbon and bow. */
    hostGifts: [
      ...stage(38),
      { layer: 'stone', d: rect(62, 42, 36, 56, 7) + rect(58, 32, 44, 12, 5) },
      { layer: 'solid', d: rect(20, 60, 52, 38, 7) },
      { layer: 'solid', d: rect(16, 48, 60, 14, 5) },
      { layer: 'knock', w: 2.5, d: 'M20 62H72' },
      { layer: 'soft', d: `${rect(41, 48, 10, 50, 2)}M46 48C38 28 20 32 28 43C32 48 40 48 46 48ZM46 48C54 28 72 32 64 43C60 48 52 48 46 48Z` }
    ],
    /** Vendors for my event: a shop front with its arched door and the pastel awning. */
    hostVendors: [
      ...stage(36),
      { layer: 'solid', d: rect(26, 44, 68, 54, 6) },
      { layer: 'knockFill', d: archCard(50, 62, 20, 36, 3) + rect(32, 58, 12, 14, 3) + rect(76, 58, 12, 14, 3) },
      { layer: 'soft', d: awning(24, 26, 72, 18, 6) },
      { layer: 'line', w: 2.5, d: 'M46 26L43 44M60 26V44M74 26L77 44' }
    ],
    /** Publish checklist: the clipboard with two items ticked, one to go, and the pastel badge of "ready". */
    hostChecklist: [
      ...stage(30),
      { layer: 'solid', d: rect(26, 22, 60, 76, 8) },
      { layer: 'stone', d: rect(42, 15, 28, 13, 4) },
      { layer: 'knock', w: 3, d: `${check(38, 44, 0.55)}M48 44H74${check(38, 60, 0.55)}M48 60H74M48 76H64` },
      { layer: 'knock', w: 2.5, d: circle(38, 76, 3.5) },
      ...badge(86, 84, 13)
    ],
    /** Celebration settings: a panel of three sliders, two stone knobs and the pastel one being moved. */
    hostSettings: [
      ...stage(34),
      { layer: 'solid', d: rect(22, 26, 76, 68, 10) },
      { layer: 'knock', w: 3, d: 'M34 44H86M34 60H86M34 76H86' },
      { layer: 'stone', d: circle(48, 44, 6) + circle(74, 76, 6) },
      { layer: 'knockFill', d: circle(64, 60, 10) },
      { layer: 'soft', d: circle(64, 60, 7) }
    ],
    /** Account: the badge on its clip, two lines and the pastel spot of the photo (no face). */
    hostAccount: [
      ...stage(),
      { layer: 'stone', d: rect(52, 22, 16, 18, 4) },
      { layer: 'solid', d: rect(20, 34, 80, 60, 10) },
      { layer: 'knock', w: 3, d: 'M66 56H88M66 68H82M30 84H90' },
      { layer: 'knockFill', d: circle(44, 62, 13) },
      { layer: 'soft', d: circle(44, 62, 10) }
    ]
  };
}
