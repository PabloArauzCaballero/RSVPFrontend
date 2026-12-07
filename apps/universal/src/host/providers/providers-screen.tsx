import { useMemo, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { formatMinor } from "@rsvp/i18n";
import { PROVIDER_CITIES, useHostProviderCategories, useHostProviderSearch, type Celebration, type HostProviderCard } from "@rsvp/query-hooks";
import { CheckMark, FilterSelect, fonts, useColors, useTheme } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { hostProviderPath } from "../routes";
import { ActionButton, Field, useCompact, useStyles } from "../ui";
import { celebrationCity, cityName, MIN_TOUCH, MINOR_PER_UNIT, Placeholder, ProviderPicture, resolveCity, StateBlock } from "./parts";

const CHEVRON = 8;

/**
 * P2 · the full «Proveedores para tu evento» screen inside the host's app: category, city and price filters over the catalogue (`view=host`, one card per provider
 * in the catalogue's own order: featured first), photos, and the provider's sheet one tap away. The address seeds the first filters (`?categoria=`, `?ciudad=`), so the
 * Inicio row opens it filtered; then the screen owns them. The price is typed and applied. No city in the address follows the celebration's city.
 */

export interface ProvidersScreenProps extends ScreenProps { readonly category?: string; readonly city?: string }

/**
 * V56 · the sheet's address carries the list's category and city (`?categoria=`, `?ciudad=`, the same words the list reads), so «Volver»
 * lands on the list as the host left it. `ciudad=bolivia` is «toda Bolivia».
 */
export function providerSheetHref(slug: string, celebrationId: string, filters: { readonly category?: string | undefined; readonly city?: string | undefined }): string {
  const params = new URLSearchParams({ c: celebrationId });
  if (filters.category) params.set("categoria", filters.category);
  params.set("ciudad", filters.city ?? "bolivia");
  return `${hostProviderPath(slug)}?${params.toString()}`;
}

function ProviderRow({ card, categoryName, celebrationId, filters, onNavigate }: { readonly card: HostProviderCard; readonly categoryName: string; readonly celebrationId: string; readonly filters: { readonly category?: string | undefined; readonly city?: string | undefined }; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const compact = useCompact();
  const business = card.providerName ?? card.name;
  const price = card.priceFrom ? formatMinor(card.priceFrom.amountMinor, card.priceFrom.currency, locale) : null;
  const open = (): void => onNavigate(providerSheetHref(card.providerSlug, celebrationId, filters));
  return (
    <View role="listitem" style={[styles.card, { flexDirection: compact ? "column" : "row", gap: spacing[4] }]} testID={`host-provider-${card.providerSlug}`}>
      <ProviderPicture uri={card.imageUrl ?? card.logoUrl} name={business} width={compact ? "100%" : 168} {...(compact ? {} : { height: 126 })} contain={!card.imageUrl && Boolean(card.logoUrl)} />
      <View style={{ flex: compact ? undefined : 1, minWidth: 0, gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={2} style={[styles.itemTitle, { fontSize: 18, lineHeight: 24 }]}>{business}</Text>
        <Text style={styles.muted}>{card.name !== business ? `${card.name} · ` : ""}{categoryName} · {card.city}</Text>
        {card.summary ? <Text style={styles.body} numberOfLines={3}>{card.summary}</Text> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3], paddingTop: spacing[1] }}>
          {card.verified ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[1] }}><CheckMark size={14} /><Text style={styles.label}>{t("host.providers.list.verified")}</Text></View> : null}
          {card.sponsored ? <Text style={[styles.label, { borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, paddingHorizontal: spacing[2], paddingVertical: 2 }]} testID={`host-sponsored-${card.providerSlug}`}>{t("host.providers.list.sponsored")}</Text> : null}
          {price ? <Text style={[styles.label, { fontVariant: ["tabular-nums"] }]}>{t("host.providers.list.priceFrom", { price })}</Text> : null}
        </View>
        <View style={{ paddingTop: spacing[2], alignSelf: compact ? "stretch" : "flex-start" }}>
          <ActionButton icon="arrow" variant="secondary" label={t("host.providers.list.view")} accessibilityLabel={t("host.providers.list.viewLabel", { name: business })} onPress={open} testID={`host-view-provider-${card.providerSlug}`} />
        </View>
      </View>
    </View>
  );
}

