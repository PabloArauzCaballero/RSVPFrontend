import { design } from "@rsvp/celebration-theme/model";

type Palettes = design.DesignDocumentV2["tokens"]["palettes"];

/** Five colours as a host thinks of them; the rest of the palette (fills, ink, lines, the dark version) is derived from them. */
interface Seed { readonly id: string; readonly canvas: string; readonly surface: string; readonly text: string; readonly muted: string; readonly accent: string }

export interface SuggestedPalette { readonly id: string; readonly palettes: Palettes }

/**
 * Curated palettes by event-type tag (the same tags templates carry: `compatibleTemplateTags`). Each seed goes through the
 * template converter (`convertV1ToV2`), so a suggested palette is derived exactly like a template's: same button fill, same ink on
 * it, same lines and the same dark version. A test proves every one of them passes the P19 contrast check in light and dark.
 */
const SEEDS: Readonly<Record<string, readonly Seed[]>> = {
  wedding: [
    { id: "marfil-oro", canvas: "#FBF7F0", surface: "#FFFFFF", text: "#2B2622", muted: "#665C52", accent: "#7A5230" },
    { id: "salvia", canvas: "#F4F6F1", surface: "#FFFFFF", text: "#1F2A22", muted: "#4F5D52", accent: "#3F6B4F" },
    { id: "rosa-empolvado", canvas: "#FBF4F3", surface: "#FFFFFF", text: "#2E2324", muted: "#6A5557", accent: "#9A4A5A" },
    { id: "noche-azul", canvas: "#F3F5F9", surface: "#FFFFFF", text: "#151C2C", muted: "#4D566B", accent: "#26416E" }
  ],
  quinceanera: [
    { id: "lila", canvas: "#F8F4FB", surface: "#FFFFFF", text: "#271F2E", muted: "#5F5468", accent: "#6E3F8F" },
    { id: "fucsia", canvas: "#FDF3F7", surface: "#FFFFFF", text: "#2C1A22", muted: "#6B5060", accent: "#A3245E" },
    { id: "champan", canvas: "#FBF8F1", surface: "#FFFFFF", text: "#2A251C", muted: "#655C4C", accent: "#86622A" },
    { id: "turquesa", canvas: "#F1F8F8", surface: "#FFFFFF", text: "#16282A", muted: "#4A5E60", accent: "#1D6A70" }
  ],
  birthday: [
    { id: "confeti", canvas: "#FFF8EE", surface: "#FFFFFF", text: "#2A2118", muted: "#66594B", accent: "#B4441C" },
    { id: "menta", canvas: "#F0F8F4", surface: "#FFFFFF", text: "#17271F", muted: "#4A5E54", accent: "#1F7350" },
    { id: "cielo", canvas: "#F2F7FC", surface: "#FFFFFF", text: "#172333", muted: "#4C5A6C", accent: "#2457A3" },
    { id: "uva", canvas: "#F7F3FA", surface: "#FFFFFF", text: "#241B2C", muted: "#5C5166", accent: "#6A3D9A" }
  ],
  baptism: [
    { id: "celeste", canvas: "#F3F8FC", surface: "#FFFFFF", text: "#1A2633", muted: "#4E5C6B", accent: "#2E6597" },
    { id: "rosa-palido", canvas: "#FCF5F6", surface: "#FFFFFF", text: "#2C2224", muted: "#68585B", accent: "#9E4F62" },
    { id: "salvia-suave", canvas: "#F5F7F2", surface: "#FFFFFF", text: "#20281F", muted: "#535E51", accent: "#4B6B45" },
    { id: "arena", canvas: "#FAF7F1", surface: "#FFFFFF", text: "#29251E", muted: "#625A4D", accent: "#7B6236" }
  ],
  anniversary: [
    { id: "oro", canvas: "#FBF8F0", surface: "#FFFFFF", text: "#26211A", muted: "#625A4C", accent: "#83631C" },
    { id: "plata", canvas: "#F5F6F7", surface: "#FFFFFF", text: "#1C1F23", muted: "#53585F", accent: "#4D5865" },
    { id: "vino", canvas: "#FAF3F3", surface: "#FFFFFF", text: "#2A1C1D", muted: "#665354", accent: "#7E2A35" },
    { id: "esmeralda", canvas: "#F2F7F4", surface: "#FFFFFF", text: "#16251D", muted: "#4A5C52", accent: "#1F6447" }
  ],
  corporate: [
    { id: "grafito", canvas: "#F6F6F5", surface: "#FFFFFF", text: "#151515", muted: "#55554F", accent: "#2C2C2C" },
    { id: "marino", canvas: "#F3F5F8", surface: "#FFFFFF", text: "#131B26", muted: "#4C5563", accent: "#1E3A5F" },
    { id: "petroleo", canvas: "#F1F6F6", surface: "#FFFFFF", text: "#142224", muted: "#4A5B5D", accent: "#1E5960" },
    { id: "terracota", canvas: "#FAF5F1", surface: "#FFFFFF", text: "#2A1F18", muted: "#66574B", accent: "#9A4A24" }
  ]
};

/** For an event type with no tag of its own: a calm set that suits any celebration. */
const DEFAULT_TAG = "wedding";

const derive = (seed: Seed): SuggestedPalette => ({
  id: seed.id,
  palettes: design.convertV1ToV2({ palette: { canvas: seed.canvas, surface: seed.surface, text: seed.text, muted: seed.muted, accent: seed.accent }, typography: { heading: "Georgia, serif", body: "Arial, sans-serif" }, sectionStyle: "plain" }, "classic", []).tokens.palettes
});

const cache = new Map<string, readonly SuggestedPalette[]>();

/** The palettes suggested for an event type, by its tags (the first tag with palettes wins; none: the default set). Four at most. */
export function suggestedPalettes(tags: readonly string[] = []): readonly SuggestedPalette[] {
  const tag = tags.find((candidate) => SEEDS[candidate] !== undefined) ?? DEFAULT_TAG;
  const known = cache.get(tag);
  if (known) return known;
  const made = (SEEDS[tag] ?? []).map(derive);
  cache.set(tag, made);
  return made;
}

/** Every tag that has its own palettes (for tests and the catalogue). */
export const PALETTE_TAGS: readonly string[] = Object.keys(SEEDS);

/** The suggestion the document already wears, if any (the card shows as chosen). */
export function matchingPalette(document: design.DesignDocumentV2, options: readonly SuggestedPalette[]): string | null {
  const roles = Object.keys(document.tokens.palettes.light) as design.PaletteRole[];
  const same = (a: design.DesignPalette, b: design.DesignPalette): boolean => roles.every((role) => a[role] === b[role]);
  return options.find((option) => same(option.palettes.light, document.tokens.palettes.light) && same(option.palettes.dark, document.tokens.palettes.dark))?.id ?? null;
}
