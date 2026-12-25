import type { TemplateDocument } from "@rsvp/celebration-theme/model";
import type { Template } from "@rsvp/query-hooks";

/** Template documents from the API are TemplateDocument-compatible by contract. */
export const asTemplateDocument = (template: Template): TemplateDocument => template as unknown as TemplateDocument;
