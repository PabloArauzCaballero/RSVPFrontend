import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { useHostProviderCategories, type Celebration, type HostProviderCategory } from "@rsvp/query-hooks";
import { fonts, useColors } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { HOST_ROUTES, hostProvidersListPath, withCelebration } from "../routes";
import { useStyles } from "../ui";
import { TextAction } from "../guests/parts";
import { CATEGORY_TILE_SIZE } from "./category-art";
import { CategoryTile, celebrationCity, cityName, MIN_TOUCH } from "./parts";

/**
 * P2 · «Proveedores para tu evento» on the host's Inicio: a row of the categories that matter for this kind of event, with how many providers each has in the
 * celebration's city (Provider Catalog 3.17.0, `view=host`: not switched off with the guest tab). A category opens the full screen already filtered. With nothing in
 * the city it offers the whole country; a failure says so with a retry and never hides the rest of Inicio. This replaces «Ver proveedores como mis invitados», which
 * left the app for the public site.
 */

const CARD_WIDTH = CATEGORY_TILE_SIZE + spacing[8];

function CategoryCard({ category, onPress }: { readonly category: HostProviderCategory; readonly onPress: () => void }): ReactNode {
  const palette = useColors();
  const t = useT();
  const count = t("host.providers.home.count", { count: category.count });
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={t("host.providers.home.openCategory", { name: category.name, count })} onPress={onPress} testID={`home-category-${category.code}`}
      style={({ pressed }) => ({ width: CARD_WIDTH, minHeight: MIN_TOUCH, alignItems: "center", gap: spacing[2], paddingVertical: spacing[3], paddingHorizontal: spacing[2], borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: pressed ? palette.surfaceMuted : palette.surface })}
    >
      <CategoryTile slug={category.slug} name={category.name} />
      <Text numberOfLines={2} style={{ color: palette.text, fontFamily: fonts.sans, fontSize: 14, lineHeight: 18, fontWeight: "600", textAlign: "center" }}>{category.name}</Text>
      <Text numberOfLines={1} style={{ color: palette.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, fontVariant: ["tabular-nums"] }}>{count}</Text>
    </Pressable>
  );
}

export function HostProvidersSection({ celebration, onNavigate }: { readonly celebration: Celebration; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const locale = useLocale();
  const client = useApiClient();
  const home = celebrationCity(celebration);
  // «Ver en todo el país» is the host's choice for this visit; the celebration's city stays the default.
  const [wide, setWide] = useState(false);
  const city = wide ? undefined : home;
  const categories = useHostProviderCategories(client, { eventType: celebration.eventTypeCode, ...(city ? { city } : {}), locale });
  const items = categories.data ?? [];
  const where = city ? t("host.providers.home.inCity", { city: cityName(city) }) : t("host.providers.home.nationwide");
  const open = (category?: string): void => onNavigate(hostProvidersListPath(celebration.id, { ...(category ? { category } : {}), ...(home ? { city: city ?? "" } : {}) }));

  let body: ReactNode;
  if (categories.isPending) {
    body = (
      <View role="status" aria-busy accessibilityLabel={t("host.providers.home.loading")} style={{ flexDirection: "row", gap: spacing[3] }} testID="home-providers-loading">
        {[0, 1, 2].map((key) => <View key={key} style={{ width: CARD_WIDTH, height: CATEGORY_TILE_SIZE + 72, borderRadius: radius.lg, backgroundColor: palette.surfaceMuted }} />)}
      </View>
    );
  } else if (categories.isError && !items.length) {
    body = (
      <View style={{ gap: spacing[2] }} testID="home-providers-error">
        <Text role="alert" style={styles.muted}>{t("host.providers.home.error")}</Text>
        <TextAction label={t("host.providers.home.retry")} onPress={() => { void categories.refetch(); }} testID="home-providers-retry" />
      </View>
    );
  } else if (!items.length) {
    body = city ? (
      <View style={{ gap: spacing[2] }} testID="home-providers-empty-city">
        <Text style={styles.itemTitle}>{t("host.providers.home.emptyCityTitle", { city: cityName(city) })}</Text>
        <Text style={styles.muted}>{t("host.providers.home.emptyCityBody")}</Text>
        <TextAction label={t("host.providers.home.widen")} onPress={() => setWide(true)} testID="home-providers-widen" />
      </View>
    ) : (
      <View style={{ gap: spacing[2] }} testID="home-providers-empty">
        <Text style={styles.itemTitle}>{t("host.providers.home.emptyTitle")}</Text>
        <Text style={styles.muted}>{t("host.providers.home.emptyBody")}</Text>
      </View>
    );
  } else {
    body = (
      <View role="list" aria-label={t("host.providers.home.categoriesLabel")} testID="home-providers-row">
        {/* Bleeds to the card's edges so the next card always peeks: the row reads as scrollable without an arrow. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing[5] }} contentContainerStyle={{ gap: spacing[3], paddingHorizontal: spacing[5] }}>
          {items.map((category) => <View key={category.code} role="listitem"><CategoryCard category={category} onPress={() => open(category.slug)} /></View>)}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.card} testID="home-providers">
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.providers.home.title")}</Text>
        {/* Where the row looks: said only above a row (or while it loads). An empty city has its own sentence below, never a contradicting subtitle. */}
        {items.length || categories.isPending ? <Text style={styles.muted} testID="home-providers-where">{where}</Text> : null}
      </View>
      {body}
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing[5], rowGap: spacing[1] }}>
        {items.length ? <TextAction label={t("host.providers.home.seeAll")} onPress={() => open()} testID="home-providers-see-all" /> : null}
        {wide && home ? <TextAction label={t("host.providers.home.onlyCity", { city: cityName(home) })} onPress={() => setWide(false)} testID="home-providers-only-city" /> : null}
        <TextAction label={t("host.providers.home.myQuotes")} onPress={() => onNavigate(withCelebration(HOST_ROUTES.providerQuotes, celebration.id))} testID="home-providers-my-quotes" />
      </View>
    </View>
  );
}
