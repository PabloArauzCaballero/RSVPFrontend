import { useEffect, useMemo, useState, type ReactNode } from "react";
import { FlatList, Image, Pressable, ScrollView, Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { radius, spacing } from "@rsvp/design-tokens";
import { formatMinor, type GuestLocale } from "@rsvp/i18n";
import {
  celebrationCityHint, isMarketplaceThumb, PROVIDER_CITIES, usePublicCelebration, useMarketplaceCategories, useMarketplaceSearch,
  type MarketplaceCard, type MarketplaceCategory
} from "@rsvp/query-hooks";
import { ActionDock, CheckMark, DatePicker, EmptyState, FilterSelect, StickyActions, fonts, useColors, useTheme } from "@rsvp/ui";
import { ActionButton, Field } from "../host/ui";
import { TextLink, useImpressions, useSearchStyles } from "../directory/directory-screens";
import { LanguageSwitch } from "../auth/auth-ui";
import { useApiClient, useT } from "../platform/providers";
import { useGuestLocale } from "./guest-language";
import { guestMarketplaceEnabled } from "../platform/guest-marketplace-flag";
import { MARKETPLACE_THUMB_ART, MARKETPLACE_TILE_SIZE } from "./marketplace-art";
import { rememberMarketplaceOrigin } from "./marketplace-origin";

/**
 * «Proveedores para mi evento» in the app: the guest's marketplace, the native counterpart of the public site's tab (`/c/{slug}/proveedores`).
 * The same reads (`marketplaceCategoriesPath`, `marketplaceSearchPath`), the same rules (a city strictly filters, the event type only orders, the catalogue's
 * own order is kept: featured first) and the same words (`directory.guestMarketplace.*`). It reads nothing of the guest. No movement: nothing enters, slides or fades.
 */

const COLUMN = 1080;
const MINOR_PER_UNIT = 100;
const CAT_WIDTH = MARKETPLACE_TILE_SIZE + spacing[2];
const MIN_TOUCH = 44;
const VIEWABILITY = { itemVisiblePercentThreshold: 50, minimumViewTime: 250 } as const;
const SURFACE = "CELEBRATION_SITE";

/** `/c/{slug}`: the invitation the guest came from. */
export const invitationRoute = (slug: string): string => `/c/${encodeURIComponent(slug)}`;

interface PublicRead { readonly celebrationId: string; readonly slug?: string; readonly content?: Readonly<Record<string, unknown>> & { readonly title?: string }; readonly eventType?: { readonly code?: string } }

/** The entry is offered only when the app's switch is on AND the catalogue has providers: a failure hides it, it never invents one. */
export function useMarketplaceEntry(): boolean {
  const client = useApiClient();
  const enabled = guestMarketplaceEnabled();
  const categories = useMarketplaceCategories(client, {}, enabled);
  return enabled && (categories.data?.length ?? 0) > 0;
}

/** A button to the marketplace of this invitation, for the states where the page itself is not on screen (loading, offline). Nothing when the entry is not offered. */
export function MarketplaceEntryButton({ slug, onNavigate }: { readonly slug: string; readonly onNavigate: (path: string) => void }): ReactNode {
  const t = useT();
  const offered = useMarketplaceEntry();
  if (!offered) return null;
  return <ActionButton icon="search" variant="secondary" label={t("directory.guestMarketplace.entry")} onPress={() => onNavigate(marketplaceRoute(slug))} testID="invitation-providers" />;
}
export const marketplaceRoute = (slug: string): string => `${invitationRoute(slug)}/proveedores`;

/** The 3D tile of a category in the colour scheme the app is showing; a category without art gets the generic tile (its initial). Decorative: the name is always written under it. */
export function CategoryTile({ slug, name }: { readonly slug: string; readonly name: string }): ReactNode {
  const { scheme, palette } = useTheme();
  const box = { width: MARKETPLACE_TILE_SIZE, height: MARKETPLACE_TILE_SIZE, borderRadius: radius.lg, overflow: "hidden" as const };
  if (isMarketplaceThumb(slug)) {
    return <Image source={MARKETPLACE_THUMB_ART[slug][scheme]} style={box} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors testID={`category-art-${slug}`} />;
  }
  return (
    <View aria-hidden style={[box, { alignItems: "center", justifyContent: "center", backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border }]} testID="category-art-generic">
      <Text style={{ color: palette.text, fontFamily: fonts.display, fontSize: 32 }}>{Array.from(name.trim())[0]?.toLocaleUpperCase() ?? ""}</Text>
    </View>
  );
}

/** «Todas»: four rounded squares in the ink stroke of the interface icons (no emoji, no art). */
function AllTile(): ReactNode {
  const { palette } = useTheme();
  const square = { width: 14, height: 14, borderRadius: 4, borderWidth: 1.6, borderColor: palette.text };
  return (
    <View aria-hidden style={{ width: MARKETPLACE_TILE_SIZE, height: MARKETPLACE_TILE_SIZE, borderRadius: radius.lg, alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border }} testID="category-art-all">
      <View style={{ flexDirection: "row", gap: 6 }}><View style={square} /><View style={square} /></View>
      <View style={{ flexDirection: "row", gap: 6 }}><View style={square} /><View style={square} /></View>
    </View>
  );
}

function CategoryItem({ name, selected, onPress, children, testID }: { readonly name: string; readonly selected: boolean; readonly onPress: () => void; readonly children: ReactNode; readonly testID: string }): ReactNode {
  const palette = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected }} aria-pressed={selected} aria-current={selected ? "true" : undefined}
      onPress={onPress} testID={testID}
      style={{ width: CAT_WIDTH, minHeight: MIN_TOUCH, alignItems: "center", gap: spacing[1], paddingVertical: spacing[1], paddingHorizontal: 2, borderRadius: radius.lg, borderWidth: selected ? 2 : 1, borderColor: selected ? palette.text : "transparent", backgroundColor: selected ? palette.surfaceMuted : "transparent" }}
    >
      {children}
      <Text numberOfLines={2} style={{ color: palette.text, fontFamily: fonts.sans, fontSize: 12, lineHeight: 15, textAlign: "center", fontWeight: selected ? "700" : "400" }}>{name}</Text>
    </Pressable>
  );
}

