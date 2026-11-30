/**
 * Web and tests: the native editor is only drawn on iOS and Android, where `catalogue-fonts.native.ts` loads the files. Here a
 * sample names the family directly, as the web editor's own stylesheet (`CATALOGUE_FONTS_URL`) provides it.
 */
import { design } from "@rsvp/celebration-theme/model";

export function useCatalogueFont(familyId: string): string | undefined {
  return design.familyById(familyId)?.family;
}
