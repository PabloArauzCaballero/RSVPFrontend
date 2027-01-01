import { createContext, useContext, useId, useMemo, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { useHostFeaturedProviders, useHostProviderCategories, type Celebration, type HostProviderCard, type HostProviderCategory } from "@rsvp/query-hooks";
import { fonts, useColors, StatefulPressable } from "@rsvp/ui";
import { SettingsRow } from "../../account/profile/rows";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { useUnreachable } from "../../offline/offline-context";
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
 * under the finger: equal cards whose width is worked out from the space so the next card always shows a slice (V16, V17). When a row really slides (its
 * cards do not all fit), every card tells a screen reader «Desliza para ver más» (web: aria-describedby; iOS/Android: accessibilityHint); a row whose cards
 * all fit says nothing of the kind. Each card's accessible name is its own visible text (no aria-label to drift from it: WCAG 2.5.3). «Ver todos» and
 * «Mis cotizaciones» are full rows of at least 52 pt (V18).
 * No movement: nothing enters, slides or plays by itself (rsvp-motion-design: Operate surface, the row moves only under the finger).
 */

/** The share of the next card left in view so the row reads as one to slide. */
const PEEK = 0.4;
const NAME_LINE = 18;

/**
 * The width of each card of a sideways row so that `k` cards fit whole and the next one shows PEEK of itself. `space` is what the row has from the first card
 * to the right edge of the screen; the largest `k` that keeps the card at least `min` wins, and the card never grows past `max`. When `fit` (the inside of the
 * section) holds all `count` cards at `max`, nothing needs to peek: the cards take `max` (a wide screen never shrinks them). Exported for the test.
 */
export function peekCardWidth(space: number, gap: number, min: number, max: number, count = Number.POSITIVE_INFINITY, fit = 0): number {
  if (!(space > 0)) return min;
  const allFitAtMax = Number.isFinite(count) && count >= 1 && fit >= rowWidth(count, max, gap);
  if (allFitAtMax) return max;
  for (let fit = 6; fit >= 1; fit -= 1) {
    const width = (space - fit * gap) / (fit + PEEK);
    if (width >= min) return Math.floor(Math.min(width, max));
  }
  return min;
}

const rowWidth = (count: number, width: number, gap: number): number => count * width + Math.max(0, count - 1) * gap;

/**
 * Whether a row of `count` cards of `width` slides inside `fit` (the section's inside). Before the section is measured (`fit` 0, the first frame) it is taken to
 * slide, so the hint is never missing where it is needed. Exported for the test.
 */
export function rowSlides(count: number, width: number, gap: number, fit: number): boolean {
  return !(fit > 0) || rowWidth(count, width, gap) > fit;
}

/** What a card of a sliding row tells a screen reader after its name: the hint is read on iOS/Android, and the browser reads the hidden text it points to. */
interface SwipeHint { readonly text: string; readonly id: string }
/** The hint of the row a card is in; `undefined` when the row does not slide. */
const SwipeHintContext = createContext<SwipeHint | undefined>(undefined);
function useSwipeHintProps(): { readonly accessibilityHint?: string; readonly "aria-describedby"?: string } {
  const hint = useContext(SwipeHintContext);
  return hint ? { accessibilityHint: hint.text, "aria-describedby": hint.id } : {};
}

function CategoryCard({ category, width, onPress }: { readonly category: HostProviderCategory; readonly width: number; readonly onPress: () => void }): ReactNode {
  const palette = useColors();
  const t = useT();
  const count = t("host.providers.home.count", { count: category.count });
  const tile = Math.min(width - spacing[8], width >= 128 ? 88 : CATEGORY_TILE_SIZE);
  return (
    <StatefulPressable
      accessibilityRole="button" {...useSwipeHintProps()} onPress={onPress} testID={`home-category-${category.code}`}
      style={({ pressed }) => ({ flex: 1, width, minHeight: MIN_TOUCH, alignItems: "center", gap: spacing[2], paddingVertical: spacing[3], paddingHorizontal: spacing[2], borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: pressed ? palette.surfaceMuted : palette.surface })}
    >
      <CategoryTile slug={category.slug} name={category.name} size={tile} />
      {/* Two lines kept even when the name needs one, so every card of the row has its name, and its count, at the same height. */}
      <Text numberOfLines={2} style={{ alignSelf: "stretch", minHeight: NAME_LINE * 2, color: palette.text, fontFamily: fonts.sans, fontSize: 14, lineHeight: NAME_LINE, fontWeight: "600", textAlign: "center" }}>{category.name}</Text>
      <Text numberOfLines={1} style={{ color: palette.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: NAME_LINE, fontVariant: ["tabular-nums"], textAlign: "center" }}>{count}</Text>
    </StatefulPressable>
  );
}

function ProviderCard({ card, categoryName, width, onPress }: { readonly card: HostProviderCard; readonly categoryName: string | undefined; readonly width: number; readonly onPress: () => void }): ReactNode {
  const palette = useColors();
  const name = card.providerName ?? card.name;
  return (
    <StatefulPressable
      accessibilityRole="button" {...useSwipeHintProps()} onPress={onPress} testID={`home-featured-${card.providerSlug}`}
      style={({ pressed }) => ({ flex: 1, width, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: pressed ? palette.surfaceMuted : palette.surface, overflow: "hidden" })}
    >
      <ProviderPicture uri={card.imageUrl} name={name} width="100%" height={Math.round((width * 2) / 3)} />
      <View style={{ padding: spacing[3], gap: spacing[1] }}>
        <Text numberOfLines={2} style={{ color: palette.text, fontFamily: fonts.sans, fontSize: 15, lineHeight: 20, fontWeight: "600" }}>{name}</Text>
        {/* Category and city on their own lines: a long city («Santa Cruz de la Sierra») never pushes the category's separator to the end of a line. */}
        {categoryName ? <Text numberOfLines={1} style={{ color: palette.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: NAME_LINE }}>{categoryName}</Text> : null}
        <Text numberOfLines={1} style={{ color: palette.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: NAME_LINE }}>{card.city}</Text>
      </View>
    </StatefulPressable>
  );
}

/**
 * A row that slides sideways and bleeds to the card's edges, so the slice of the next card reaches the screen's edge. When it slides (`hint` given), the hint's
 * text is kept out of view and out of the reading order (it would be read twice) and the cards point to it; when all cards fit there is no hint at all.
 */
function SlideRow({ label, testID, bleed, gap, hint, children }: { readonly label: string; readonly testID: string; readonly bleed: number; readonly gap: number; readonly hint: SwipeHint | undefined; readonly children: ReactNode }): ReactNode {
  return (
    <View role="list" aria-label={label} testID={testID}>
      {hint ? <Text nativeID={hint.id} aria-hidden style={{ display: "none" }} testID={`${testID}-hint`}>{hint.text}</Text> : null}
      <SwipeHintContext.Provider value={hint}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -bleed }} contentContainerStyle={{ gap, paddingHorizontal: bleed }}>
          {children}
        </ScrollView>
      </SwipeHintContext.Provider>
    </View>
  );
}

