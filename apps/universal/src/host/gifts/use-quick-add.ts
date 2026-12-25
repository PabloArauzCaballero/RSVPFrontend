import { useCallback, useRef, useState } from "react";
import { createBodyKeys, isNoConnection, mayHaveBeenApplied, newIdempotencyKey, problemCode, quickAddEntry, useAddGiftBatch, type GiftCatalogProduct, type GiftItem } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../../platform/providers";
import { giftErrorKey } from "./gift-errors";
import type { TileState } from "./product-tile";

interface Added { readonly giftId: string; readonly at: number }

/**
 * «Agregar» in one tap, for as many products as the host likes at the same time: each has its own request, its own state and its own Idempotency-Key,
 * which a retry after a lost answer repeats, so a gift is never added twice. `listed` is the list as the server last answered it.
 */
export function useQuickAdd({ celebrationId, listed, listReadAt }: { readonly celebrationId: string; readonly listed: readonly GiftItem[]; /** When `listed` was read: a gift added after that is on the list although it is not in it yet. */ readonly listReadAt: number }): {
  readonly stateOf: (listingId: string) => TileState; readonly add: (product: GiftCatalogProduct, idea?: string) => void; readonly added: number; readonly last: string | null;
} {
  const client = useApiClient();
  const t = useT();
  const [keys] = useState(() => createBodyKeys(newIdempotencyKey));
  const batch = useAddGiftBatch(client, celebrationId, keys);
  const send = batch.mutateAsync;
  const flying = useRef(new Set<string>());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<Readonly<Record<string, string>>>({});
  const [added, setAdded] = useState<Readonly<Record<string, Added>>>({});
  const [last, setLast] = useState<string | null>(null);

  const add = useCallback((product: GiftCatalogProduct, idea?: string): void => {
    const id = product.listingId;
    if (flying.current.has(id)) return;
    flying.current.add(id);
    setBusy(new Set(flying.current));
    setFailed(({ [id]: _gone, ...rest }) => rest);
    void send({ items: [quickAddEntry(product, idea)] }).then((result) => {
      const gift = result.items[0];
      if (gift) setAdded((current) => ({ ...current, [id]: { giftId: gift.id, at: Date.now() } }));
      setLast(product.title);
    }, (error: unknown) => {
      const known = giftErrorKey(problemCode(error));
      setFailed((current) => ({ ...current, [id]: mayHaveBeenApplied(error) ? t(isNoConnection(error) ? "gifts.host.free.catalog.maybeAddedOffline" : "gifts.host.free.catalog.maybeAdded") : known ? t(known) : t("gifts.host.free.catalog.addFailed") }));
    }).finally(() => { flying.current.delete(id); setBusy(new Set(flying.current)); });
  }, [send, t]);

  const stateOf = (listingId: string): TileState => {
    if (busy.has(listingId)) return { kind: "adding" };
    const onList = listed.find((item) => item.productListingId === listingId && item.status !== "REJECTED");
    if (onList) return { kind: "listed", giftId: onList.id };
    const mine = added[listingId];
    if (mine && mine.at > listReadAt) return { kind: "listed", giftId: mine.giftId };
    const text = failed[listingId];
    return text ? { kind: "failed", text } : { kind: "idle" };
  };
  return { stateOf, add, added: Object.keys(added).length, last };
}
