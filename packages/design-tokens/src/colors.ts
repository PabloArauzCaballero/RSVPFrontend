/**
 * DOne palette, minimalist system (skill `minimalist-ui`): warm monochrome with scarce, washed-out pastels.
 * Colour carries meaning only (a reply state, an error, a notice); everything else is ink on bone.
 * `fieldBorder` is the outline of inputs (3:1 against the surface, WCAG 1.4.11); `border` is only for decorative dividers.
 * Verified pair by pair in `contrast.test.ts`.
 */
export const colors = {
  light: {
    canvas: '#FFFFFF', surface: '#FFFFFF', surfaceMuted: '#F7F7F8',
    text: '#0B0B0C', textMuted: '#6B6B70', primary: '#0B0B0C',
    onPrimary: '#FFFFFF', primaryMuted: '#EFEFF1', border: '#E8E8EA', fieldBorder: '#85858B',
    accent: '#FBF3DB', onAccent: '#5E4000', accentMuted: '#F6EBC8',
    danger: '#9F2F2D', onDanger: '#FFFFFF', success: '#346538', warning: '#7A5200',
    dangerBg: '#FDEBEC', successBg: '#EDF3EC', scrim: 'rgba(17,17,17,0.5)'
  },
  dark: {
    canvas: '#0A0A0B', surface: '#111113', surfaceMuted: '#17171A',
    text: '#F4F4F5', textMuted: '#9C9CA5', primary: '#F4F4F5',
    onPrimary: '#0A0A0B', primaryMuted: '#1F1F23', border: '#25252A', fieldBorder: '#7C7C85',
    accent: '#E6C66B', onAccent: '#2A2000', accentMuted: '#3A3012',
    danger: '#F2B8B5', onDanger: '#3A0B0A', success: '#9ED6A3', warning: '#E6C66B',
    dangerBg: '#3A1D1D', successBg: '#1B2E1F', scrim: 'rgba(0,0,0,0.7)'
  }
} as const;

/** The two anchor neutrals, for the few places that need them outside a scheme (the app icon, print, e-mail). */
export const ink = '#0B0B0C';
export const bone = '#FFFFFF';

/**
 * Washed-out pastel pairs (background + the readable text that goes on it) for tags, status pills and icon grounds.
 * The only place hue appears besides danger/success text.
 */
export const tones = {
  light: {
    red: { bg: '#FDEBEC', fg: '#9F2F2D' },
    blue: { bg: '#E1F3FE', fg: '#1F6C9F' },
    green: { bg: '#EDF3EC', fg: '#346538' },
    yellow: { bg: '#FBF3DB', fg: '#7A5200' },
    gray: { bg: '#F1EFEA', fg: '#5F5E5A' }
  },
  dark: {
    red: { bg: '#3A1D1D', fg: '#F7C9C6' },
    blue: { bg: '#14293A', fg: '#A9D4F0' },
    green: { bg: '#1B2E1F', fg: '#BFE3C3' },
    yellow: { bg: '#3A3012', fg: '#F0D88A' },
    gray: { bg: '#1B1B1F', fg: '#9C9CA5' }
  }
} as const;

/**
 * RSVP status pills per scheme. The word always carries the state; the dot repeats it and is never the only cue.
 */
export const chips = {
  light: {
    yes: { bg: tones.light.green.bg, fg: tones.light.green.fg, dot: '#346538' },
    maybe: { bg: tones.light.yellow.bg, fg: tones.light.yellow.fg, dot: '#956400' },
    wait: { bg: tones.light.gray.bg, fg: tones.light.gray.fg, dot: '#A3A29D', border: '#EAEAEA' },
    no: { bg: tones.light.red.bg, fg: tones.light.red.fg, dot: '#9F2F2D' }
  },
  dark: {
    yes: { bg: tones.dark.green.bg, fg: tones.dark.green.fg, dot: '#9ED6A3' },
    maybe: { bg: tones.dark.yellow.bg, fg: tones.dark.yellow.fg, dot: '#E6C66B' },
    wait: { bg: tones.dark.gray.bg, fg: tones.dark.gray.fg, dot: '#7C7C85', border: '#25252A' },
    no: { bg: tones.dark.red.bg, fg: tones.dark.red.fg, dot: '#F2B8B5' }
  }
} as const;

/**
 * Avatar grounds: calm neutrals and one blue, never green, yellow or red. Those three already mean "confirmed", "maybe" and
 * "not attending" in every list that shows an avatar next to a reply pill, so a person's initials must not borrow them.
 */
export const avatars = {
  light: [tones.light.blue, tones.light.gray, { bg: '#EAE6DB', fg: '#4A463B' }, { bg: '#E4E8EE', fg: '#3B4452' }],
  dark: [tones.dark.blue, tones.dark.gray, { bg: '#2F2C25', fg: '#D9D3C3' }, { bg: '#252A33', fg: '#C9D2E0' }]
} as const;

export type ColorTheme = keyof typeof colors;
export type ColorToken = keyof typeof colors.light;
export type ToneName = keyof typeof tones.light;

/**
 * The neutral pieces of an illustration scene, as palette roles: the stone disc (`ground`), the flat contact shadow under the
 * object (`shadow`) and the secondary pieces of the figure (`stone`). The SAME role in both schemes, so the app
 * (`illustrationColors` in @rsvp/ui) and the public site (`.art__*` in seo-web) resolve it from the active palette and never
 * special-case dark. The shadow is `border`: on light it is a step darker than the bone grounds, on dark a step lighter than
 * the near-black ones (dark separates depth with a lighter tone, see `shadow` in spacing.ts). It must never equal a ground the
 * drawing sits on: on dark the canvas made the shadow vanish on the page and bite the bottom of the disc (catalogue L16).
 * `contrast.test.ts` pins the shadow apart from every ground and from the disc, in both schemes.
 */
export const illustrationTokens = { ground: 'primaryMuted', shadow: 'border', stone: 'fieldBorder' } as const satisfies Record<'ground' | 'shadow' | 'stone', ColorToken>;
/**
 * V74 · the three kinds of day of a public agenda, as palette roles, for the app (`dayLook` in partner-screens) and the public site
 * (`.agenda-day` / `.agenda-legend` in seo-web's provider.css). `edge` outlines the cell and its legend sample and must reach 3:1
 * against the page it sits on (WCAG 1.4.11), so the decorative `border` is never used here; `ground` fills it; `ink` is the number;
 * `mark` draws the shape that tells blocked (struck through) from full (a bar under the number), never colour alone.
 * `contrast.test.ts` pins every pair, in both schemes.
 */
export const agendaDayTokens = {
  free: { edge: 'success', ground: 'successBg', ink: 'text' },
  blocked: { edge: 'fieldBorder', ground: 'canvas', ink: 'textMuted', mark: 'textMuted' },
  full: { edge: 'fieldBorder', ground: 'surfaceMuted', ink: 'textMuted', mark: 'textMuted' }
} as const satisfies Record<'free' | 'blocked' | 'full', { readonly edge: ColorToken; readonly ground: ColorToken; readonly ink: ColorToken; readonly mark?: ColorToken }>;
/** Grounds a public agenda can sit on: the page (the web profile) and a card (the app's profile). */
export const agendaGrounds = ['canvas', 'surface'] as const satisfies readonly ColorToken[];
/** Grounds an illustration can sit on: the page, a card and a muted card (the host role card of the landing). */
export const illustrationGrounds = ['canvas', 'surface', 'surfaceMuted'] as const satisfies readonly ColorToken[];
