import { useState, type ReactNode } from "react";
import { removalNeedsConfirmation, useHostReservations, useRemoveGiftItem, type GiftItem } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { ConfirmDialog } from "../ui";
import { GiftErrorNotice } from "./gift-errors";

/**
 * The question before a gift leaves the list. A gift somebody reserved says so, and only then the request confirms that those reservations are cancelled.
 * It promises only what always happens: each guest reads it on their own page; whether an e-mail also goes out depends on what they left. If somebody reserves it while the question is open the server refuses, and the same dialog asks again with the new facts.
 */
export function RemoveGiftDialog({ celebrationId, target, onClose, onRemoved }: { readonly celebrationId: string; readonly target: GiftItem | null; readonly onClose: () => void; readonly onRemoved: (item: GiftItem) => void }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const remove = useRemoveGiftItem(client, celebrationId);
  const reservations = useHostReservations(client, target ? celebrationId : undefined);
  const flight = useSingleFlightGate();
  const [told, setTold] = useState<{ readonly id: string; readonly count: number } | null>(null);
  const known = (reservations.data?.items ?? []).filter((entry) => entry.itemId === target?.id && (entry.status === "PENDING_REVIEW" || entry.status === "COMMITTED")).length;
  const held = target && (target.status === "PENDING_REVIEW" || target.status === "COMMITTED") ? 1 : 0;
  const active = target ? Math.max(known, told?.id === target.id ? told.count : 0, held) : 0;
  const close = (): void => { setTold(null); remove.reset(); onClose(); };
  const confirm = (): void => {
    if (!target || !flight.begin()) return;
    remove.mutate({ giftItemId: target.id, cancelReservations: active > 0 }, {
      onSuccess: () => { setTold(null); onRemoved(target); },
      onError: (error) => { const count = removalNeedsConfirmation(error); if (count !== undefined) setTold({ id: target.id, count: Math.max(1, count) }); },
      onSettled: flight.end
    });
  };
  return (
    <ConfirmDialog visible={target !== null} danger busy={remove.isPending} onCancel={close} onConfirm={confirm} confirmTestID="remove-confirm" cancelTestID="remove-keep" cancelLabel={t("gifts.host.free.item.keep")}
      title={target ? t(active > 0 ? "gifts.host.free.item.confirmReservedTitle" : "gifts.host.free.item.confirmTitle", { title: target.title }) : ""}
      body={active > 0 ? t("gifts.host.free.item.confirmReservedBody", { count: active }) : t("gifts.host.free.item.confirmBody")}
      confirmLabel={active > 0 ? t("gifts.host.free.item.confirmReserved", { count: active }) : t("gifts.host.free.item.confirm")}>
      <GiftErrorNotice error={remove.error} />
    </ConfirmDialog>
  );
}
