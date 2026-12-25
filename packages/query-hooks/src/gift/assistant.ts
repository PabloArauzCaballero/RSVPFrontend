import { ApiError, type ApiClient } from "@rsvp/api-client";
import type { GiftListComponents, ProviderCatalogComponents } from "@rsvp/contracts";
import { problemCode, giftApi, isGiftListMissing } from "./api.js";

/**
 * Adding catalog products to the host's list (gift-list 1.17.0 `items/batch`, provider-catalog 3.8.0, D-10 §5.5, §5.6 and §5.11): the types come from the
 * generated contract, so a field renamed by the backend fails `tsc` here and not in a screen. The rules below are pure logic.
 */
type Gift = GiftListComponents["schemas"];
type Catalog = ProviderCatalogComponents["schemas"];
export type GiftBatchEntry = Gift["GiftBatchEntry"];
export type GiftBatchRequest = Gift["GiftBatchRequest"];
export type GiftBatchResult = Gift["GiftBatchResult"];
export type GiftRecommendations = Catalog["GiftRecommendations"];
export type RecommendedProductCard = Catalog["RecommendedProductCard"];
export type ProductStockState = Catalog["Stock"];

/** §5.11 and §11: the business cap of one gift (the server answers 422 INVALID_QUANTITY above its own GIFT_MAX_QUANTITY_PER_GIFT). */
export const MAX_GIFT_QUANTITY = 50;
/** The four ranges of the balance bar (§5.6), by unit price in minor units. `maxMinor` is inclusive. */
export const BALANCE_BANDS = [
  { id: "b1", minMinor: 0, maxMinor: 20_000 },
  { id: "b2", minMinor: 20_001, maxMinor: 50_000 },
  { id: "b3", minMinor: 50_001, maxMinor: 100_000 },
  { id: "b4", minMinor: 100_001, maxMinor: Number.POSITIVE_INFINITY }
] as const;
export type BalanceBandId = (typeof BALANCE_BANDS)[number]["id"];
/** Proposal pending the owner's confirmation: one affordable unit (first band) for every this many guests. */
export const AFFORDABLE_UNITS_PER_GUESTS = 4;

export const bandOf = (unitMinor: number): BalanceBandId => (BALANCE_BANDS.find((band) => unitMinor <= band.maxMinor) ?? BALANCE_BANDS[BALANCE_BANDS.length - 1]!).id;

/** A gift counted by the balance bar: its unit price and how many units. */
export interface ChosenGift { readonly unitMinor: number; readonly quantity: number }
export interface BalanceReport {
  /** Units per band, in the order of `BALANCE_BANDS`. */
  readonly units: Readonly<Record<BalanceBandId, number>>;
  readonly totalUnits: number;
  readonly guests: number;
  /** The first band is short for this many guests: the host is told to add cheap ideas. */
  readonly needsAffordable: boolean;
  readonly affordableTarget: number;
}

/**
 * The balance of the list: gifts already on it plus the ones chosen now, by price range, against the guests confirmed or still pending
 * (declined guests give no gift). With no guests loaded or none invited the bar is shown without judging.
 */
export function balanceOf(gifts: readonly ChosenGift[], guests: number): BalanceReport {
  const units: Record<BalanceBandId, number> = { b1: 0, b2: 0, b3: 0, b4: 0 };
  let totalUnits = 0;
  for (const gift of gifts) { units[bandOf(gift.unitMinor)] += gift.quantity; totalUnits += gift.quantity; }
  const affordableTarget = guests > 0 ? Math.ceil(guests / AFFORDABLE_UNITS_PER_GUESTS) : 0;
  return { units, totalUnits, guests, needsAffordable: guests > 0 && units.b1 < affordableTarget, affordableTarget };
}

/** A product or version that is out of stock cannot be chosen. */
export const isOrderable = (stock: ProductStockState): boolean => stock !== "OUT_OF_STOCK";
/** The version the assistant preselects: the first one with stock; none for a product without versions. */
export const defaultVariant = (product: Pick<RecommendedProductCard, "variants">): string | null => product.variants.find((variant) => isOrderable(variant.stock))?.id ?? null;

