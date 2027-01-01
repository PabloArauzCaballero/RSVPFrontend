import { useState, type ReactNode } from "react";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { SkeletonList } from "@rsvp/ui";
import {
  BALANCE_BANDS, GIFT_CATALOG_SORTS, isNoAnswer, useGiftCatalog, useGiftList, useGiftRecommendations, useProductCategories, useProviderGeo,
  type BalanceBandId, type Celebration, type GiftCatalogProduct, type GiftCatalogSort
} from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { useDebounced } from "../../platform/use-debounced";
import { NearEnd, WindowedRows } from "../../platform/windowed-rows";
import { CelebrationScreen, useScreenHeader, type ScreenProps } from "../gate";
import { TextAction } from "../guests/parts";
import { HOST_ROUTES, giftDetailPath, withCelebration } from "../routes";
import { ActionButton, EmptyState, Field, FilterSelect, Notice, ToggleChip, useStyles } from "../ui";
import { celebrationCityHint } from "./city";
import { bandText } from "./money";
import { ProductTile } from "./product-tile";
import { useQuickAdd } from "./use-quick-add";

const ANY = "";
const SEARCH_DEBOUNCE_MS = 300;
/** The usual height of a row of tiles, for the stretches of a long catalog that are not drawn yet. */
const ROW_HEIGHT = 340;
const isBand = (value: string | undefined): value is BalanceBandId => BALANCE_BANDS.some((band) => band.id === value);

/** Two products side by side on a phone (one when it is very narrow or zoomed in), more as the window grows. */
const columnsFor = (width: number, fontScale: number): number => (width / fontScale < 330 ? 1 : width < 600 ? 2 : width < 1100 ? 3 : 4);

