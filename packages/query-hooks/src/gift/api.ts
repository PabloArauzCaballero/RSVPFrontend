import { ApiError, type ApiClient } from "@rsvp/api-client";
import type { AddGiftInput, GiftItem, GiftItemList, GiftReservation, ReservationList, ReservationStatus, ReserveGiftInput, GiftSettings, UpdateGiftSettingsInput } from "./types.js";

import type { GiftItemPatch, GiftOrder, GiftOrderInput } from "./free-gifts.js";

/** Gateway: Gift List is served under `/gifts` (Kong strips the prefix). */
const BASE = "/gifts/celebrations";
const bearer = (token: string | undefined): HeadersInit => (token ? { authorization: `Bearer ${token}` } : {});

export const problemCode = (error: unknown): string | undefined => (error instanceof ApiError ? error.problem?.code : undefined);
export const isGiftListMissing = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 404 && problemCode(error) === "GIFT_LIST_NOT_FOUND";

/** L4 · Gift answers bounded pages (Gift List 1.12.0). The lists read here are whole, so they follow nextCursor up to this many pages. */
const PAGE_SIZE = 200;
const MAX_PAGES = 50;
const pageQuery = (cursor: string | undefined, extra: Readonly<Record<string, string>> = {}): string =>
  `?${new URLSearchParams({ ...extra, limit: String(PAGE_SIZE), ...(cursor ? { cursor } : {}) }).toString()}`;
/**
 * Reads every page into one list. A server before 1.12.0 ignores limit/cursor and sends no nextCursor, so one call is enough;
 * more than MAX_PAGES pages is a broken cursor, and failing loudly beats showing a list silently cut short.
 */
async function allPages<TPage extends { readonly items: readonly unknown[]; readonly nextCursor?: string | null }>(read: (cursor?: string) => Promise<TPage>): Promise<TPage> {
  let page = await read();
  const items = [...page.items];
  for (let pages = 1; page.nextCursor; pages++) {
    if (pages >= MAX_PAGES) throw new Error("Gift list pagination did not end.");
    page = await read(page.nextCursor);
    items.push(...page.items);
  }
  return { ...page, items, nextCursor: null };
}

/**
 * Guest calls carry the guest's credential as Bearer; the host's calls use the session. `credential` set means "send exactly this
 * token and never the stored session" (auth:false), so a guest page never leaks or needs a host session.
 */
