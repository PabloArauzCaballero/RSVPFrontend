import { archCard, badge, check, circle, ellipse, gift, poly, rect, stage, type Shape } from './illustration-kit';
import type { IllustrationGroup } from './illustrations';

/**
 * C2 · drawings for the screens of the guest, the provider and the administrator, and for the public site (directory, legal
 * pages). Same grammar as the original set (`illustrations.ts`): a stone disc, a flat contact shadow, the object as a filled
 * ink figure and ONE piece in the pastel of its group. No new colour, no yellow (the host group's pastel is never used here),
 * no text inside a drawing, no face. One drawing per screen, at its header or its empty state (`ScreenArt`, `EmptyState`).
 */
export type GuestSetName =
  // Guest: answering and the gift list
  | 'rsvpAnswer' | 'giftList'
  // Provider portal: offers, quotes, delivery, service area, documents, numbers, sign-up, and the public directory
  | 'productBox' | 'quoteNote' | 'deliveryTruck' | 'routeMap' | 'documentStack' | 'growthChart' | 'openSign' | 'vendorMarket'
  // Administration
  | 'adminPanel' | 'peopleGroup' | 'orgBuilding' | 'tagPair' | 'shapesGrid' | 'cardFan' | 'globePin' | 'flagReport' | 'shieldCheck' | 'gaugeDial'
  // Public pages: privacy and terms
  | 'legalDoc';

export const GUEST_SET_GROUPS: Record<GuestSetName, IllustrationGroup> = {
  rsvpAnswer: 'guest', giftList: 'guest',
  productBox: 'provider', quoteNote: 'provider', deliveryTruck: 'provider', routeMap: 'provider', documentStack: 'provider', growthChart: 'provider', openSign: 'provider', vendorMarket: 'provider',
  adminPanel: 'admin', peopleGroup: 'admin', orgBuilding: 'admin', tagPair: 'admin', shapesGrid: 'admin', cardFan: 'admin', globePin: 'admin', flagReport: 'admin', shieldCheck: 'admin', gaugeDial: 'admin',
  legalDoc: 'system'
};

/** The pin of a map: a halo in the ground colour, the pastel drop and its ink centre. */
const pin = (cx: number, top: number): Shape[] => [
  { layer: 'knockFill', d: `M${cx} ${top}C${cx - 9} ${top} ${cx - 16} ${top + 7} ${cx - 16} ${top + 16}C${cx - 16} ${top + 27} ${cx} ${top + 42} ${cx} ${top + 42}C${cx} ${top + 42} ${cx + 16} ${top + 27} ${cx + 16} ${top + 16}C${cx + 16} ${top + 7} ${cx + 9} ${top} ${cx} ${top}Z` },
  { layer: 'soft', d: `M${cx} ${top + 3}C${cx - 7} ${top + 3} ${cx - 13} ${top + 9} ${cx - 13} ${top + 16}C${cx - 13} ${top + 25} ${cx} ${top + 38} ${cx} ${top + 38}C${cx} ${top + 38} ${cx + 13} ${top + 25} ${cx + 13} ${top + 16}C${cx + 13} ${top + 9} ${cx + 7} ${top + 3} ${cx} ${top + 3}Z` },
  { layer: 'solid', d: circle(cx, top + 16, 5) }
];
/** A scalloped awning from `x` to `x + 14·count`, its bottom edge at `y + 12`. */
const awning = (x: number, y: number, count: number, r = 7): string =>
  `M${x} ${y}H${x + 2 * r * count}V${y + 12}${Array.from({ length: count }, () => `a${r} ${r} 0 0 1 ${-2 * r} 0`).join('')}Z`;

