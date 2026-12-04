import { useId, useMemo, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { useHostFeaturedProviders, useHostProviderCategories, type Celebration, type HostProviderCard, type HostProviderCategory } from "@rsvp/query-hooks";
import { fonts, useColors } from "@rsvp/ui";
import { SettingsRow } from "../../account/profile/rows";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { HOST_ROUTES, hostProviderPath, hostProvidersListPath, withCelebration } from "../routes";
import { useCompact, useStyles } from "../ui";
import { TextAction } from "../guests/parts";
import { CATEGORY_TILE_SIZE } from "./category-art";
import { CategoryTile, celebrationCity, cityName, MIN_TOUCH, ProviderPicture } from "./parts";

/**
 * P2 + V-P (V16–V22) · «Proveedores para tu evento» on the host's Inicio. It looks in the celebration's city first («Proveedores en <ciudad>»); when the city has
 * nobody yet it falls back to the whole country by itself and says so in one honest sentence. A celebration without a known city reads «de toda Bolivia».
 * Every read is Provider Catalog 3.17.0 with `view=host` (BE #213): the categories come with their count in the scope and only with providers (V20: the service
 * already leaves the empty ones out, and the row drops a zero anyway). «Destacados» (V19, decision of Pablo 2026-12-04) shows only providers with a paid plan
 * and an uploaded photo of their work, in the city first and then the whole country; with none anywhere the row is not drawn. The two rows scroll sideways
 * under the finger: equal cards whose width is worked out from the space so the next card always shows a slice (V16, V17), and every card tells a screen
 * reader «Desliza para ver más» (web: aria-describedby; iOS/Android: accessibilityHint). «Ver todos» and «Mis cotizaciones» are full rows of at least 52 pt (V18).
 * No movement: nothing enters, slides or plays by itself (rsvp-motion-design: Operate surface, the row moves only under the finger).
 */

/** The share of the next card left in view so the row reads as one to slide. */
const PEEK = 0.4;
const NAME_LINE = 18;

/**
 * The width of each card of a sideways row so that `k` cards fit whole and the next one shows PEEK of itself. `space` is what the row has from the first card
 * to the right edge of the screen; the largest `k` that keeps the card at least `min` wins, and the card never grows past `max`. Exported for the test.
 */
export function peekCardWidth(space: number, gap: number, min: number, max: number): number {
  if (!(space > 0)) return min;
  for (let fit = 6; fit >= 1; fit -= 1) {
    const width = (space - fit * gap) / (fit + PEEK);
    if (width >= min) return Math.floor(Math.min(width, max));
  }
  return min;
}

/** What a card of a sliding row tells a screen reader after its name: the hint is read on iOS/Android, and the browser reads the hidden text it points to. */
interface SwipeHint { readonly text: string; readonly id: string }
const hintProps = (hint: SwipeHint) => ({ accessibilityHint: hint.text, "aria-describedby": hint.id });

function CategoryCard({ category, width, hint, onPress }: { readonly category: HostProviderCategory; readonly width: number; readonly hint: SwipeHint; readonly onPress: () => void }): ReactNode {
  const palette = useColors();
  const t = useT();
  const count = t("host.providers.home.count", { count: category.count });
  const tile = Math.min(width - spacing[8], width >= 128 ? 88 : CATEGORY_TILE_SIZE);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={t("host.providers.home.openCategory", { name: category.name, count })} {...hintProps(hint)} onPress={onPress} testID={`home-category-${category.code}`}
      style={({ pressed }) => ({ flex: 1, width, minHeight: MIN_TOUCH, alignItems: "center", gap: spacing[2], paddingVertical: spacing[3], paddingHorizontal: spacing[2], borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: pressed ? palette.surfaceMuted : palette.surface })}
    >
      <CategoryTile slug={category.slug} name={category.name} size={tile} />
      {/* Two lines kept even when the name needs one, so every card of the row has its name, and its count, at the same height. */}
      <Text numberOfLines={2} style={{ alignSelf: "stretch", minHeight: NAME_LINE * 2, color: palette.text, fontFamily: fonts.sans, fontSize: 14, lineHeight: NAME_LINE, fontWeight: "600", textAlign: "center" }}>{category.name}</Text>
      <Text numberOfLines={1} style={{ color: palette.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: NAME_LINE, fontVariant: ["tabular-nums"], textAlign: "center" }}>{count}</Text>
    </Pressable>
  );
}

