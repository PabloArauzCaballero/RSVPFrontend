import { artPalette, artVariables } from "./art/palette.js";
import { resolveArt } from "./hero-art.js";
import { normalise } from "./design/colour.js";
import { designFontStylesheet, designLayout, designPalette, fontStack, isDesignV2, readDesign } from "./design/read.js";
import type { DesignDocumentV2 } from "./design/types.js";
import { LAYOUTS } from "./layouts/index.js";
import { LAYOUT_IDS, SECTION_IDS, SECTION_STYLES, type CelebrationTheme, type LayoutId, type LayoutSpec, type Palette, type SectionId, type SectionStyle, type TemplateDocument, type TemplateThemeV1 } from "./types.js";

/** Neutral theme used while a celebration has no template yet. */
export const FALLBACK_TEMPLATE: TemplateDocument & { readonly theme: TemplateThemeV1 } = {
  id: "fallback",
  name: "RSVP",
  eventTypeTags: [],
  layout: "minimal",
  theme: {
    palette: { canvas: "#FFFFFF", surface: "#F7F7F5", text: "#1C1C1A", accent: "#2F5D50", muted: "#5F5F5A" },
    typography: { heading: "Georgia, serif", body: "Arial, sans-serif" },
    sectionStyle: "plain"
  },
  sectionOrder: [...SECTION_IDS]
};

const isLayout = (value: string): value is LayoutId => (LAYOUT_IDS as readonly string[]).includes(value);
const isSection = (value: string): value is SectionId => (SECTION_IDS as readonly string[]).includes(value);
const isStyle = (value: string): value is SectionStyle => (SECTION_STYLES as readonly string[]).includes(value);

/**
 * Reconciles a template with the event type: the template decides order and look; the type
 * decides which sections exist. Unknown values from the API degrade to safe defaults instead
 * of breaking the public page.
 */
export function themeFromTemplate(template: TemplateDocument | null | undefined, enabledSections: readonly string[]): CelebrationTheme {
  const requested = template ?? FALLBACK_TEMPLATE;
  const design = readDesign(requested.theme);
  // A row that says v2 but is not a document the renderers can read is treated as no template, never as a crash of the public page.
  const source: TemplateDocument = isDesignV2(requested.theme) && !design ? FALLBACK_TEMPLATE : requested;
  const enabled = enabledSections.filter(isSection);
  if (design) return themeFromDesign(source, design, enabled);
  const v1 = source.theme as TemplateThemeV1;
  const order = source.sectionOrder.filter(isSection);
  const art = resolveArt(source.id, source.eventTypeTags);
  return {
    id: source.id,
    name: source.name,
    layout: isLayout(source.layout) ? source.layout : FALLBACK_TEMPLATE.layout,
    palette: { ...FALLBACK_V1.palette, ...v1.palette },
    typography: { ...FALLBACK_V1.typography, ...v1.typography },
    sectionStyle: isStyle(v1.sectionStyle) ? v1.sectionStyle : FALLBACK_V1.sectionStyle,
    sections: withGifts(order.filter((section) => enabled.includes(section))),
    hiddenSections: enabled.filter((section) => !order.includes(section) && section !== GIFTS),
    heroArt: art.hero?.id,
    ornamentSet: art.ornament?.id
  };
}

const FALLBACK_V1 = FALLBACK_TEMPLATE.theme;

/**
 * F4 b: the theme of a design document v2. Sections come from the document's pages, in its order (the template's `sectionOrder`
 * is the v1 field and only a fallback); `palette`, `typography` and `layout` are filled from the document so every consumer that
 * reads them (the admin card, the host preview, the page's `theme-color`) keeps working, and `design` carries the rest.
 */
