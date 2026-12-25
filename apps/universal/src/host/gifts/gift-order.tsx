import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { isGiftUnavailable, isGiftVersionConflict, moveGift, moveShownGift, useOrderGifts, type GiftItemList, type GiftMove } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { ActionButton, Field, Notice, useStyles } from "../ui";
import { GiftErrorNotice } from "./gift-errors";

/** Where the gift stands on the list, and how to move it: one step, to either end, or to a place typed as a number (a long list). Works by touch, keyboard and reader alike. */
export function GiftOrder({ celebrationId, list, giftId }: { readonly celebrationId: string; readonly list: GiftItemList; readonly giftId: string }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const order = useOrderGifts(client, celebrationId);
  const flight = useSingleFlightGate();
  const [place, setPlace] = useState("");
  const [invalid, setInvalid] = useState(false);
  // The places the host and the guest see: a «No disponible» gift is in another section.
  const ids = list.items.filter((item) => !isGiftUnavailable(item)).map((item) => item.id);
  const position = ids.indexOf(giftId) + 1;
  const total = ids.length;
  if (position === 0 || total < 2) return null;
  const move = (to: GiftMove): void => {
    if (moveGift(ids, giftId, to) === ids || !flight.begin()) return;
    const itemIds = moveShownGift(list.items, giftId, to);
    order.mutate({ itemIds, orderVersion: list.orderVersion ?? 0 }, { onSettled: flight.end });
  };
  const jump = (): void => {
    const wanted = Number(place.trim());
    const ok = Number.isInteger(wanted) && wanted >= 1 && wanted <= total;
    setInvalid(!ok);
    if (ok) { move(wanted); setPlace(""); }
  };
  return (
    <View style={{ gap: spacing[3] }} testID="gift-order" role="region" accessibilityLabel={t("gifts.host.free.item.order")}>
      <Text role="status" accessibilityLiveRegion="polite" style={styles.body} testID="gift-position">{t("gifts.host.free.item.position", { position, total })}</Text>
      <View style={styles.row}>
        <ActionButton icon="chevronUp" variant="secondary" label={t("gifts.host.free.item.up")} disabled={position === 1} onPress={() => move("up")} testID="move-up" />
        <ActionButton icon="chevronDown" variant="secondary" label={t("gifts.host.free.item.down")} disabled={position === total} onPress={() => move("down")} testID="move-down" />
        <ActionButton icon="toTop" variant="secondary" label={t("gifts.host.free.item.first")} disabled={position === 1} onPress={() => move("first")} testID="move-first" />
        <ActionButton icon="toBottom" variant="secondary" label={t("gifts.host.free.item.last")} disabled={position === total} onPress={() => move("last")} testID="move-last" />
      </View>
      {total > 5 ? (
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing[3], maxWidth: 360 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Field label={t("gifts.host.free.item.place")} value={place} onChange={(value) => { setPlace(value); setInvalid(false); }} onSubmit={jump} keyboardType="number-pad" testID="move-place" /></View>
          <ActionButton icon="arrow" variant="secondary" label={t("gifts.host.free.item.placeGo")} onPress={jump} testID="move-go" />
        </View>
      ) : null}
      {invalid ? <Text role="alert" accessibilityRole="alert" style={styles.body}>{t("gifts.host.free.item.placeInvalid", { total })}</Text> : null}
      {order.isError ? (isGiftVersionConflict(order.error) ? <Notice kind="error">{t("gifts.host.free.item.orderConflict")}</Notice> : <GiftErrorNotice error={order.error} />) : null}
    </View>
  );
}