function Catalog({ celebration, initialPrice, onNavigate }: { readonly celebration: Celebration; readonly initialPrice?: string | undefined; readonly onNavigate: (href: string) => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const { width, fontScale } = useWindowDimensions();
  const [search, setSearch] = useState("");
  const [idea, setIdea] = useState<string>(ANY);
  const [category, setCategory] = useState<string>(ANY);
  const [price, setPrice] = useState<string>(isBand(initialPrice) ? initialPrice : ANY);
  const [sort, setSort] = useState<GiftCatalogSort>("recommended");
  const [chosenCity, setChosenCity] = useState<string | null>(null);
  const q = useDebounced(search.trim(), SEARCH_DEBOUNCE_MS);

  const geo = useProviderGeo(client);
  const cities = geo.data?.items ?? [];
  const city = chosenCity ?? celebrationCityHint(celebration.content, cities);
  // The city hint needs the geo catalog: asking before would fetch the products twice. A geo catalog that fails or retries does not hold them back.
  const ready = geo.isFetched || geo.failureCount > 0 || chosenCity !== null;
  const band = BALANCE_BANDS.find((item) => item.id === price);
  const catalog = useGiftCatalog(client, {
    q, category: category || undefined, idea: idea || undefined, city: city || undefined, sort, locale,
    minPriceMinor: band && band.minMinor > 0 ? band.minMinor : undefined, maxPriceMinor: band && Number.isFinite(band.maxMinor) ? band.maxMinor : undefined
  }, ready);
  // Shortcuts only: the ideas for this kind of celebration, when the catalog has them. Without them the catalog is just as complete.
  const ideas = useGiftRecommendations(client, { eventType: celebration.eventTypeCode, city: city || undefined, locale }, ready);
  const categories = useProductCategories(client, locale);
  const list = useGiftList(client, celebration.id);
  const quick = useQuickAdd({ celebrationId: celebration.id, listed: list.data?.items ?? [], listReadAt: list.dataUpdatedAt });

  const products: readonly GiftCatalogProduct[] = catalog.data?.pages.flatMap((page) => page.items) ?? [];
  const total = catalog.data?.pages[0]?.total ?? 0;
  const filtered = q !== "" || idea !== ANY || category !== ANY || price !== ANY;
  const clear = (): void => { setSearch(""); setIdea(ANY); setCategory(ANY); setPrice(ANY); };
  const seeList = (): void => onNavigate(withCelebration(HOST_ROUTES.gifts, celebration.id));
  // What they looked for and is not here is most likely the name of what they are about to write.
  const own = (): void => onNavigate(`${withCelebration(HOST_ROUTES.giftExternal, celebration.id)}${search.trim() ? `&nombre=${encodeURIComponent(search.trim())}` : ""}`);
  const open = (giftId: string): void => onNavigate(withCelebration(giftDetailPath(giftId), celebration.id));
  const columns = columnsFor(width, fontScale);
  const rows = Array.from({ length: Math.ceil(products.length / columns) }, (_unused, index) => products.slice(index * columns, (index + 1) * columns));
  const next = (): void => { if (catalog.hasNextPage && !catalog.isFetchingNextPage && !catalog.isPlaceholderData) void catalog.fetchNextPage(); };

  // Until something is added the way back above the title is enough, and the products have the whole screen.
  useScreenHeader(quick.added === 0 ? {} : {
    actions: <ActionButton icon="gifts" label={t("gifts.host.free.catalog.seeList")} onPress={seeList} testID="see-list" />,
    status: <Text style={styles.muted} testID="added-count">{t("gifts.host.free.catalog.added", { count: quick.added })}</Text>
  });
  return (
    <View style={{ gap: spacing[4] }} testID="gift-catalog">
      <View accessibilityRole="search" style={{ gap: spacing[3] }}>
        <Field label={t("gifts.host.free.catalog.search")} value={search} onChange={setSearch} placeholder={t("gifts.host.free.catalog.searchPlaceholder")} maxLength={80} testID="catalog-search" />
        {(ideas.data?.items.length ?? 0) > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing[2] }} testID="catalog-ideas">
            <View role="group" accessibilityLabel={t("gifts.host.free.catalog.ideas")} style={{ flexDirection: "row", gap: spacing[2] }}>
              {ideas.data?.items.map((entry) => <ToggleChip key={entry.idea.code} label={entry.idea.name} on={idea === entry.idea.code} onPress={() => setIdea((current) => (current === entry.idea.code ? ANY : entry.idea.code))} testID={`idea-${entry.idea.code}`} />)}
            </View>
          </ScrollView>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID="catalog-filters">
          <View role="group" accessibilityLabel={t("gifts.host.free.catalog.filters")} style={{ flexDirection: "row", gap: spacing[2] }}>
            <FilterSelect label={t("gifts.host.free.catalog.category")} value={category} onChange={setCategory} testID="filter-category" compactOnDesktop sheetTitle
              options={[{ value: ANY, label: t("gifts.host.free.catalog.categoryAny") }, ...(categories.data?.items ?? []).map((item) => ({ value: item.code, label: item.name }))]} />
            <FilterSelect label={t("gifts.host.free.catalog.price")} value={price} onChange={setPrice} testID="filter-price"
              options={[{ value: ANY, label: t("gifts.host.free.catalog.priceAny") }, ...BALANCE_BANDS.map((item) => ({ value: item.id as string, label: bandText(t, locale, item.id) }))]} />
            {cities.length > 0 ? <FilterSelect label={t("gifts.host.free.catalog.city")} value={city} onChange={setChosenCity} testID="filter-city" compactOnDesktop sheetTitle
              options={[{ value: ANY, label: t("gifts.host.free.catalog.cityAny") }, ...cities.map((item) => ({ value: item.slug, label: item.name }))]} /> : null}
            <FilterSelect<GiftCatalogSort> label={t("gifts.host.free.catalog.sort")} value={sort} onChange={setSort} testID="filter-sort"
              options={GIFT_CATALOG_SORTS.map((value) => ({ value, label: t(`gifts.host.free.catalog.sorts.${value}`) }))} />
          </View>
        </ScrollView>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: spacing[4] }}>
          <Text role="status" accessibilityLiveRegion="polite" style={styles.muted} testID="catalog-count">{catalog.data ? t("gifts.host.free.catalog.count", { count: total }) : ""}</Text>
          {filtered ? <TextAction label={t("gifts.host.free.catalog.clear")} onPress={clear} testID="catalog-clear" /> : null}
          <TextAction label={t("gifts.host.free.catalog.own")} onPress={own} testID="add-own" />
        </View>
      </View>
      <Text role="status" accessibilityLiveRegion="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 }} testID="catalog-announce">{quick.last ? t("gifts.host.free.catalog.announced", { title: quick.last }) : ""}</Text>
      {celebration.currency !== "BOB" ? <Text style={styles.muted}>{t("gifts.host.free.catalog.currencyNote")}</Text> : null}
      {catalog.isError && products.length === 0 ? (
        <Notice kind="error">
          <Text style={styles.body} testID="catalog-error">{t(isNoAnswer(catalog.error) ? "gifts.host.free.catalog.offline" : "gifts.host.free.catalog.failed")}</Text>
          <ActionButton icon="refresh" variant="secondary" label={t("gifts.host.free.catalog.retry")} busy={catalog.isFetching} onPress={() => { void catalog.refetch(); }} testID="catalog-retry" />
        </Notice>
      ) : null}
      {catalog.isPending ? <SkeletonList count={3} row={{ minHeight: 160, avatar: false, trailing: false }} label={t("gifts.host.free.catalog.loadingMore")} /> : null}
      {catalog.data && products.length === 0 && !catalog.isPlaceholderData ? <EmptyState illustration="emptySearch" title={t(filtered ? "gifts.host.free.catalog.empty" : "gifts.host.free.catalog.none")} body={t(filtered ? "gifts.host.free.catalog.emptyBody" : "gifts.host.free.catalog.noneBody")} action={<ActionButton icon="plus" variant="secondary" label={t("gifts.host.free.catalog.own")} onPress={own} testID="empty-own" />} /> : null}
      <View aria-busy={catalog.isPlaceholderData} style={{ opacity: catalog.isPlaceholderData ? 0.6 : 1 }} testID="catalog-products">
        <WindowedRows items={rows} rowHeight={ROW_HEIGHT} keyOf={(row) => row[0]?.listingId ?? ""} renderRow={(row) => (
          <View key={row[0]?.listingId} style={{ flexDirection: "row", gap: spacing[4], paddingBottom: spacing[6] }}>
            {row.map((product) => <ProductTile key={product.listingId} product={product} state={quick.stateOf(product.listingId)} showDelivery={city !== ANY} onAdd={() => quick.add(product, idea || undefined)} onOpen={open} />)}
            {Array.from({ length: columns - row.length }, (_unused, index) => <View key={`gap-${index}`} style={{ flex: 1 }} />)}
          </View>
        )} />
        <NearEnd onNear={next} enabled={catalog.hasNextPage && !catalog.isFetchingNextPage && !catalog.isFetchNextPageError} />
      </View>
      {catalog.isFetchingNextPage ? <Text role="status" style={styles.muted}>{t("gifts.host.free.catalog.loadingMore")}</Text> : null}
      {catalog.isFetchNextPageError ? (
        <Notice kind="error"><Text style={styles.body}>{t("gifts.host.free.catalog.moreFailed")}</Text><ActionButton icon="refresh" variant="secondary" label={t("gifts.host.free.catalog.more")} onPress={() => { void catalog.fetchNextPage(); }} testID="catalog-more" /></Notice>
      ) : null}
      {products.length > 0 ? <Text style={styles.muted}>{t("gifts.host.free.catalog.disclaimer")}</Text> : null}
    </View>
  );
}

/**
 * /regalos/catalogo · «Agregar regalo» (D-11): the products are there from the start, with a search, filters and ideas that are only shortcuts. One tap adds
 * a product and the host stays, so they can add as many as they like. /regalos/proveedores, kept for old links, opens the same screen.
 */
export function CatalogScreen({ initialPrice, ...props }: ScreenProps & { /** A price range to start from (`?precio=b1`): the link of «Precios de tu lista». */ readonly initialPrice?: string | undefined }): ReactNode {
  const t = useT();
  return (
    <CelebrationScreen {...props} back={{ label: t("gifts.host.free.item.backLabel"), accessibilityLabel: t("gifts.host.free.item.back"), onPress: () => props.onNavigate(withCelebration(HOST_ROUTES.gifts, props.celebrationId)) }} current="gifts" editable title={t("gifts.host.free.catalog.title")}>
      {({ celebration }) => <Catalog celebration={celebration} initialPrice={initialPrice} onNavigate={props.onNavigate} />}
    </CelebrationScreen>
  );
}