/** The row of categories: «Todas» first, then the catalogue's own order. Scrolls sideways; the next tile always peeks. */
export function CategoryRail({ categories, selected, onSelect }: { readonly categories: readonly MarketplaceCategory[]; readonly selected: string | undefined; readonly onSelect: (slug: string | undefined) => void }): ReactNode {
  const t = useT();
  return (
    <View role="navigation" aria-label={t("directory.guestMarketplace.categoriesLabel")} testID="marketplace-rail">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing[4], paddingBottom: spacing[2] }} style={{ marginHorizontal: -spacing[4] }}>
        <CategoryItem name={t("directory.guestMarketplace.all")} selected={selected === undefined} onPress={() => onSelect(undefined)} testID="category-all"><AllTile /></CategoryItem>
        {categories.map((category) => (
          <CategoryItem key={category.code} name={category.name} selected={selected === category.slug} onPress={() => onSelect(category.slug)} testID={`category-${category.code}`}><CategoryTile slug={category.slug} name={category.name} /></CategoryItem>
        ))}
      </ScrollView>
    </View>
  );
}

/** What the guest typed for the price and the date, not yet applied. The city applies the moment it is chosen. */
interface Draft { readonly price: string; readonly date: string }
/** What the guest applied: `city` undefined follows the celebration's city; "" is all of Bolivia. */
interface Filters extends Draft { readonly city?: string }
const NO_FILTERS: Filters = { price: "", date: "" };

