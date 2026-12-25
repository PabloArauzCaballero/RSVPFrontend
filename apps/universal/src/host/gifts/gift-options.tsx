import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { SwitchRow, useColors } from "@rsvp/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { MAX_GIFT_QUANTITY, isOrderable, type GiftCatalogProduct } from "@rsvp/query-hooks";
import { useLocale, useT } from "../../platform/providers";
import { useStyles } from "../ui";
import { formatBs } from "./money";

const TOUCH = 44;

/** How many units the host wants, never below the ones somebody already reserved. The signs are drawn, not typed: they are marks, not text. */
export function QuantityStepper({ value, min, onChange, disabled = false }: { readonly value: number; readonly min: number; readonly onChange: (next: number) => void; readonly disabled?: boolean }): ReactNode {
  const palette = useColors();
  const styles = useStyles();
  const t = useT();
  const button = (label: string, next: number, off: boolean, testID: string, plus: boolean): ReactNode => (
    <Pressable role="button" accessibilityRole="button" accessibilityLabel={label} aria-disabled={off || disabled} disabled={off || disabled} onPress={() => onChange(next)} testID={testID}
      style={[styles.choice, { minWidth: TOUCH, minHeight: TOUCH, alignItems: "center" }, off && styles.buttonDisabled]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 14, height: 14, alignItems: "center", justifyContent: "center" }}>
        <View style={{ position: "absolute", width: 14, height: 2, borderRadius: 1, backgroundColor: palette.text }} />
        {plus ? <View style={{ position: "absolute", width: 2, height: 14, borderRadius: 1, backgroundColor: palette.text }} /> : null}
      </View>
    </Pressable>
  );
  return (
    <View role="group" accessibilityLabel={t("gifts.host.free.options.quantity")} style={{ gap: spacing[1] }}>
      <Text style={styles.label}>{t("gifts.host.free.options.quantity")}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[3] }}>
        {button(t("gifts.host.free.options.less"), value - 1, value <= min, "quantity-less", false)}
        <Text aria-live="polite" accessibilityLiveRegion="polite" accessibilityLabel={t("gifts.host.free.options.value", { count: value })} style={[styles.itemTitle, { minWidth: 32, textAlign: "center" }]} testID="quantity">{value}</Text>
        {button(t("gifts.host.free.options.more"), value + 1, value >= MAX_GIFT_QUANTITY, "quantity-more", true)}
      </View>
      {min > 1 && value === min ? <Text style={styles.muted}>{t("gifts.host.free.options.floor", { count: min })}</Text> : value >= MAX_GIFT_QUANTITY ? <Text style={styles.muted}>{t("gifts.host.free.options.help", { min: 1, max: MAX_GIFT_QUANTITY })}</Text> : null}
    </View>
  );
}

/** «Se puede regalar entre varios». Closed while somebody holds the gift: changing it would change what they reserved. */
export function GroupSwitch({ value, inUse, onChange, disabled = false }: { readonly value: boolean; readonly inUse: boolean; readonly onChange: (next: boolean) => void; readonly disabled?: boolean }): ReactNode {
  const t = useT();
  return <SwitchRow label={t("gifts.host.free.options.group")} hint={t(inUse ? "gifts.host.free.options.groupInUse" : "gifts.host.free.options.groupHelp")} value={value} disabled={inUse || disabled} onChange={onChange} testID="gift-group" />;
}

/** The versions of a partner product (size, color). A sold-out one is listed and cannot be chosen. */
export function VersionChoice({ product, value, onChange, disabled = false }: { readonly product: Pick<GiftCatalogProduct, "variants">; readonly value: string | null; readonly onChange: (next: string) => void; readonly disabled?: boolean }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  return (
    <View role="radiogroup" accessibilityRole="radiogroup" accessibilityLabel={t("gifts.host.free.options.version")} style={{ gap: spacing[2] }}>
      <Text style={styles.label}>{t("gifts.host.free.options.version")}</Text>
      <View style={styles.row}>
        {product.variants.map((variant) => {
          const on = variant.id === value;
          const off = disabled || (!isOrderable(variant.stock) && !on);
          const text = isOrderable(variant.stock) ? t("gifts.host.free.options.versionOption", { label: variant.label, price: formatBs(variant.price.amountMinor, locale) }) : t("gifts.host.free.options.versionOut", { label: variant.label });
          return (
            <Pressable key={variant.id} role="radio" accessibilityRole="radio" aria-checked={on} aria-disabled={off} disabled={off} accessibilityLabel={text} onPress={() => onChange(variant.id)} testID={`variant-${variant.id}`}
              style={[styles.choice, { borderRadius: radius.md }, on && styles.choiceSelected, off && styles.buttonDisabled]}>
              <Text style={[styles.body, on && { fontWeight: "600" }]}>{text}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
