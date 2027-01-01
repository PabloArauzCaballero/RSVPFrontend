import { useState, type ReactNode } from "react";
import { Image, Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { fonts, useColors } from "@rsvp/ui";
import type { GiftCatalogProduct } from "@rsvp/query-hooks";
import { useLocale, useT } from "../../platform/providers";
import { ActionButton, useStyles } from "../ui";
import { formatBs } from "./money";

/** What the host has done with a product: nothing yet, adding it, on the list already, or the last try failed (`maybe`: nobody knows whether it arrived). */
export type TileState = { readonly kind: "idle" } | { readonly kind: "adding" } | { readonly kind: "listed"; readonly giftId: string } | { readonly kind: "failed"; readonly text: string };

function Photo({ product }: { readonly product: GiftCatalogProduct }): ReactNode {
  const palette = useColors();
  const styles = useStyles();
  const t = useT();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = product.photo?.card;
  const box = { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: palette.surfaceMuted } as const;
  if (!url || url === failedUrl) return <View style={[box, { alignItems: "center", justifyContent: "center" }]}><Text style={styles.muted}>{t("gifts.host.free.catalog.noPhoto")}</Text></View>;
  return <Image source={{ uri: url }} onError={() => setFailedUrl(url)} resizeMode="cover" accessible accessibilityRole="image" accessibilityLabel={product.photo?.altText ?? t("gifts.host.free.catalog.photo", { title: product.title })} style={box} />;
}

/** One product of the catalog. The photo and the price lead; «Agregar» is one tap and the tile then says it is on the list and opens it. */
export function ProductTile({ product, state, showDelivery, onAdd, onOpen }: { readonly product: GiftCatalogProduct; readonly state: TileState; /** Only with a city chosen: without one «otra ciudad» would be false. */ readonly showDelivery: boolean; readonly onAdd: () => void; readonly onOpen: (giftId: string) => void }): ReactNode {
  const palette = useColors();
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const price = formatBs(product.price.amountMinor, locale);
  const facts = [
    product.featured ? t("gifts.host.free.catalog.sponsored") : null,
    product.stock === "MADE_TO_ORDER" ? t("gifts.host.free.catalog.madeToOrder") : null,
    showDelivery ? t(product.deliversToCity ? "gifts.host.free.catalog.deliveryHere" : "gifts.host.free.catalog.deliveryOther") : null
  ].filter((fact): fact is string => fact !== null);
  return (
    <View testID={`product-${product.listingId}`} style={{ flex: 1, minWidth: 0, gap: spacing[2], justifyContent: "space-between" }}>
      <View style={{ gap: spacing[2] }}>
        <Photo product={product} />
        <View style={{ gap: spacing[1] }}>
          <Text style={{ color: palette.text, fontSize: 18, lineHeight: 22, fontWeight: "500", fontFamily: fonts.display, fontVariant: ["tabular-nums"] }}>{price}</Text>
          <Text accessibilityRole="header" aria-level={3} style={styles.itemTitle} numberOfLines={2}>{product.title}</Text>
          <Text style={styles.muted} numberOfLines={1}>{t("gifts.host.free.catalog.provider", { name: product.provider.name })}</Text>
          {facts.length > 0 ? <Text style={styles.muted}>{facts.join(" · ")}</Text> : null}
        </View>
      </View>
      <View style={{ gap: spacing[1] }}>
        {state.kind === "listed" ? <Text style={[styles.itemTitle, { color: palette.success }]} testID={`listed-${product.listingId}`}>{t("gifts.host.free.catalog.listed")}</Text> : null}
        {state.kind === "failed" ? <Text role="alert" accessibilityRole="alert" style={[styles.muted, { color: palette.danger }]} testID={`add-error-${product.listingId}`}>{state.text}</Text> : null}
        {state.kind === "listed"
          ? <ActionButton icon="arrow" variant="secondary" label={t("gifts.host.free.catalog.open")} accessibilityLabel={t("gifts.host.free.catalog.openFor", { title: product.title })} onPress={() => onOpen(state.giftId)} testID={`open-${product.listingId}`} />
          : <ActionButton icon={state.kind === "failed" ? "refresh" : "plus"} variant="secondary" busy={state.kind === "adding"} label={t(state.kind === "failed" ? "gifts.host.free.catalog.retry" : "gifts.host.free.catalog.add")} accessibilityLabel={t("gifts.host.free.catalog.addFor", { title: product.title, price })} onPress={onAdd} testID={`add-${product.listingId}`} />}
      </View>
    </View>
  );
}
