import { design } from "@rsvp/celebration-theme/model";

/** The family name a catalogue font is registered with once its file is loaded on the device (never a system name). */
export const catalogueFamilyName = (familyId: string): string => `rsvp-catalogue-${familyId}`;

/**
 * The stylesheet of one catalogue family at its regular weight, from the same Google Fonts service the invitation and the web
 * editor use (`CATALOGUE_FONTS_URL`). Without a browser's user agent the service answers with TrueType files, which iOS and
 * Android can load; a WOFF2 answer is ignored (neither can read it) and the sample keeps the app's own face.
 */
export function catalogueStylesheetUrl(familyId: string): string | null {
  const family = design.familyById(familyId);
  if (!family) return null;
  const weight = family.weights.includes(400) ? 400 : family.weights[0] ?? 400;
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family.family).replaceAll("%20", "+")}:wght@${weight}&display=swap`;
}

/** The first TrueType or OpenType file a stylesheet names, only from Google's font host; anything else is refused. */
export function fontFileFromCss(css: string): string | null {
  for (const match of css.matchAll(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)(?:\s*format\(\s*['"]?([a-z0-9-]+)['"]?\s*\))?/gi)) {
    const url = match[1] ?? "";
    const format = (match[2] ?? "").toLowerCase();
    let parsed: URL;
    try { parsed = new URL(url); } catch { continue; }
    if (parsed.protocol !== "https:" || parsed.hostname !== "fonts.gstatic.com") continue;
    if (format === "truetype" || format === "opentype" || /\.(ttf|otf)$/i.test(parsed.pathname)) return parsed.toString();
  }
  return null;
}
