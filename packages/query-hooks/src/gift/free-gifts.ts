import { ApiError } from "@rsvp/api-client";
import type { GiftListComponents, ProviderCatalogComponents } from "@rsvp/contracts";
import { problemCode } from "./api.js";
import { defaultVariant, type GiftBatchEntry } from "./assistant.js";
import { isGiftUnavailable, type GiftItem } from "./types.js";
import { sheetLocale } from "../provider/product-sheet.js";

/**
 * D-11 · «Regalos libres» (gift-list 1.23.0, provider-catalog 3.22.0): the host browses every product a gift can be, adds any of them with one tap and
 * edits, removes and orders their list. The types come from the generated contract; this module is the pure logic both the app and its tests read.
 */
export type GiftItemPatch = GiftListComponents["schemas"]["GiftItemUpdateRequest"];
export type GiftOrderInput = Readonly<GiftListComponents["schemas"]["GiftListOrderRequest"]>;
export type GiftOrder = GiftListComponents["schemas"]["GiftListOrder"];
export type GiftCatalogProduct = ProviderCatalogComponents["schemas"]["GiftCatalogProduct"];
export type GiftCatalogPage = ProviderCatalogComponents["schemas"]["GiftCatalogPage"];

export const GIFT_CATALOG_SORTS = ["recommended", "price_asc", "price_desc"] as const;
export type GiftCatalogSort = (typeof GIFT_CATALOG_SORTS)[number];
export interface GiftCatalogQuery {
  readonly q?: string | undefined; readonly category?: string | undefined; readonly idea?: string | undefined; readonly city?: string | undefined;
  readonly minPriceMinor?: number | undefined; readonly maxPriceMinor?: number | undefined; readonly sort?: GiftCatalogSort | undefined;
  readonly ids?: readonly string[] | undefined; readonly limit?: number | undefined; readonly locale: string;
}
/** The server refuses a longer text (422). */
export const GIFT_SEARCH_MAX = 80;
/** Ids in one read, and also the largest page: the server refuses more of either (422). */
export const GIFT_CATALOG_IDS_MAX = 48;

/** Built from the closed list of parameters of the contract: any other one is 422 INVALID_QUERY, so nothing else is ever appended. */
export function giftCatalogPath(query: GiftCatalogQuery, cursor?: string | null): string {
  const params = new URLSearchParams();
  const q = query.q?.trim().slice(0, GIFT_SEARCH_MAX);
  if (query.ids?.length) params.set("ids", query.ids.join(","));
  if (q) params.set("q", q);
  if (query.category) params.set("category", query.category);
  if (query.idea) params.set("idea", query.idea);
  if (query.city) params.set("city", query.city);
  if (query.minPriceMinor !== undefined) params.set("minPriceMinor", String(query.minPriceMinor));
  if (query.maxPriceMinor !== undefined) params.set("maxPriceMinor", String(query.maxPriceMinor));
  if (query.sort && query.sort !== "recommended") params.set("sort", query.sort);
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  params.set("locale", sheetLocale(query.locale));
  if (cursor) params.set("cursor", cursor);
  return `/listings/gift-catalog?${params.toString()}`;
}

/**
 * One tap on «Agregar»: one unit of the product, its first version with stock, and the idea it was found under (or its first one). The idea is only a
 * label of the gift: it never limits what else can be added.
 */
export function quickAddEntry(product: Pick<GiftCatalogProduct, "listingId" | "variants" | "giftIdeas">, activeIdea?: string): GiftBatchEntry {
  const variant = defaultVariant(product);
  const idea = activeIdea && product.giftIdeas.includes(activeIdea) ? activeIdea : product.giftIdeas[0];
  return { productListingId: product.listingId, ...(idea ? { giftIdeaCode: idea } : {}), ...(variant ? { variantCode: variant } : {}), quantity: 1, groupGiftEnabled: false };
}

/** A step, an end of the list, or a place counted from 1 («Puesto 12»), kept inside the list. */
export type GiftMove = "first" | "up" | "down" | "last" | number;
/** The ids after moving one gift; the same array when it is already there or is not on the list. */
export function moveGift(ids: readonly string[], id: string, move: GiftMove): readonly string[] {
  const from = ids.indexOf(id);
  if (from === -1) return ids;
  const wanted = move === "first" ? 0 : move === "last" ? ids.length - 1 : move === "up" ? from - 1 : move === "down" ? from + 1 : Math.trunc(move) - 1;
  const to = Math.max(0, Math.min(ids.length - 1, wanted));
  if (to === from) return ids;
  const next = ids.filter((item) => item !== id);
  next.splice(to, 0, id);
  return next;
}

/**
 * Moves a gift among the ones the list shows. The «No disponible» ones have their own section and guests never see them, so they neither count as a step
 * nor move: each keeps its slot, and it is back in its place if its product returns. The same array when nothing changes.
 */
export function moveShownGift(items: readonly Pick<GiftItem, "id" | "availability">[], id: string, move: GiftMove): readonly string[] {
  const all = items.map((item) => item.id);
  const shown = items.filter((item) => !isGiftUnavailable(item)).map((item) => item.id);
  const moved = moveGift(shown, id, move);
  if (moved === shown) return all;
  const next = moved.values();
  return items.map((item) => (isGiftUnavailable(item) ? item.id : next.next().value ?? item.id));
}

/** Units somebody already reserved: the quantity cannot go below them (409 QUANTITY_BELOW_RESERVED). A coordinated gift is one purchase of all its units. */
export const reservedUnits = (item: Pick<GiftItem, "unitsReserved">): number => Math.max(0, Math.trunc(item.unitsReserved ?? 0));

const numberIn = (error: unknown, code: string, field: string): number | undefined => {
  if (!(error instanceof ApiError) || problemCode(error) !== code) return undefined;
  const value = (error.problem as Readonly<Record<string, unknown>> | undefined)?.[field];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
};
/** 409 GIFT_HAS_RESERVATIONS: how many active reservations the host has to confirm; undefined for any other failure. */
export const removalNeedsConfirmation = (error: unknown): number | undefined => numberIn(error, "GIFT_HAS_RESERVATIONS", "activeReservations");
/** 409 QUANTITY_BELOW_RESERVED: the units that are already reserved; undefined for any other failure. */
export const quantityFloor = (error: unknown): number | undefined => numberIn(error, "QUANTITY_BELOW_RESERVED", "reservedUnits");
/** Somebody saved the gift (or the order) first: the screen reads it again and keeps what the host typed. */
export const isGiftVersionConflict = (error: unknown): boolean => error instanceof ApiError && error.status === 409 && ["GIFT_VERSION_CONFLICT", "GIFT_ORDER_CONFLICT"].includes(problemCode(error) ?? "");

/** `GET /media/public/assets/{id}/{variant}`: the stable address of a photo of a PUBLISHED celebration, under the API origin the client talks to. */
export const publicGiftPhotoUrl = (apiBaseUrl: string, assetId: string, variant: "thumb" | "medium" | "full" = "medium"): string =>
  `${apiBaseUrl.replace(/\/$/, "")}/media/public/assets/${encodeURIComponent(assetId)}/${variant}`;