function Filters({ city, onCity, draft, onDraft, onApply, onClear, canClear, active }: {
  readonly city: string; readonly onCity: (slug: string) => void; readonly draft: Draft; readonly onDraft: (next: Draft) => void; readonly onApply: () => void; readonly onClear: () => void; readonly canClear: boolean; readonly active: number;
}): ReactNode {
  const t = useT();
  const palette = useColors();
  const [open, setOpen] = useState(false);
  const label = t("directory.guestMarketplace.filters.more");
  return (
    <View accessibilityRole="search" aria-label={t("directory.guestMarketplace.filters.legend")} style={{ gap: spacing[3] }} testID="marketplace-filters">
      <View style={{ gap: spacing[1] }}>
        <Text style={{ color: palette.text, fontFamily: fonts.sans, fontSize: 14, fontWeight: "600" }}>{t("directory.guestMarketplace.cityLabel")}</Text>
        <FilterSelect label={t("directory.guestMarketplace.cityLabel")} value={city} onChange={onCity} testID="marketplace-city"
          options={[{ value: "", label: t("directory.guestMarketplace.allBolivia") }, ...PROVIDER_CITIES.map((item) => ({ value: item.slug, label: item.name }))]} />
      </View>
      {/* Price and date sit behind one control so the list stays in reach on a phone; the count says how many are applied. */}
      <Pressable accessibilityRole="button" accessibilityLabel={active ? `${label} (${active})` : label} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setOpen((value) => !value)} style={{ minHeight: MIN_TOUCH, justifyContent: "center", alignSelf: "flex-start" }} testID="marketplace-more-filters">
        <Text style={{ color: palette.text, fontFamily: fonts.sans, fontWeight: "600", textDecorationLine: "underline" }}>{open ? "− " : "+ "}{label}{active ? ` (${active})` : ""}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: spacing[3] }}>
          <Field label={t("directory.guestMarketplace.filters.price")} help={t("directory.guestMarketplace.filters.priceHelp")} value={draft.price} onChange={(value) => onDraft({ ...draft, price: value.replace(/[^0-9]/g, "") })} keyboardType="number-pad" testID="marketplace-price" />
          <DatePicker label={t("directory.guestMarketplace.filters.date")} value={draft.date} onChange={(value: string) => onDraft({ ...draft, date: value })} testID="marketplace-date" />
          <ActionButton icon="search" variant="secondary" label={t("directory.guestMarketplace.apply")} onPress={onApply} testID="marketplace-apply" />
        </View>
      ) : null}
      {canClear ? <ActionButton icon="close" variant="secondary" label={t("directory.guestMarketplace.filters.clear")} onPress={onClear} testID="marketplace-clear" /> : null}
    </View>
  );
}