export const GUEST_SET: Record<GuestSetName, readonly Shape[]> = {
  // ---- Guest -----------------------------------------------------------------------------------------------------
  /** The reply card: one option still open, the chosen one ticked on its pastel dot. */
  rsvpAnswer: [
    ...stage(30),
    { layer: 'solid', d: rect(28, 22, 64, 76, 10) },
    { layer: 'knock', w: 3, d: `${circle(44, 44, 6)}M58 44H76M58 72H76` },
    { layer: 'knockFill', d: circle(44, 72, 9.5) },
    { layer: 'soft', d: circle(44, 72, 7) },
    { layer: 'line', w: 2.5, d: check(44, 72, 0.55) }
  ],
  /** The gift list: a gift with its pastel ribbon in front of the list card, waiting in stone. */
  giftList: [
    ...stage(38),
    { layer: 'stone', d: rect(62, 18, 38, 56, 7) },
    { layer: 'knock', w: 3, d: 'M70 30H92M70 40H88M70 50H84' },
    ...gift(-14)
  ],

  // ---- Provider --------------------------------------------------------------------------------------------------
  /** The offers: an open box with its flaps in stone and a pastel price tag on its front. */
  productBox: [
    ...stage(34),
    { layer: 'stone', d: poly([[26, 54], [14, 40], [44, 40], [50, 54]], true) + poly([[86, 54], [98, 40], [68, 40], [62, 54]], true) },
    { layer: 'solid', d: rect(26, 54, 60, 44, 6) },
    { layer: 'soft', d: poly([[44, 70], [64, 70], [72, 79], [64, 88], [44, 88]], true) },
    { layer: 'knockFill', d: circle(51, 79, 2.6) }
  ],
  /** A quote: the receipt with its torn edge and the pastel coin of the price. */
  quoteNote: [
    ...stage(30),
    { layer: 'solid', d: 'M38 20H80a6 6 0 0 1 6 6V96L81 91L76 96L71 91L66 96L61 91L56 96L51 91L46 96L41 91L36 96L32 92V26a6 6 0 0 1 6-6Z' },
    { layer: 'knock', w: 3, d: 'M42 36H76M42 48H70M42 60H62' },
    { layer: 'knockFill', d: circle(84, 78, 15) },
    { layer: 'soft', d: circle(84, 78, 12) },
    { layer: 'line', w: 2.5, d: circle(84, 78, 6) }
  ],
  /** Delivery: a small van with the tick on its side and the pastel window of its cab. */
  deliveryTruck: [
    ...stage(38),
    { layer: 'solid', d: rect(16, 40, 56, 44, 6) + 'M74 54H92L104 68V84H74Z' },
    { layer: 'knock', w: 4, d: check(44, 62, 1.3) },
    { layer: 'soft', d: poly([[78, 58], [90, 58], [98, 68], [78, 68]], true) },
    { layer: 'knockFill', d: circle(34, 86, 10) + circle(88, 86, 10) },
    { layer: 'solid', d: circle(34, 86, 7) + circle(88, 86, 7) }
  ],
  /** Where the provider works: a folded map, the route from a dot to the pastel pin. */
  routeMap: [
    ...stage(34),
    { layer: 'solid', d: 'M18 46L44 38L76 50L102 42V86L76 94L44 82L18 90Z' },
    { layer: 'knock', w: 3, d: 'M28 76C38 58 56 76 72 60' },
    { layer: 'knockFill', d: circle(28, 76, 4.5) },
    ...pin(78, 16)
  ],
  /** Documents: a folder with a sheet in stone peeking out and the pastel badge of a checked file. */
  documentStack: [
    ...stage(34),
    { layer: 'stone', d: rect(36, 18, 46, 52, 6) },
    { layer: 'knock', w: 3, d: 'M44 30H72M44 40H66' },
    { layer: 'solid', d: 'M20 46a6 6 0 0 1 6-6H46L54 48H94a6 6 0 0 1 6 6V92a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6Z' },
    ...badge(84, 84, 11)
  ],
  /** The numbers: two ink bars and the tallest one in pastel, on their base line. */
  growthChart: [
    ...stage(34),
    { layer: 'line', w: 4, d: 'M20 94H100' },
    { layer: 'solid', d: rect(28, 62, 16, 28, 4) + rect(52, 46, 16, 44, 4) },
    { layer: 'soft', d: rect(76, 26, 16, 64, 4) }
  ],
  /** Sign-up: the «open» board hanging from its pastel nail, the tick on it. */
  openSign: [
    ...stage(30),
    { layer: 'line', w: 3, d: 'M60 22L34 50M60 22L86 50' },
    { layer: 'solid', d: rect(24, 48, 72, 40, 9) },
    { layer: 'knock', w: 5, d: check(60, 68, 1.6) },
    { layer: 'knockFill', d: circle(60, 22, 8) },
    { layer: 'soft', d: circle(60, 22, 5.5) }
  ],
  /** The directory: two stalls side by side, the one in front under its pastel awning. */
  vendorMarket: [
    ...stage(40),
    { layer: 'stone', d: awning(62, 30, 4, 5) + rect(64, 46, 36, 52, 5) },
    { layer: 'line', w: 4, d: 'M22 48V64M70 48V64' },
    { layer: 'solid', d: rect(18, 62, 56, 36, 6) },
    { layer: 'knock', w: 4, d: check(46, 80, 1.3) },
    { layer: 'soft', d: awning(18, 36, 4) }
  ],

  // ---- Administration --------------------------------------------------------------------------------------------
  /** The panel: four tiles, the one that is done in pastel with its tick. */
  adminPanel: [
    ...stage(30),
    { layer: 'solid', d: rect(26, 22, 30, 30, 7) + rect(64, 22, 30, 30, 7) + rect(26, 60, 30, 30, 7) },
    { layer: 'knock', w: 3, d: 'M33 37H49M71 37H87M33 75H45' },
    { layer: 'soft', d: rect(64, 60, 30, 30, 7) },
    { layer: 'line', w: 3, d: check(79, 75, 0.9) }
  ],
  /** People: three shapes without faces, the one in front wearing its pastel name tag. */
  peopleGroup: [
    ...stage(38),
    { layer: 'stone', d: `${circle(32, 44, 10)}M14 92C14 72 22 62 32 62C42 62 50 72 50 92Z${circle(88, 44, 10)}M70 92C70 72 78 62 88 62C98 62 106 72 106 92Z` },
    { layer: 'solid', d: `${circle(60, 38, 13)}M36 98C36 72 46 60 60 60C74 60 84 72 84 98Z` },
    { layer: 'soft', d: rect(49, 74, 22, 9, 4.5) }
  ],
  /** Organisations: a building with its windows knocked out and the pastel door. */
  orgBuilding: [
    ...stage(36),
    { layer: 'stone', d: rect(72, 46, 30, 52, 5) },
    { layer: 'solid', d: rect(22, 26, 54, 72, 6) },
    { layer: 'knockFill', d: rect(32, 38, 10, 10, 2) + rect(56, 38, 10, 10, 2) + rect(32, 58, 10, 10, 2) + rect(56, 58, 10, 10, 2) },
    { layer: 'soft', d: 'M42 98V85a7 7 0 0 1 14 0V98Z' }
  ],
  /** Categories: two tags, the one behind in pastel. */
  tagPair: [
    ...stage(32),
    { layer: 'soft', d: poly([[40, 20], [72, 20], [104, 52], [74, 82], [40, 48]], true) },
    { layer: 'knockFill', d: circle(52, 32, 4) },
    { layer: 'solid', d: poly([[22, 34], [54, 34], [88, 68], [58, 98], [22, 64]], true) },
    { layer: 'knockFill', d: circle(34, 46, 5) }
  ],
  /** Kinds of event: four plain shapes, the arch of the invitation in pastel. */
  shapesGrid: [
    ...stage(30),
    { layer: 'solid', d: circle(40, 38, 14) + rect(64, 24, 28, 28, 6) + poly([[40, 62], [56, 90], [24, 90]], true) },
    { layer: 'soft', d: archCard(64, 60, 28, 32, 6) }
  ],
  /** Templates: a design in stone behind, the one in front in ink and the pastel plus of a new one. */
  cardFan: [
    ...stage(34),
    { layer: 'stone', d: archCard(56, 16, 40, 62, 10) },
    { layer: 'solid', d: archCard(24, 28, 46, 70, 10) },
    { layer: 'knock', w: 3, d: `${circle(47, 56, 6)}M36 74H58M40 84H54` },
    { layer: 'knockFill', d: circle(88, 80, 13) },
    { layer: 'soft', d: circle(88, 80, 10) },
    { layer: 'line', w: 2.5, d: 'M88 75V85M83 80H93' }
  ],
  /** Geography: the globe with its lines knocked out and the pastel pin of a city. */
  globePin: [
    ...stage(30),
    { layer: 'solid', d: circle(54, 60, 32) },
    { layer: 'knock', w: 3, d: `${ellipse(54, 60, 14, 32)}M22 60H86M27 44H81M27 76H81` },
    ...pin(84, 12)
  ],
  /** Reports: a flag on its pole, the cloth in pastel. */
  flagReport: [
    ...stage(26),
    { layer: 'line', w: 5, d: 'M38 22V94' },
    { layer: 'solid', d: rect(26, 92, 24, 7, 3.5) },
    { layer: 'soft', d: 'M40 24H90L80 40L90 56H40Z' }
  ],
  /** Moderation: the shield with the tick, half of it in pastel. */
  shieldCheck: [
    ...stage(28),
    { layer: 'solid', d: 'M60 18L90 28V56C90 76 76 90 60 98C44 90 30 76 30 56V28Z' },
    { layer: 'soft', d: 'M60 18L30 28V56C30 76 44 90 60 98Z' },
    { layer: 'knock', w: 6, d: check(60, 56, 1.7) }
  ],
  /** Operation: a dial whose needle rests short of the pastel zone. */
  gaugeDial: [
    ...stage(34),
    { layer: 'solid', d: 'M20 80A40 40 0 0 1 100 80V86a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6Z' },
    { layer: 'soft', d: 'M76 52.29A32 32 0 0 1 92 80H80A20 20 0 0 0 70 62.68Z' },
    { layer: 'knock', w: 4, d: 'M60 80L44 58' },
    { layer: 'knockFill', d: circle(60, 80, 5) }
  ],

  // ---- Public pages ----------------------------------------------------------------------------------------------
  /** Privacy and terms: a page with its folded corner in stone, three lines and the pastel seal. */
  legalDoc: [
    ...stage(30),
    { layer: 'solid', d: 'M36 20H70L90 40V92a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6Z' },
    { layer: 'stone', d: 'M70 20V34a6 6 0 0 0 6 6H90Z' },
    { layer: 'knock', w: 3, d: 'M40 52H76M40 62H76M40 72H62' },
    ...badge(82, 86, 11)
  ]
};