function ProvidersBody({ celebration, initialCategory, initialCity, onNavigate }: { readonly celebration: Celebration; readonly initialCategory?: string; readonly initialCity?: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const home = celebrationCity(celebration);
  const [city, setCity] = useState<string | undefined>(resolveCity(initialCity, home));
  const [category, setCategory] = useState<string | undefined>(initialCategory || undefined);
  const [priceDraft, setPriceDraft] = useState("");
  const [price, setPrice] = useState("");
  const [priceOpen, setPriceOpen] = useState(false);
  const { styles: ui } = useTheme();
  const eventType = celebration.eventTypeCode;
  const maxPriceMinor = price ? Number(price) * MINOR_PER_UNIT : undefined;

  const categories = useHostProviderCategories(client, { eventType, ...(city ? { city } : {}), locale });
  const search = useHostProviderSearch(client, { eventType, ...(category ? { category } : {}), ...(city ? { city } : {}), ...(maxPriceMinor !== undefined ? { maxPriceMinor } : {}), locale });
  const cards = useMemo(() => search.data?.pages.flatMap((page) => page.items) ?? [], [search.data]);
  const total = search.data?.pages[0]?.total ?? 0;
  const names = useMemo(() => Object.fromEntries((categories.data ?? []).flatMap((item) => [[item.code, item.name], [item.slug, item.name]])), [categories.data]);

  const chooseCity = (slug: string): void => { setCity(slug || undefined); };
  const chooseCategory = (slug: string): void => { setCategory(slug || undefined); };
  const clear = (): void => { setCategory(undefined); setPrice(""); setPriceDraft(""); setCity(home); };
  const filtered = Boolean(category || price || city !== home);

  const categoryOptions = [{ value: "", label: t("host.providers.list.allCategories") }, ...(categories.data ?? []).map((item) => ({ value: item.slug, label: item.name, count: item.count }))];
  // The chosen category stays in the list even when the city has none of it, so the control never shows a value it does not offer.
  if (category && !categoryOptions.some((option) => option.value === category)) categoryOptions.push({ value: category, label: names[category] ?? category, count: 0 });

  const failed = search.isError && !cards.length;
  return (
    <View style={{ gap: spacing[5] }}>
      <View accessibilityRole="search" aria-label={t("host.providers.list.filtersLabel")} style={[styles.card, { gap: spacing[4] }]} testID="host-providers-filters">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[4] }}>
          <View style={{ flexGrow: 1, flexBasis: 220, minWidth: 0 }}>
            <Text style={ui.label}>{t("host.providers.list.category")}</Text>
            <FilterSelect label={t("host.providers.list.category")} value={category ?? ""} onChange={chooseCategory} options={categoryOptions} testID="host-providers-category" />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 220, minWidth: 0 }}>
            <Text style={ui.label}>{t("host.providers.list.city")}</Text>
            <FilterSelect label={t("host.providers.list.city")} value={city ?? ""} onChange={chooseCity} testID="host-providers-city"
              options={[{ value: "", label: t("host.providers.list.allBolivia") }, ...PROVIDER_CITIES.map((item) => ({ value: item.slug, label: item.name }))]} />
          </View>
        </View>
        {/* The price sits behind one control (with the applied amount in its name), so on a 375 × 667 phone the first results show under the filters. */}
        {/* V62 · a button that looks like one (border, 44 pt, drawn chevron), not underlined text; with letra grande it still reads as a control. */}
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: priceOpen }} aria-expanded={priceOpen} onPress={() => setPriceOpen((open) => !open)} testID="host-providers-price-toggle"
          style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[2], alignSelf: "flex-start", maxWidth: "100%", paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.control, backgroundColor: palette.surface }}>
          <View aria-hidden style={{ width: CHEVRON, height: CHEVRON, borderRightWidth: 2, borderBottomWidth: 2, borderColor: palette.text, transform: [{ rotate: priceOpen ? "-135deg" : "45deg" }, { translateY: priceOpen ? 2 : -2 }] }} />
          <Text style={{ flexShrink: 1, color: palette.text, fontFamily: fonts.sans, fontWeight: "600", fontSize: 15 }}>{price ? t("host.providers.list.priceToggleApplied", { price: formatMinor(Number(price) * MINOR_PER_UNIT, "BOB", locale) }) : t("host.providers.list.priceToggle")}</Text>
        </Pressable>
        {priceOpen ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", gap: spacing[3] }}>
            <View style={{ flexGrow: 1, flexBasis: 220, minWidth: 0 }}>
              <Field label={t("host.providers.list.maxPrice")} help={t("host.providers.list.maxPriceHelp")} value={priceDraft} onChange={(value) => setPriceDraft(value.replace(/[^0-9]/g, "").slice(0, 9))} keyboardType="number-pad" onSubmit={() => setPrice(priceDraft)} testID="host-providers-price" />
            </View>
            <ActionButton icon="search" variant="secondary" label={t("host.providers.list.apply")} onPress={() => setPrice(priceDraft)} testID="host-providers-apply" />
          </View>
        ) : null}
        {filtered ? <View style={{ alignSelf: "flex-start" }}><ActionButton icon="close" variant="secondary" label={t("host.providers.list.clear")} onPress={clear} testID="host-providers-clear" /></View> : null}
      </View>

      {search.isPending ? <Placeholder label={t("host.providers.list.loading")} heights={[180, 180, 180]} testID="host-providers-loading" /> : null}
      {failed ? <StateBlock testID="host-providers-error" illustration="offline" title={t("host.providers.list.errorTitle")} body={t("host.providers.list.errorBody")} action={{ icon: "refresh", label: t("host.providers.list.retry"), onPress: () => { void search.refetch(); void categories.refetch(); }, testID: "host-providers-retry" }} /> : null}
      {!search.isPending && !failed && cards.length === 0 ? (
        city && !category && !price ? (
          <StateBlock testID="host-providers-empty-city" illustration="emptySearch" title={t("host.providers.list.emptyCityTitle", { city: cityName(city) })} body={t("host.providers.list.emptyCityBody")} action={{ icon: "pin", label: t("host.providers.list.widen"), onPress: () => chooseCity(""), testID: "host-providers-widen" }} />
        ) : (
          <StateBlock testID="host-providers-empty" illustration="emptySearch" title={t("host.providers.list.emptyTitle")} body={t("host.providers.list.emptyBody")}
            {...(city ? { action: { icon: "pin", label: t("host.providers.list.widen"), onPress: () => chooseCity(""), testID: "host-providers-widen" } } : {})}
            secondary={{ icon: "close", label: t("host.providers.list.clear"), onPress: clear, testID: "host-providers-empty-clear" }} />
        )
      ) : null}
      {cards.length ? (
        <>
          <Text role="status" aria-live="polite" aria-busy={search.isPlaceholderData} style={styles.muted} testID="host-providers-count">{t("host.providers.list.resultCount", { count: total })}</Text>
          <View role="list" style={{ gap: spacing[4] }}>
            {cards.map((card) => <ProviderRow key={card.listingId} card={card} categoryName={names[card.category] ?? card.category} celebrationId={celebration.id} filters={{ category, city }} onNavigate={onNavigate} />)}
          </View>
          {search.hasNextPage ? <ActionButton icon="arrow" variant="secondary" label={t("host.providers.list.loadMore")} busy={search.isFetchingNextPage} onPress={() => { void search.fetchNextPage(); }} testID="host-providers-more" /> : null}
        </>
      ) : null}
    </View>
  );
}

export function HostProvidersScreen(props: ProvidersScreenProps): ReactNode {
  const t = useT();
  return (
    <CelebrationScreen {...props} current="providers" art="hostVendors" title={t("host.providers.list.title")} intro={t("host.providers.list.intro")}>
      {({ celebration }) => <ProvidersBody celebration={celebration} {...(props.category ? { initialCategory: props.category } : {})} {...(props.city ? { initialCity: props.city } : {})} onNavigate={props.onNavigate} />}
    </CelebrationScreen>
  );
}