function ProviderCard({ card, categoryName, locale, onNavigate }: { readonly card: MarketplaceCard; readonly categoryName: string; readonly locale: GuestLocale; readonly onNavigate: (path: string) => void }): ReactNode {
  const t = useT();
  const s = useSearchStyles();
  const business = card.providerName ?? card.name;
  const price = card.priceFrom ? formatMinor(card.priceFrom.amountMinor, card.priceFrom.currency, locale) : null;
  const open = (): void => onNavigate(`/p/${encodeURIComponent(card.providerSlug)}`);
  return (
    <View style={s.card} testID={`provider-${card.listingId}`}>
      {card.imageUrl
        ? <Image source={{ uri: card.imageUrl }} style={{ width: 96, height: 72, borderRadius: radius.md }} accessible={false} accessibilityIgnoresInvertColors />
        : <View aria-hidden style={{ width: 96, height: 72, borderRadius: radius.md, backgroundColor: s.palette.canvas, alignItems: "center", justifyContent: "center" }}><Text style={[s.h2, { fontSize: 28 }]}>{business.trim().charAt(0).toLocaleUpperCase(locale)}</Text></View>}
      <View style={{ flex: 1, minWidth: 0, gap: spacing[1] }}>
        <Pressable accessibilityRole="link" onPress={open} style={{ minHeight: MIN_TOUCH, justifyContent: "center" }} testID={`open-provider-${card.listingId}`}>
          <Text accessibilityRole="header" aria-level={2} style={[s.h2, { fontSize: 18, lineHeight: 24, textDecorationLine: "underline" }]}>{business}</Text>
        </Pressable>
        <Text style={s.lead}>{card.name !== business ? t("directory.guestMarketplace.offerOf", { offer: card.name, category: categoryName }) : categoryName} · {card.city}</Text>
        {card.summary ? <Text style={[s.lead, { fontSize: 14 }]} numberOfLines={3}>{card.summary}</Text> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[2] }}>
          {card.verified ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[1] }}><CheckMark size={14} /><Text style={{ color: s.palette.text, fontFamily: fonts.sans, fontWeight: "600" }}>{t("directory.guestMarketplace.verified")}</Text></View> : null}
          {card.sponsored ? <Text style={{ color: s.palette.text, fontFamily: fonts.sans, fontWeight: "600", borderWidth: 1, borderColor: s.palette.border, borderRadius: radius.md, paddingHorizontal: spacing[2], paddingVertical: 2 }} testID={`sponsored-${card.listingId}`}>{t("directory.guestMarketplace.sponsored")}</Text> : null}
        </View>
        {price ? <Text style={{ color: s.palette.text, fontFamily: fonts.sans, fontVariant: ["tabular-nums"] }}>{t("directory.guestMarketplace.priceFrom", { price })}</Text> : null}
        <ActionButton icon="arrow" variant="secondary" label={t("directory.guestMarketplace.viewProvider")} accessibilityLabel={`${t("directory.guestMarketplace.viewProvider")}: ${business}`} onPress={open} testID={`view-provider-${card.listingId}`} />
      </View>
    </View>
  );
}

/** Static placeholder blocks: the shape of what is coming, announced as busy. Nothing pulses. */
function Placeholder({ label }: { readonly label: string }): ReactNode {
  const palette = useColors();
  const block = (height: number, key: number) => <View key={key} style={{ height, borderRadius: radius.lg, backgroundColor: palette.surfaceMuted }} />;
  return <View role="status" aria-busy accessibilityLabel={label} style={{ gap: spacing[3] }} testID="marketplace-loading">{[96, 96, 96].map(block)}</View>;
}

function StateBlock({ testID, illustration, title, body, children }: { readonly testID: string; readonly illustration: "offline" | "emptySearch" | "notFound"; readonly title: string; readonly body: string; readonly children?: ReactNode }): ReactNode {
  return <View role="status" style={{ gap: spacing[3] }} testID={testID}><EmptyState illustration={illustration} title={title} body={body} />{children}</View>;
}

/** The screen that answers when the marketplace is off in this build, the invitation is not published, or the catalogue switched it off. */
function Unavailable({ slug, onNavigate }: { readonly slug: string; readonly onNavigate: (path: string) => void }): ReactNode {
  const t = useT();
  const s = useSearchStyles();
  return (
    <View role="main" style={[s.page, { padding: spacing[4] }]} testID="marketplace-unavailable">
      <EmptyState illustration="notFound" title={t("directory.guestMarketplace.unavailable.title")} body={t("directory.guestMarketplace.unavailable.body")} action={<ActionButton icon="back" variant="secondary" label={t("directory.guestMarketplace.back")} onPress={() => onNavigate(invitationRoute(slug))} testID="marketplace-unavailable-back" />} />
    </View>
  );
}

const isNotFound = (error: unknown): boolean => error instanceof ApiError && error.status === 404;

export interface MarketplaceScreenProps { readonly slug: string; readonly onNavigate: (path: string) => void }

