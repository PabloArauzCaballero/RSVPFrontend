import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useColors } from "@rsvp/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { BALANCE_BANDS, balanceOf, effectivePrice, useGuestSummary, type GiftItem } from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { ActionButton, useStyles } from "../ui";
import { bandText, formatBs } from "./money";

const BAR_HEIGHT = 8;

/**
 * «Precios de tu lista»: how many gifts there are at each price and, when the host invited people, whether the affordable ones are few for them. It only
 * informs. A gift without a price is said apart, never counted as Bs 0. Every row carries its words and its count; the bars are decoration.
 */
export function BalanceCard({ celebrationId, items, onSeeCheap }: { readonly celebrationId: string; readonly items: readonly GiftItem[]; readonly onSeeCheap: () => void }): ReactNode {
  const palette = useColors();
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const summary = useGuestSummary(client, celebrationId);
  const live = items.filter((item) => item.status !== "REJECTED");
  const priced = live.flatMap((item) => { const price = effectivePrice(item); return price ? [{ unitMinor: price.amountMinor, quantity: item.quantity ?? 1 }] : []; });
  const guests = summary.data ? summary.data.confirmed + summary.data.pending : 0;
  if (priced.length === 0) return null;
  const report = balanceOf(priced, guests);
  const widest = Math.max(1, ...BALANCE_BANDS.map((band) => report.units[band.id]));
  const have = report.units.b1;
  const words = { have, max: formatBs(BALANCE_BANDS[0].maxMinor, locale), guests: t("gifts.host.free.balance.guestsCount", { count: guests }) };
  const unpriced = live.length - priced.length;
  return (
    <View testID="gift-balance" style={styles.card}>
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("gifts.host.free.balance.title")}</Text>
        <Text style={styles.muted}>{t("gifts.host.free.balance.intro")}</Text>
      </View>
      {BALANCE_BANDS.map((band) => {
        const label = bandText(t, locale, band.id);
        const count = t("gifts.host.free.balance.units", { count: report.units[band.id] });
        return (
          <View key={band.id} testID={`balance-${band.id}`} accessible accessibilityLabel={`${label}: ${count}`} style={{ gap: spacing[1], maxWidth: 720 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: spacing[3] }}>
              <Text style={styles.body}>{label}</Text>
              <Text style={[styles.body, { fontVariant: ["tabular-nums"] }]}>{count}</Text>
            </View>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: BAR_HEIGHT, borderRadius: radius.full, backgroundColor: palette.border, overflow: "hidden" }}>
              <View style={{ height: BAR_HEIGHT, width: `${Math.round((report.units[band.id] / widest) * 100)}%`, backgroundColor: palette.primary }} />
            </View>
          </View>
        );
      })}
      {unpriced > 0 ? <Text style={styles.muted} testID="balance-unpriced">{t("gifts.host.free.balance.unpriced", { count: unpriced })}</Text> : null}
      {guests > 0 ? <Text style={styles.body} testID="balance-sentence">{report.needsAffordable ? (have === 0 ? t("gifts.host.free.balance.needNone", words) : t("gifts.host.free.balance.need", { ...words, count: have })) : t("gifts.host.free.balance.ok")}</Text> : null}
      {report.needsAffordable ? <View style={styles.row}><ActionButton icon="search" variant="secondary" label={t("gifts.host.free.balance.seeCheap", { max: words.max })} onPress={onSeeCheap} testID="balance-see-cheap" /></View> : null}
    </View>
  );
}
