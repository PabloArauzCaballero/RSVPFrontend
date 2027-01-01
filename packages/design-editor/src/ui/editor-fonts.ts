import { useEffect } from "react";
import { design } from "@rsvp/celebration-theme";

const GOOGLE_FONTS = "https://fonts.googleapis.com/css2";

/**
 * Every family of the catalogue at its regular weight (one request): the look cards, the font pickers and the wireframe canvas name
 * these families, and without the sheet the browser (the iPhone web view included) drew Georgia, Arial or Snell Roundhand instead,
 * so the editor showed other letters than the invitation. Newsreader also titles the editor's own panels.
 */
export const CATALOGUE_FONTS_URL = `${GOOGLE_FONTS}?${design.FONT_FAMILIES.map((family) => `family=${encodeURIComponent(family.family).replaceAll("%20", "+")}`).join("&")}&display=swap`;

function ensureLink(id: string, href: string | undefined): void {
  const page = globalThis.document;
  if (!page?.head) return;
  const current = page.getElementById(id) as HTMLLinkElement | null;
  if (!href) { current?.remove(); return; }
  if (current) { if (current.href !== href) current.href = href; return; }
  const link = page.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  page.head.appendChild(link);
}

/** Loads the catalogue once and the exact faces and weights of the document being edited (they change as the person picks fonts). */
export function useEditorFonts(document: design.DesignDocumentV2 | null): void {
  useEffect(() => { ensureLink("de-catalogue-fonts", CATALOGUE_FONTS_URL); }, []);
  const sheet = document ? design.designFontStylesheet(document) : undefined;
  useEffect(() => { ensureLink("de-document-fonts", sheet); }, [sheet]);
}