export function giftApi(client: ApiClient) {
  // undefined = the host session; null = anonymous (no refresh attempt); string = exactly that guest bearer.
  const withCredential = (credential?: string | null) => (credential === undefined ? {} : { auth: false as const, headers: bearer(credential ?? undefined) });
  return {
    list: (celebrationId: string, credential?: string | null, signal?: AbortSignal) =>
      allPages((cursor) => client.request<GiftItemList>(`${BASE}/${celebrationId}/items${pageQuery(cursor)}`, { signal, ...withCredential(credential) })),
    createList: (celebrationId: string) => client.request<unknown>(`${BASE}/${celebrationId}/gift-list`, { method: "POST" }),
    add: (celebrationId: string, body: AddGiftInput, idempotencyKey: string) => client.request<GiftItem, AddGiftInput>(`${BASE}/${celebrationId}/items`, { method: "POST", body, headers: { "idempotency-key": idempotencyKey } }),
    reserve: (celebrationId: string, giftItemId: string, body: ReserveGiftInput, credential: string | null | undefined, idempotencyKey: string) =>
      client.request<GiftReservation, ReserveGiftInput>(`${BASE}/${celebrationId}/items/${giftItemId}/reservations`, { method: "POST", body, ...withCredential(credential), headers: { ...bearer(credential ?? undefined), "idempotency-key": idempotencyKey } }),
    reservations: (celebrationId: string, status?: ReservationStatus) =>
      allPages((cursor) => client.request<ReservationList>(`${BASE}/${celebrationId}/reservations${pageQuery(cursor, status ? { status } : {})}`)),
    approve: (celebrationId: string, reservationId: string) => client.request<GiftReservation>(`${BASE}/${celebrationId}/reservations/${reservationId}/approve`, { method: "POST" }),
    reject: (celebrationId: string, reservationId: string) => client.request<GiftReservation>(`${BASE}/${celebrationId}/reservations/${reservationId}/reject`, { method: "POST" }),
    /** D-3 · the guest (their own, with `credential`) or the host (session, `credential` undefined) cancels an active reservation. */
    cancel: (celebrationId: string, reservationId: string, credential: string | null | undefined, idempotencyKey: string) =>
      client.request<GiftReservation>(`${BASE}/${celebrationId}/reservations/${reservationId}/cancel`, { method: "POST", ...withCredential(credential), headers: { ...bearer(credential ?? undefined), "idempotency-key": idempotencyKey } }),
    /** The guest's own reservations (any status); only with the guest's link credential. */
    myReservations: (celebrationId: string, credential: string, signal?: AbortSignal) => client.request<ReservationList>(`${BASE}/${celebrationId}/my-reservations`, { signal, ...withCredential(credential) }),
    settings: (celebrationId: string) => client.request<GiftSettings>(`${BASE}/${celebrationId}/gift-settings`),
    updateSettings: (celebrationId: string, body: UpdateGiftSettingsInput) => client.request<GiftSettings, UpdateGiftSettingsInput>(`${BASE}/${celebrationId}/gift-settings`, { method: "PUT", body }),
    approveExternal: (celebrationId: string, giftItemId: string) => client.request<GiftItem>(`${BASE}/${celebrationId}/items/${giftItemId}/approve`, { method: "POST" }),
    rejectExternal: (celebrationId: string, giftItemId: string) => client.request<GiftItem>(`${BASE}/${celebrationId}/items/${giftItemId}/reject`, { method: "POST" }),
    /** Gift List 1.23.0 · removeGiftItem: any gift. 204 (also when it already was not there); 409 GIFT_HAS_RESERVATIONS until the host confirms. */
    remove: (celebrationId: string, giftItemId: string, cancelReservations: boolean) => client.request<void>(`${BASE}/${celebrationId}/items/${giftItemId}${cancelReservations ? "?cancelReservations=true" : ""}`, { method: "DELETE" }),
    /** Gift List 1.23.0 · updateGiftItem: only the fields that change, with the `version` that was read. 409 GIFT_VERSION_CONFLICT when somebody saved first. */
    update: (celebrationId: string, giftItemId: string, body: GiftItemPatch) => client.request<GiftItem, GiftItemPatch>(`${BASE}/${celebrationId}/items/${giftItemId}`, { method: "PATCH", body }),
    /** Gift List 1.23.0 · orderGiftList: the whole list in its new order. 409 GIFT_ORDER_CONFLICT when somebody ordered it first. */
    putOrder: (celebrationId: string, body: GiftOrderInput) => client.request<GiftOrder, GiftOrderInput>(`${BASE}/${celebrationId}/gift-list/order`, { method: "PUT", body })
  } as const;
}

/** Retry only after Gift confirmed that the first POST wrote no item because the list was missing. */
export async function addGiftWithList(client: ApiClient, celebrationId: string, body: AddGiftInput, idempotencyKey: string): Promise<GiftItem> {
  const api = giftApi(client);
  try {
    return await api.add(celebrationId, body, idempotencyKey);
  } catch (error) {
    if (!isGiftListMissing(error)) throw error;
  }

  try {
    await api.createList(celebrationId);
  } catch (error) {
    // Another submission may have created the unique list after the first POST.
    if (!(error instanceof ApiError && error.status === 409 && problemCode(error) === "GIFT_LIST_EXISTS")) throw error;
  }

  return api.add(celebrationId, body, idempotencyKey);
}
