import { design } from "@rsvp/celebration-theme";
import type { Template } from "@rsvp/query-hooks";

export interface ConvertedTemplate { readonly id: string; readonly name: string; readonly document: ReturnType<typeof design.convertV1ToV2> }

/**
 * The templates the editor offers as a starting point: each one as a v2 document (read as it is, or converted when it
 * is an old one). A template that cannot be read is left out, but when the server sent some and NONE converts this throws, so the editor says "no pudimos
 * cargar" with a retry instead of claiming there are no templates for the event type (V2).
 */
export function convertCompatibleTemplates(items: readonly Template[]): readonly ConvertedTemplate[] {
  const converted: ConvertedTemplate[] = [];
  for (const template of items) {
    try {
      // What the server serves today is already a v2 document in `theme`; only an old template is converted.
      const document = design.isDesignV2(template.theme) ? design.readDesign(template.theme) : design.convertV1ToV2(template.theme, template.layout, template.sectionOrder);
      if (document) converted.push({ id: template.id, name: template.name, document });
    } catch { /* counted below */ }
  }
  if (items.length > 0 && converted.length === 0) throw new Error("No compatible template could be converted to a design");
  return converted;
}
