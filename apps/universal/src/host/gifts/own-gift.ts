import type { AddExternalGiftInput, GiftItem, GiftItemPatch } from "@rsvp/query-hooks";
import { CATEGORY_MAX, NOTE_MAX, TITLE_MAX, isHttpUrl, isOtherCurrency, parseMinor, typedAmount, withScheme } from "./money";

/** «Agregar algo mío» and the edit of such a gift share one draft: everything but the name may stay empty, and an empty price is «sin precio», never 0. */
export interface OwnGiftDraft {
  readonly title: string; readonly url: string; readonly price: string; readonly photoAssetId: string | null;
  /** A gift idea of the catalog, or `OTHER_KIND` with the host's words in `category`. */
  readonly kind: string; readonly category: string; readonly note: string; readonly quantity: number; readonly group: boolean;
}
export const NO_KIND = "";
export const OTHER_KIND = "~other";
export const EMPTY_OWN_GIFT: OwnGiftDraft = { title: "", url: "", price: "", photoAssetId: null, kind: NO_KIND, category: "", note: "", quantity: 1, group: false };

export type OwnGiftProblem = "nameRequired" | "nameTooLong" | "urlInvalid" | "priceInvalid" | "priceCurrency" | "categoryTooLong" | "noteTooLong";
export type OwnGiftProblems = Readonly<Partial<Record<"title" | "url" | "price" | "category" | "note", OwnGiftProblem>>>;
export function ownGiftProblems(draft: OwnGiftDraft, currency: string): OwnGiftProblems {
  const title = draft.title.trim();
  return {
    ...(title === "" ? { title: "nameRequired" as const } : title.length > TITLE_MAX ? { title: "nameTooLong" as const } : {}),
    ...(draft.url.trim() !== "" && !isHttpUrl(withScheme(draft.url)) ? { url: "urlInvalid" as const } : {}),
    ...(draft.price.trim() !== "" && parseMinor(draft.price, currency) === null ? { price: isOtherCurrency(draft.price, currency) ? "priceCurrency" as const : "priceInvalid" as const } : {}),
    ...(draft.kind === OTHER_KIND && draft.category.trim().length > CATEGORY_MAX ? { category: "categoryTooLong" as const } : {}),
    ...(draft.note.trim().length > NOTE_MAX ? { note: "noteTooLong" as const } : {})
  };
}

const categoryOf = (draft: OwnGiftDraft): string | null => (draft.kind === OTHER_KIND ? draft.category.trim() || null : null);
const ideaOf = (draft: OwnGiftDraft): string | null => (draft.kind === NO_KIND || draft.kind === OTHER_KIND ? null : draft.kind);

/** The new gift. It is published at once: the host adds it to their own list, so there is nobody to ask. */
export function ownGiftInput(draft: OwnGiftDraft, currency: string): AddExternalGiftInput {
  const price = parseMinor(draft.price, currency);
  const [url, note, category, idea] = [withScheme(draft.url), draft.note.trim(), categoryOf(draft), ideaOf(draft)];
  return {
    source: "EXTERNAL", title: draft.title.trim(), publish: true,
    ...(url ? { url } : {}), ...(price !== null ? { price: { amountMinor: price, currency } } : {}), ...(draft.photoAssetId ? { photoAssetId: draft.photoAssetId } : {}),
    ...(note ? { description: note } : {}), ...(idea ? { giftIdeaCode: idea } : {}), ...(category ? { category } : {}),
    ...(draft.quantity > 1 ? { quantity: draft.quantity } : {}), ...(draft.group ? { groupGiftEnabled: true } : {})
  };
}

/** The currency an amount typed for this gift is in: its own while it has a price, otherwise the celebration's. */
export const priceCurrencyOf = (item: Pick<GiftItem, "price" | "priceKnown">, celebrationCurrency: string): string => (item.priceKnown === false ? celebrationCurrency : item.price.currency);

export function draftOf(item: GiftItem): OwnGiftDraft {
  return {
    title: item.title, url: item.externalUrl ?? "", price: item.priceKnown === false ? "" : typedAmount(item.price.amountMinor), photoAssetId: item.photoAssetId ?? null,
    kind: item.giftIdeaCode ?? (item.category ? OTHER_KIND : NO_KIND), category: item.category ?? "", note: item.description ?? "", quantity: Math.max(1, item.quantity ?? 1), group: item.groupGiftEnabled === true
  };
}

/**
 * The gift changed under an open edit (somebody else saved, or the list was read again): the fields the host has not touched take the new value and the
 * ones they were writing stay as they are.
 */
export function rebase<T extends object>(before: T, draft: T, fresh: T): T {
  const kept = Object.fromEntries((Object.keys(fresh) as (keyof T)[]).filter((field) => draft[field] !== before[field]).map((field) => [field, draft[field]]));
  return { ...fresh, ...kept } as T;
}

/** Only what the host changed, so a field somebody else edited meanwhile is never written back; null when nothing changed. */
export function ownGiftPatch(before: OwnGiftDraft, after: OwnGiftDraft, version: number, currency: string): GiftItemPatch | null {
  const patch: Omit<GiftItemPatch, "version"> = {
    ...(after.title.trim() !== before.title.trim() ? { title: after.title.trim() } : {}),
    ...(withScheme(after.url) !== withScheme(before.url) ? { url: withScheme(after.url) || null } : {}),
    ...(after.price.trim() !== before.price.trim() ? { price: after.price.trim() === "" ? null : { amountMinor: parseMinor(after.price, currency) ?? 0, currency } } : {}),
    ...(after.photoAssetId !== before.photoAssetId ? { photoAssetId: after.photoAssetId } : {}),
    ...(ideaOf(after) !== ideaOf(before) ? { giftIdeaCode: ideaOf(after) } : {}),
    ...(categoryOf(after) !== categoryOf(before) ? { category: categoryOf(after) } : {}),
    ...(after.note.trim() !== before.note.trim() ? { description: after.note.trim() || null } : {}),
    ...(after.quantity !== before.quantity ? { quantity: after.quantity } : {}),
    ...(after.group !== before.group ? { groupGiftEnabled: after.group } : {})
  };
  return Object.keys(patch).length === 0 ? null : { ...patch, version };
}
