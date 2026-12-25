import type { AdminGiftIdea, AdminGiftIdeaInput, AdminGiftIdeaPatch } from "@rsvp/query-hooks/admin";
import { parseMinor, typedAmount } from "../host/gifts/money";

/** The form of a gift idea. Only the Spanish name is required; an empty price or order means «none» and «last». */
export interface IdeaDraft {
  readonly names: Readonly<Record<string, string>>;
  readonly categories: readonly string[];
  readonly eventTypes: readonly string[];
  readonly price: string;
  readonly order: string;
  readonly active: boolean;
}
export const EMPTY_IDEA: IdeaDraft = { names: {}, categories: [], eventTypes: [], price: "", order: "", active: true };
/** The server's limits (provider-catalog 3.30.0). */
const NAME_MAX = 80;
const ORDER_MAX = 32_000;
const LOCALES = ["es-BO", "en-US"] as const;

export const ideaDraftOf = (idea: AdminGiftIdea): IdeaDraft => ({
  names: idea.names as Readonly<Record<string, string>>, categories: idea.categories, eventTypes: idea.eventTypes,
  price: idea.priceHintMinor === null ? "" : typedAmount(idea.priceHintMinor), order: String(idea.sortOrder), active: idea.active
});

const orderOf = (draft: IdeaDraft): number | null => (/^\d+$/.test(draft.order.trim()) ? Number(draft.order) : null);

export function ideaProblems(draft: IdeaDraft): Readonly<Partial<{ names: "nameRequired" | "nameTooLong"; price: true; order: true }>> {
  const order = orderOf(draft);
  const spanish = draft.names["es-BO"]?.trim() ?? "";
  return {
    ...(!/[\p{L}\p{N}]/u.test(spanish) ? { names: "nameRequired" as const } : LOCALES.some((locale) => (draft.names[locale]?.trim().length ?? 0) > NAME_MAX) ? { names: "nameTooLong" as const } : {}),
    ...(draft.price.trim() !== "" && !parseMinor(draft.price) ? { price: true as const } : {}),
    ...(draft.order.trim() !== "" && (order === null || order < 1 || order > ORDER_MAX) ? { order: true as const } : {})
  };
}

export function ideaBody(draft: IdeaDraft): AdminGiftIdeaInput {
  const english = draft.names["en-US"]?.trim();
  const order = orderOf(draft);
  return {
    names: { "es-BO": draft.names["es-BO"]?.trim() ?? "", ...(english ? { "en-US": english } : {}) }, categories: [...draft.categories], eventTypes: [...draft.eventTypes],
    priceHintMinor: draft.price.trim() === "" ? null : parseMinor(draft.price), ...(order === null ? {} : { sortOrder: order }), active: draft.active
  };
}

/** Only what changed, so a field somebody else edited meanwhile is never written back; null when nothing did. */
export function ideaPatch(before: IdeaDraft, after: IdeaDraft): AdminGiftIdeaPatch | null {
  const [old, next] = [ideaBody(before), ideaBody(after)];
  const plain = (value: unknown): string => JSON.stringify(Array.isArray(value) ? [...value].sort() : value && typeof value === "object" ? Object.entries(value).sort() : value);
  const changed = Object.fromEntries(Object.entries(next).filter(([field, value]) => plain(value) !== plain(old[field as keyof AdminGiftIdeaInput])));
  return Object.keys(changed).length === 0 ? null : changed as AdminGiftIdeaPatch;
}