function themeFromDesign(source: TemplateDocument, design: DesignDocumentV2, enabled: readonly SectionId[]): CelebrationTheme {
  const light = designPalette(design, "light");
  const placed = design.pages.flatMap((page) => (page.kind === "section" && page.section && isSection(page.section) ? [page.section] : []));
  const order = placed.length ? placed : source.sectionOrder.filter(isSection);
  const first = design.pages.find((page) => page.kind === "section");
  return {
    id: source.id,
    name: source.name,
    layout: isLayout(source.layout) ? source.layout : FALLBACK_TEMPLATE.layout,
    palette: { canvas: light.canvas, surface: light.surface, text: light.text, accent: light.accent, muted: light.muted },
    typography: { heading: fontStack(design.tokens.typography.heading), body: fontStack(design.tokens.typography.body) },
    sectionStyle: first && isStyle(first.style) ? first.style : FALLBACK_V1.sectionStyle,
    sections: withGifts(order.filter((section) => enabled.includes(section))),
    hiddenSections: enabled.filter((section) => !order.includes(section) && section !== GIFTS),
    design
  };
}

const GIFTS: SectionId = "gifts";
const REPLY: SectionId = "rsvp";

/**
 * P22 (PL-A10): the gifts button is the business model, so every invitation carries it, whatever the template's
 * `sectionOrder` places and whatever the event type enables. A template that places it keeps its position; otherwise it
 * goes right before the reply, or last when there is no reply section.
 */
export function withGifts(sections: readonly SectionId[]): readonly SectionId[] {
  if (sections.includes(GIFTS)) return sections;
  const reply = sections.indexOf(REPLY);
  return reply === -1 ? [...sections, GIFTS] : [...sections.slice(0, reply), GIFTS, ...sections.slice(reply)];
}

export function layoutOf(theme: CelebrationTheme): LayoutSpec {
  return theme.design ? designLayout(theme.design, LAYOUTS[theme.layout]) : LAYOUTS[theme.layout];
}

/** Only templates sharing a tag with the event type are offered (REQ-F09-06). */
export function compatibleTemplates<TTemplate extends Pick<TemplateDocument, "eventTypeTags">>(templates: readonly TTemplate[], compatibleTags: readonly string[]): TTemplate[] {
  return templates.filter((template) => template.eventTypeTags.some((tag) => compatibleTags.includes(tag)));
}

export type CssVariables = Readonly<Record<`--${string}`, string>>;
export type ColorScheme = "light" | "dark";

const DARK_CANVAS = "#141218";
const DARK_SURFACE = "#1E1C22";
const DARK_TEXT = "#ECE6EE";
const DARK_MUTED = "#B9B1BF";

/** WCAG 2.x minimum for body text; headings, links, times and the reply button use the accent as text. */
export const TEXT_CONTRAST = 4.5;
/** WCAG 1.4.11 minimum for the boundary of a control (the reply button against the page behind it). */
export const COMPONENT_CONTRAST = 3;
/**
 * Share of the accent mixed into the page behind accent text in `styles.css`: the radial wash of the cover
 * (`.celebration-hero`) and the RSVP section (`section[data-section="rsvp"]`, line 128). A test reads the
 * stylesheet and fails if either percentage drifts from these constants.
 */
export const COVER_WASH = 0.13;
export const RSVP_WASH = 0.09;
const WHITE = "#FFFFFF";
const BLACK = "#000000";
const HEX = /^#?([0-9a-f]{6})$/i;
const CHANNEL = 255;
const LIGHTEN_STEPS = 100;

/**
 * The three channels of a colour of the palette. The contract (`Theme.palette`) accepts `#RGB` as well as `#RRGGBB`, so the short form
 * is widened first (V88-b): read as six digits only, `#FFF` counted as black and a white accent got white ink.
 */
function channels(hex: string): readonly [number, number, number] | null {
  const match = HEX.exec(normalise(hex));
  if (!match?.[1]) return null;
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & CHANNEL, (value >> 8) & CHANNEL, value & CHANNEL];
}