export function MarketplaceScreen({ slug, onNavigate }: MarketplaceScreenProps): ReactNode {
  if (!guestMarketplaceEnabled()) return <Unavailable slug={slug} onNavigate={onNavigate} />;
  return <Marketplace slug={slug} onNavigate={onNavigate} />;
}

function Marketplace({ slug, onNavigate }: MarketplaceScreenProps): ReactNode {
  const t = useT();
  const locale = useGuestLocale();
  const s = useSearchStyles();
  const client = useApiClient();
  const view = usePublicCelebration<PublicRead>(client, slug);
  const eventType = view.data?.eventType?.code;
  const hint = useMemo(() => celebrationCityHint(view.data?.content, PROVIDER_CITIES), [view.data?.content]);
  // City: the guest's own choice wins; otherwise the celebration's city, when its content names one the catalogue serves. «All of Bolivia» is an explicit "".
  const [applied, setApplied] = useState<Filters>(NO_FILTERS);
  const [draft, setDraft] = useState<Draft>({ price: "", date: "" });
  const city = applied.city === undefined ? hint : applied.city || undefined;
  const [category, setCategory] = useState<string | undefined>(undefined);
  const maxPriceMinor = applied.price ? Number(applied.price) * MINOR_PER_UNIT : undefined;
  const ready = Boolean(view.data);

  const categories = useMarketplaceCategories(client, { ...(eventType ? { eventType } : {}), ...(city ? { city } : {}), locale }, ready);
  const search = useMarketplaceSearch(client, { ...(category ? { category } : {}), ...(city ? { city } : {}), ...(eventType ? { eventType } : {}), ...(maxPriceMinor !== undefined ? { maxPriceMinor } : {}), ...(applied.date ? { date: applied.date } : {}) }, ready);
  const onViewable = useImpressions(SURFACE);

  // The partner's page and the quote that follow say where the guest came from (statistics only; never a guest id, a link or a token).
  useEffect(() => { if (view.data?.celebrationId) rememberMarketplaceOrigin({ celebrationId: view.data.celebrationId, eventType, slug }); }, [view.data?.celebrationId, eventType, slug]);

  const names = useMemo(() => Object.fromEntries((categories.data ?? []).map((item) => [item.code, item.name])), [categories.data]);
  const cards = useMemo(() => search.data?.pages.flatMap((page) => page.items) ?? [], [search.data]);
  const total = search.data?.pages[0]?.total ?? 0;
  const hasFilters = Boolean(applied.price || applied.date);

  if (view.isError && isNotFound(view.error)) return <Unavailable slug={slug} onNavigate={onNavigate} />;
  // The catalogue answers 404 MARKETPLACE_DISABLED while its own switch is off: the page does not exist, exactly as when this build's switch is off.
  if (categories.isError && isNotFound(categories.error)) return <Unavailable slug={slug} onNavigate={onNavigate} />;
  if (search.isError && isNotFound(search.error)) return <Unavailable slug={slug} onNavigate={onNavigate} />;

  const apply = (): void => { setApplied((current) => ({ ...current, price: draft.price, date: draft.date })); };
  const chooseCity = (slug: string): void => { setApplied((current) => ({ ...current, city: slug })); setCategory(undefined); };
  // Back to how the page opened: the celebration's city (when it has one), every category, no price and no date.
  const clear = (): void => { setApplied(NO_FILTERS); setDraft({ price: "", date: "" }); setCategory(undefined); };
  const retry = (): void => { void view.refetch(); void categories.refetch(); void search.refetch(); };
  const failed = view.isError || categories.isError || search.isError;
  const loading = !failed && (view.isPending || categories.isPending || search.isPending);
  const noCatalog = !failed && !loading && (categories.data?.length ?? 0) === 0 && !city && !category && !hasFilters && cards.length === 0;

  const header = (
    <View style={[s.column, { paddingBottom: spacing[4] }]}>
      <View style={{ gap: spacing[2], paddingTop: spacing[6] }}>
        <TextLink label={t("directory.guestMarketplace.back")} path={invitationRoute(slug)} onNavigate={onNavigate} />
        <Text accessibilityRole="header" aria-level={1} style={s.h1}>{t("directory.guestMarketplace.title")}</Text>
        {view.data?.content?.title ? <Text style={s.lead}>{view.data.content.title}</Text> : null}
        <Text style={[s.lead, { fontSize: 14 }]} testID="marketplace-trust">{t("directory.guestMarketplace.trust")}</Text>
      </View>
      {loading ? <Placeholder label={t("common.loading")} /> : null}
      {failed ? (
        <StateBlock testID="marketplace-error" illustration="offline" title={t("directory.guestMarketplace.error.title")} body={t("directory.guestMarketplace.error.body")}>
          <ActionButton icon="refresh" label={t("directory.guestMarketplace.error.retry")} onPress={retry} testID="marketplace-retry" />
        </StateBlock>
      ) : null}
      {noCatalog ? <StateBlock testID="marketplace-empty-catalog" illustration="emptySearch" title={t("directory.guestMarketplace.emptyCatalog.title")} body={t("directory.guestMarketplace.emptyCatalog.body")} /> : null}
      {!failed && !loading && !noCatalog ? (
        <>
          <Filters city={city ?? ""} onCity={chooseCity} draft={draft} onDraft={setDraft} onApply={apply} onClear={clear} active={(applied.price ? 1 : 0) + (applied.date ? 1 : 0)} canClear={hasFilters || applied.city !== undefined || category !== undefined} />
          <CategoryRail categories={categories.data ?? []} selected={category} onSelect={setCategory} />
          {cards.length > 0 ? <Text role="status" aria-live="polite" aria-busy={search.isPlaceholderData} style={s.lead} testID="marketplace-count">{t("directory.guestMarketplace.resultCount", { count: total })}</Text> : null}
          {cards.length === 0 ? (
            <StateBlock testID="marketplace-empty" illustration="emptySearch" title={t("directory.guestMarketplace.empty.title")} body={t("directory.guestMarketplace.empty.body")}>
              {city ? <ActionButton icon="pin" label={t("directory.guestMarketplace.empty.seeAll")} onPress={() => chooseCity("")} testID="marketplace-see-all" /> : null}
              {category || hasFilters || applied.city !== undefined ? <ActionButton icon="close" variant="secondary" label={t("directory.guestMarketplace.empty.clear")} onPress={clear} testID="marketplace-empty-clear" /> : null}
            </StateBlock>
          ) : null}
        </>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ paddingBottom: spacing[8] }}>
      <View style={[s.column, { gap: spacing[3] }]}>
        {search.hasNextPage ? <ActionButton icon="arrow" variant="secondary" label={t("directory.guestMarketplace.loadMore")} busy={search.isFetchingNextPage} onPress={() => { void search.fetchNextPage(); }} testID="marketplace-more" /> : null}
        <LanguageSwitch />
      </View>
      {/* The one action that is always at hand, fixed at the bottom: back to the invitation the guest came from. */}
      <StickyActions label={t("common.actions")}>
        <ActionButton icon="back" variant="secondary" label={t("directory.guestMarketplace.back")} onPress={() => onNavigate(invitationRoute(slug))} testID="marketplace-back" />
      </StickyActions>
    </View>
  );

  return (
    <ActionDock fixed>
      <FlatList
        role="main"
        style={s.page}
        contentContainerStyle={{ flexGrow: 1 }}
        data={cards}
        keyExtractor={(card) => card.listingId}
        renderItem={({ item }) => <View style={[s.column, { paddingBottom: spacing[3], maxWidth: COLUMN }]}><ProviderCard card={item} categoryName={names[item.category] ?? item.category} locale={locale} onNavigate={onNavigate} /></View>}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={VIEWABILITY}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        keyboardShouldPersistTaps="handled"
        testID="marketplace-screen"
      />
    </ActionDock>
  );
}