/** No answer at all (offline, DNS, aborted): the write may or may not have arrived, so the retry keeps the same key. */
export const isNoAnswer = (error: unknown): boolean => !(error instanceof ApiError);
/** The request never got an answer because there was no way out (the phone has no connection), not because the server took too long. */
export const isNoConnection = (error: unknown): boolean => isNoAnswer(error) && !(error instanceof Error && error.name === "RequestTimeoutError");
/** 409 GIFT_REMOVED (gift-list 1.24.0): the first request with this key did add the gift, and somebody removed it since. The key is spent: adding it again needs a new one. */
export const isGiftRemovedSince = (error: unknown): boolean => error instanceof ApiError && error.status === 409 && problemCode(error) === "GIFT_REMOVED";
/**
 * The write MAY have been applied although the caller saw a failure: no answer at all, or a 5xx (a 504 from the gateway after the service committed).
 * Until a retry answers, the request must be repeated byte for byte with the same key; a definitive 4xx means nothing was written.
 */
export const mayHaveBeenApplied = (error: unknown): boolean => isNoAnswer(error) || (error instanceof ApiError && error.status >= 500);

export type BatchKeys = ((body: GiftBatchRequest) => string) & { /** Forgets the key of a succeeded batch (`body`), or all of them when none is given. */ readonly reset: (body?: GiftBatchRequest) => void };
/**
 * One Idempotency-Key PER body, kept while the screen lives: a retry of body A after a lost answer or a 5xx replays A's key (the server answers the stored
 * result) even after the host tried body B in between, and the same key never goes with another body (422 IDEMPOTENCY_KEY_REUSED). `reset` forgets the key
 * once the batch succeeded, so an identical body sent later is a NEW request and not a replay that creates nothing.
 */
export function createBodyKeys(newKey: () => string): BatchKeys {
  const keys = new Map<string, string>();
  const keyFor = (body: GiftBatchRequest): string => {
    const signature = JSON.stringify(body);
    let key = keys.get(signature);
    if (!key) { key = newKey(); keys.set(signature, key); }
    return key;
  };
  return Object.assign(keyFor, { reset: (body?: GiftBatchRequest): void => { if (body) keys.delete(JSON.stringify(body)); else keys.clear(); } });
}
/** gift-list 1.17.0: products of the catalog in one call, and the delivery notes of the list. The Gateway serves Gift List under `/gifts`. */
export function assistantApi(client: ApiClient) {
  const base = (celebrationId: string): string => `/gifts/celebrations/${encodeURIComponent(celebrationId)}`;
  const batch = (celebrationId: string, body: GiftBatchRequest, idempotencyKey: string) =>
    client.request<GiftBatchResult, GiftBatchRequest>(`${base(celebrationId)}/items/batch`, { method: "POST", body, headers: { "idempotency-key": idempotencyKey } });
  return {
    /**
     * A celebration that never had a gift has no list (404 GIFT_LIST_NOT_FOUND, nothing written): the list is created and the SAME request is
     * sent again with the same key. A concurrent creation (409 GIFT_LIST_EXISTS) is the list we wanted.
     */
    addBatch: async (celebrationId: string, body: GiftBatchRequest, idempotencyKey: string): Promise<GiftBatchResult> => {
      try { return await batch(celebrationId, body, idempotencyKey); } catch (error) { if (!isGiftListMissing(error)) throw error; }
      try { await giftApi(client).createList(celebrationId); } catch (error) { if (!(error instanceof ApiError && error.status === 409 && problemCode(error) === "GIFT_LIST_EXISTS")) throw error; }
      return batch(celebrationId, body, idempotencyKey);
    },
    putDeliveryNotes: (celebrationId: string, deliveryNotes: string | null) =>
      client.request<Gift["GiftListView"], Gift["GiftListDeliveryNotesRequest"]>(`${base(celebrationId)}/gift-list/delivery-notes`, { method: "PUT", body: { deliveryNotes } })
  } as const;
}