function toHex([red, green, blue]: readonly [number, number, number]): string {
  return `#${[red, green, blue].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function luminance(hex: string): number {
  const rgb = channels(hex);
  if (!rgb) return 0;
  const [red, green, blue] = rgb.map((channel) => {
    const value = channel / CHANNEL;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG contrast ratio between two colours, `#RRGGBB` or `#RGB` (1 to 21). */
export function contrastRatio(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** Mixes `hex` towards white by `amount` (0 to 1), keeping its hue. */
function towardWhite(hex: string, amount: number): string {
  const rgb = channels(hex);
  return rgb ? toHex(rgb.map((channel) => channel + (CHANNEL - channel) * amount) as [number, number, number]) : hex;
}

/** `top` over `base` at `share` opacity, in sRGB like CSS `color-mix(in srgb, top share, base)`. */
function over(top: string, base: string, share: number): string {
  const [topRgb, baseRgb] = [channels(top), channels(base)];
  return topRgb && baseRgb ? toHex(topRgb.map((channel, index) => channel * share + baseRgb[index]! * (1 - share)) as [number, number, number]) : base;
}

/**
 * The first step of lightening `colour` (towards white, same hue) that `passes`. Returns `undefined` when not even
 * white does, so the caller picks its own safe fallback.
 */
function lightenUntil(colour: string, passes: (candidate: string) => boolean): string | undefined {
  for (let step = 0; step <= LIGHTEN_STEPS; step += 1) {
    const candidate = towardWhite(colour, step / LIGHTEN_STEPS);
    if (passes(candidate)) return candidate;
  }
  return undefined;
}

/**
 * Every dark background accent text can land on: the flat canvas and surface, and the two washes of the accent itself
 * that `styles.css` paints over them (13 % on the cover, 9 % on the RSVP block). The wash depends on the candidate, so
 * the list is computed per candidate.
 */
export function darkBackdrops(accent: string): readonly string[] {
  return [DARK_CANVAS, DARK_SURFACE, ...[COVER_WASH, RSVP_WASH].flatMap((share) => [over(accent, DARK_CANVAS, share), over(accent, DARK_SURFACE, share)])];
}

/**
 * The template's accent, lightened in small steps until it reads as text on every dark background, washes included.
 * Most seeded accents are deep (granate, oliva, azul) and fall to 2:1 on charcoal; the hue stays, so the template is
 * still recognisable.
 */
function darkAccent(accent: string): string {
  return lightenUntil(accent, (candidate) => darkBackdrops(candidate).every((background) => contrastRatio(candidate, background) >= TEXT_CONTRAST)) ?? DARK_TEXT;
}

/** Dark variant of any template, composed rather than inverted: neutral dark surfaces and the template's accent lightened to AA. */
export function paletteFor(theme: CelebrationTheme, scheme: ColorScheme): Palette {
  // A v2 document carries both palettes (P8): the dark one is the author's, never derived.
  if (theme.design) {
    const { canvas, surface, text, muted, accent } = designPalette(theme.design, scheme);
    return { canvas, surface, text, muted, accent };
  }
  return scheme === "dark" ? { canvas: DARK_CANVAS, surface: DARK_SURFACE, text: DARK_TEXT, muted: DARK_MUTED, accent: darkAccent(theme.palette.accent) } : theme.palette;
}

/**
 * Ink for text set on an accent fill (the festive cover band, the reply button): the palette's own surface or text
 * when it reaches AA, otherwise white or black. In dark mode the surface is charcoal, so a band of the lightened
 * accent takes the dark ink instead of a near-invisible one.
 */
export function inkOnAccent(palette: Pick<Palette, "surface" | "canvas" | "text" | "accent">): string {
  const candidates = [palette.surface, palette.canvas, palette.text, WHITE, BLACK];
  return candidates.find((candidate) => contrastRatio(candidate, palette.accent) >= TEXT_CONTRAST)
    ?? candidates.reduce((best, candidate) => (contrastRatio(candidate, palette.accent) > contrastRatio(best, palette.accent) ? candidate : best));
}

/**
 * The accent as a fill (cover band, festive banner, reply button) and the ink set on it. In light the fill is the
 * template's own accent. In dark it is the same hue lightened just enough that the fill reads as a shape against the dark
 * canvas, the surface and the accent washes the button can sit on (3:1, WCAG 1.4.11), the ink on it reaches AA, and so does the white the editorial cover sets on
 * it when it has no photo.
 */
export function accentFill(theme: CelebrationTheme, scheme: ColorScheme): { readonly fill: string; readonly ink: string } {
  if (theme.design) {
    const { accentFill: fill, onAccent } = designPalette(theme.design, scheme);
    return { fill, ink: onAccent };
  }
  const palette = paletteFor(theme, scheme);
  const inkOn = (fill: string) => inkOnAccent({ ...palette, accent: fill });
  if (scheme === "light") return { fill: theme.palette.accent, ink: inkOn(theme.palette.accent) };
  // The button lives in the RSVP block (surface + 9 % of the accent text colour) and could sit on the cover wash: every backdrop the accent text is checked against.
  const backdrops = darkBackdrops(palette.accent);
  const fill = lightenUntil(theme.palette.accent, (candidate) => backdrops.every((background) => contrastRatio(candidate, background) >= COMPONENT_CONTRAST)
    && contrastRatio(inkOn(candidate), candidate) >= TEXT_CONTRAST
    && contrastRatio(WHITE, candidate) >= TEXT_CONTRAST) ?? palette.accent;
  return { fill, ink: inkOn(fill) };
}

/** The palette as CSS custom properties for the web renderer (REQ-F09-04). */
export function themeVariables(theme: CelebrationTheme, scheme: ColorScheme = "light"): CssVariables {
  const layout = layoutOf(theme);
  const palette = paletteFor(theme, scheme);
  const fill = accentFill(theme, scheme);
  return {
    "--celebration-canvas": palette.canvas,
    "--celebration-surface": palette.surface,
    "--celebration-text": palette.text,
    "--celebration-accent": palette.accent,
    "--celebration-accent-fill": fill.fill,
    "--celebration-on-accent": fill.ink,
    ...artVariables(artPalette(palette)),
    "--celebration-muted": palette.muted,
    "--celebration-heading-font": theme.typography.heading,
    "--celebration-body-font": theme.typography.body,
    "--celebration-radius": `${layout.radius}px`,
    "--celebration-gap": `${layout.sectionGap}px`,
    "--celebration-max-width": `${layout.maxWidth}px`,
    "--celebration-heading-scale": String(layout.headingScale),
    ...(theme.design ? { "--celebration-line": designPalette(theme.design, scheme).line } : {})
  };
}

// First family of a CSS font stack, without quotes. "'Cormorant Garamond', Georgia, serif" → "Cormorant Garamond".
// https://regex101.com/?flavor=javascript&regex=%5E%5Cs*%5B'%22%5D%3F(%5B%5E'%22%2C%5D%2B)%5B'%22%5D%3F&flags=gm&testString='Cormorant%20Garamond'%2C%20Georgia%2C%20serif%0AArial%2C%20sans-serif
const FIRST_FAMILY = /^\s*['"]?([^'",]+)['"]?/;
const GENERIC_FAMILIES: ReadonlySet<string> = new Set(["serif", "sans-serif", "monospace", "cursive", "system-ui", "Georgia", "Arial", "Trebuchet MS", "Times New Roman"]);
const GOOGLE_FONTS = "https://fonts.googleapis.com/css2";

/** Web fonts the theme needs, as one Google Fonts stylesheet URL (undefined when only system fonts are used). */
export function fontStylesheet(theme: CelebrationTheme): string | undefined {
  if (theme.design) return designFontStylesheet(theme.design);
  const families = [...new Set([theme.typography.heading, theme.typography.body].map((stack) => FIRST_FAMILY.exec(stack)?.[1]?.trim() ?? ""))]
    .filter((family) => family && !GENERIC_FAMILIES.has(family));
  if (!families.length) return undefined;
  const query = families.map((family) => `family=${encodeURIComponent(family).replaceAll("%20", "+")}:wght@400;600;700`).join("&");
  return `${GOOGLE_FONTS}?${query}&display=swap`;
}