export function HostProvidersSection({ celebration, wait = false, onNavigate }: { readonly celebration: Celebration; /** Something above is still being read: the row keeps its placeholder and asks for nothing yet. */ readonly wait?: boolean; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const locale = useLocale();
  const client = useApiClient();
  const unreachable = useUnreachable();
  const compact = useCompact();
  const hintBase = useId();
  const swipe = t("host.providers.home.swipeHint");
  const eventType = celebration.eventTypeCode;
  const home = celebrationCity(celebration);

  // V21 · the celebration's city first; the whole country only when the city has nobody yet (or the celebration names no city).
  const local = useHostProviderCategories(client, { eventType, ...(home ? { city: home } : {}), locale }, !wait);
  const cityIsEmpty = Boolean(home) && local.isSuccess && !local.isPlaceholderData && local.data.length === 0;
  const scope = cityIsEmpty ? undefined : home;
  const cityItems = useMemo(() => (local.data ?? []).filter((category) => category.count > 0), [local.data]);

  // «Destacados»: at the same time as the categories (AN-13), in the same scope; the hook itself widens to the country when the city has no paid provider with a photo.
  const featured = useHostFeaturedProviders(client, { eventType, ...(scope ? { city: scope } : {}), locale }, !wait);
  // An empty catalogue has its own sentence: no «Destacados» over it.
  const highlighted = featured.data ?? [];

  // The country's categories: the row when the city is empty, and the names of «Destacados» that came from the whole country (a category the city lacks).
  const country = useHostProviderCategories(client, { eventType, locale }, !wait && (cityIsEmpty || featured.widened));
  const items = useMemo(() => (cityIsEmpty ? (country.data ?? []).filter((category) => category.count > 0) : cityItems), [cityIsEmpty, country.data, cityItems]);
  const active = cityIsEmpty ? country : local;
  const names = useMemo(() => Object.fromEntries([...(country.data ?? []), ...items].map((category) => [category.code, category.name])), [country.data, items]);

  // The rows measure the card's inside once laid out; until then the cards take their smallest width.
  const [inner, setInner] = useState(0);
  const bleed = compact ? spacing[5] : spacing[8];
  // The card's padding is `bleed` on each side, plus its 1 pt border.
  const onLayout = (event: LayoutChangeEvent): void => setInner(Math.max(0, Math.round(event.nativeEvent.layout.width - 2 * (bleed + 1))));
  const gap = spacing[3];
  const categoryWidth = peekCardWidth(inner + bleed, gap, 112, 140, items.length, inner);
  const providerWidth = peekCardWidth(inner + bleed, gap, 220, 280, highlighted.length, inner);
  const categoryHint = rowSlides(items.length, categoryWidth, gap, inner) ? { text: swipe, id: `${hintBase}-categories-hint` } : undefined;
  const featuredHint = rowSlides(highlighted.length, providerWidth, gap, inner) ? { text: swipe, id: `${hintBase}-featured-hint` } : undefined;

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
  } else if (active.isError && !items.length && unreachable) {
    // The frame says what happens: here only that this part comes by itself, with no alarm and nothing to press.
    body = <Text style={styles.muted} testID="home-providers-waiting">{t("host.providers.home.waiting")}</Text>;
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
          {items.map((category) => <View key={category.code} role="listitem"><CategoryCard category={category} width={categoryWidth} onPress={() => open(category.slug)} /></View>)}
        </SlideRow>
        {highlighted.length ? (
          <View style={{ gap: spacing[3] }} testID="home-featured">
            <Text accessibilityRole="header" aria-level={3} style={[styles.itemTitle, { fontSize: 16, lineHeight: 22 }]}>{t("host.providers.home.featuredTitle")}</Text>
            <SlideRow label={t("host.providers.home.featuredLabel")} testID="home-featured-row" bleed={bleed} gap={gap} hint={featuredHint}>
              {highlighted.map((card) => <View key={card.providerSlug} role="listitem"><ProviderCard card={card} categoryName={names[card.category]} width={providerWidth} onPress={() => openProvider(card)} /></View>)}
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