function ProviderCard({ card, categoryName, width, hint, onPress }: { readonly card: HostProviderCard; readonly categoryName: string | undefined; readonly width: number; readonly hint: SwipeHint; readonly onPress: () => void }): ReactNode {
  const palette = useColors();
  const t = useT();
  const name = card.providerName ?? card.name;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={t("host.providers.home.openProvider", { name, category: categoryName ?? "", city: card.city })} {...hintProps(hint)} onPress={onPress} testID={`home-featured-${card.providerSlug}`}
      style={({ pressed }) => ({ flex: 1, width, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: pressed ? palette.surfaceMuted : palette.surface, overflow: "hidden" })}
    >
      <ProviderPicture uri={card.imageUrl} name={name} width="100%" height={Math.round((width * 2) / 3)} />
      <View style={{ padding: spacing[3], gap: spacing[1] }}>
        <Text numberOfLines={2} style={{ color: palette.text, fontFamily: fonts.sans, fontSize: 15, lineHeight: 20, fontWeight: "600" }}>{name}</Text>
        {/* Category and city on their own lines: a long city («Santa Cruz de la Sierra») never pushes the category's separator to the end of a line. */}
        {categoryName ? <Text numberOfLines={1} style={{ color: palette.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: NAME_LINE }}>{categoryName}</Text> : null}
        <Text numberOfLines={1} style={{ color: palette.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: NAME_LINE }}>{card.city}</Text>
      </View>
    </Pressable>
  );
}

/**
 * A row that slides sideways and bleeds to the card's edges, so the slice of the next card reaches the screen's edge. The hint's text is kept out of view and
 * out of the reading order (it would be read twice); the cards point to it.
 */
function SlideRow({ label, testID, bleed, gap, hint, children }: { readonly label: string; readonly testID: string; readonly bleed: number; readonly gap: number; readonly hint: SwipeHint; readonly children: ReactNode }): ReactNode {
  return (
    <View role="list" aria-label={label} testID={testID}>
      <Text nativeID={hint.id} aria-hidden style={{ display: "none" }} testID={`${testID}-hint`}>{hint.text}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -bleed }} contentContainerStyle={{ gap, paddingHorizontal: bleed }}>
        {children}
      </ScrollView>
    </View>
  );
}

export function HostProvidersSection({ celebration, onNavigate }: { readonly celebration: Celebration; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const locale = useLocale();
  const client = useApiClient();
  const compact = useCompact();
  const hintBase = useId();
  const swipe = t("host.providers.home.swipeHint");
  const categoryHint: SwipeHint = { text: swipe, id: `${hintBase}-categories-hint` };
  const featuredHint: SwipeHint = { text: swipe, id: `${hintBase}-featured-hint` };
  const eventType = celebration.eventTypeCode;
  const home = celebrationCity(celebration);

  // V21 · the celebration's city first; the whole country only when the city has nobody yet (or the celebration names no city).
  const local = useHostProviderCategories(client, { eventType, ...(home ? { city: home } : {}), locale });
  const cityIsEmpty = Boolean(home) && local.isSuccess && !local.isPlaceholderData && local.data.length === 0;
  const country = useHostProviderCategories(client, { eventType, locale }, cityIsEmpty);
  const active = cityIsEmpty ? country : local;
  const scope = cityIsEmpty ? undefined : home;
  const items = useMemo(() => (active.data ?? []).filter((category) => category.count > 0), [active.data]);
  const names = useMemo(() => Object.fromEntries(items.map((category) => [category.code, category.name])), [items]);

  // «Destacados»: in the same scope as the categories; the hook itself widens to the country when the city has no paid provider with a photo.
  const featured = useHostFeaturedProviders(client, { eventType, ...(scope ? { city: scope } : {}), locale }, items.length > 0);
  const highlighted = featured.data ?? [];

  // The rows measure the card's inside once laid out; until then the cards take their smallest width.
  const [inner, setInner] = useState(0);
  const bleed = compact ? spacing[5] : spacing[8];
  // The card's padding is `bleed` on each side, plus its 1 pt border.
  const onLayout = (event: LayoutChangeEvent): void => setInner(Math.max(0, Math.round(event.nativeEvent.layout.width - 2 * (bleed + 1))));
  const gap = spacing[3];
  const categoryWidth = peekCardWidth(inner + bleed, gap, 112, 140);
  const providerWidth = peekCardWidth(inner + bleed, gap, 220, 280);

  // The list screen keeps the scope: the celebration's city, or the whole country when the row fell back to it.
  const listCity = home ? { city: scope ?? "" } : {};
  const open = (category?: string): void => onNavigate(hostProvidersListPath(celebration.id, { ...(category ? { category } : {}), ...listCity }));
  const openProvider = (card: HostProviderCard): void => onNavigate(withCelebration(hostProviderPath(card.providerSlug), celebration.id));

  const where = cityIsEmpty && home ? t("host.providers.home.fallbackCity", { city: cityName(home) }) : scope ? t("host.providers.home.inCity", { city: cityName(scope) }) : t("host.providers.home.nationwide");
  const loading = local.isPending || (cityIsEmpty && country.isPending);

  let body: ReactNode;
  if (loading) {
    body = (
      <View role="status" aria-busy accessibilityLabel={t("host.providers.home.loading")} style={{ flexDirection: "row", gap }} testID="home-providers-loading">
        {[0, 1, 2].map((key) => <View key={key} style={{ width: categoryWidth, height: 88 + 92, borderRadius: radius.lg, backgroundColor: palette.surfaceMuted }} />)}
      </View>
    );
  } else if (active.isError && !items.length) {
    body = (
      <View style={{ gap: spacing[2] }} testID="home-providers-error">
        <Text role="alert" style={styles.muted}>{t("host.providers.home.error")}</Text>
        <TextAction label={t("host.providers.home.retry")} onPress={() => { void active.refetch(); }} testID="home-providers-retry" />
      </View>
    );
  } else if (!items.length) {
    body = (
      <View style={{ gap: spacing[2] }} testID="home-providers-empty">
        <Text style={styles.itemTitle}>{t("host.providers.home.emptyTitle")}</Text>
        <Text style={styles.muted}>{t("host.providers.home.emptyBody")}</Text>
      </View>
    );
  } else {
    body = (
      <View style={{ gap: spacing[5] }}>
        <SlideRow label={t("host.providers.home.categoriesLabel")} testID="home-providers-row" bleed={bleed} gap={gap} hint={categoryHint}>
          {items.map((category) => <View key={category.code} role="listitem"><CategoryCard category={category} width={categoryWidth} hint={categoryHint} onPress={() => open(category.slug)} /></View>)}
        </SlideRow>
        {highlighted.length ? (
          <View style={{ gap: spacing[3] }} testID="home-featured">
            <Text accessibilityRole="header" aria-level={3} style={[styles.itemTitle, { fontSize: 16, lineHeight: 22 }]}>{t("host.providers.home.featuredTitle")}</Text>
            <SlideRow label={t("host.providers.home.featuredLabel")} testID="home-featured-row" bleed={bleed} gap={gap} hint={featuredHint}>
              {highlighted.map((card) => <View key={card.providerSlug} role="listitem"><ProviderCard card={card} categoryName={names[card.category]} width={providerWidth} hint={featuredHint} onPress={() => openProvider(card)} /></View>)}
            </SlideRow>
          </View>
        ) : null}
      </View>
    );
  }

  const final = !loading && !(active.isError && !items.length) && !items.length;
  return (
    <View style={styles.card} testID="home-providers" onLayout={onLayout}>
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.providers.home.title")}</Text>
        {/* Where the rows look. An empty catalogue has its own sentence below, never a subtitle that contradicts it. */}
        {final ? null : <Text style={styles.muted} testID="home-providers-where">{where}</Text>}
      </View>
      {body}
      {/* V18 · two full rows instead of underlined words: each one is at least 52 pt tall, says where it goes and carries a chevron. */}
      <View role="list" style={{ marginHorizontal: -spacing[4] }} testID="home-providers-actions">
        <View aria-hidden style={{ height: StyleSheet.hairlineWidth || 1, backgroundColor: palette.border, marginHorizontal: spacing[4] }} />
        {items.length ? (
          <View role="listitem">
            <SettingsRow icon="catalog" label={t("host.providers.home.seeAll")} hint={t("host.providers.home.seeAllHint")} onPress={() => open()} testID="home-providers-see-all" />
            <View aria-hidden style={{ height: StyleSheet.hairlineWidth || 1, backgroundColor: palette.border, marginLeft: spacing[4] + 20 + spacing[3], marginRight: spacing[4] }} />
          </View>
        ) : null}
        <View role="listitem">
          <SettingsRow icon="rows" label={t("host.providers.home.myQuotes")} hint={t("host.providers.home.myQuotesHint")} onPress={() => onNavigate(withCelebration(HOST_ROUTES.providerQuotes, celebration.id))} testID="home-providers-my-quotes" />
        </View>
      </View>
    </View>
  );
}
