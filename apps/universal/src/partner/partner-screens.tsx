import { useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { spacing, radius, type ColorToken } from "@rsvp/design-tokens";
import { isFutureDate, isValidPhone, quoteSchema, toMinor } from "@rsvp/forms";
import { formatMinor, monthLabel as monthName, monthPhrase, timeZoneName } from "@rsvp/i18n";
import {
  agendaEmptiness, categoryLabel, dayState, FACT_LEAD_KEY, hoursLines, messageLocaleOf, offerKind, PROVIDER_CATEGORIES, PROVIDER_CITIES, quoteFailureMessage, shiftMonth, todayIn, useBookDate, useCelebrationBySlug, useMonthCalendar, useOfferCategories, usePartnerContext, useQuote, zoneName,
  type DirectoryCard, type Partner, type PartnerContext, type QuoteReceipt
} from "@rsvp/query-hooks";
import { ActionDock, ArtScope, Avatar, Checkbox, CheckMark, DatePicker, EmptyState, Select, Skeleton, StickyActions, fonts } from "@rsvp/ui";
import { LanguageSwitch } from "../auth/auth-ui";
import { loginHref } from "../auth/routes";
import { PageTop, TextLink, useSearchStyles, type DirectoryProps } from "../directory/directory-screens";
import { ActionButton, Field, Notice, useStyles } from "../host/ui";
import { AppLanguageOnly } from "../guest/guest-language";
import { currentQuoteOrigin, readMarketplaceOrigin } from "../guest/marketplace-origin";
import type { PublicCelebrationView } from "@rsvp/celebration-theme/model";
import { ProviderWhatsappPicker, usePartnerOpen, type ProviderWhatsappTarget } from "../messages/provider-contact";
import { partnerRedirectUrl, type PartnerMessageChoice } from "../platform/partner-link";
import { PlaceView } from "../platform/place-view";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { PhoneField } from "../platform/phone-field";

/**
 * B5–B11 in the app, the mirror of the partner microsite: `/p/{slug}` (who, offers, coverage, contact after the platform
 * disclaimer), `/p/{slug}/catalogo`, `/p/{slug}/catalogo/{sku}` (fulfillment before any contact), `/p/{slug}/agenda` (free days
 * in the provider's time zone, date request) and `/p/{slug}/cotizar` (quote cart). Same partner model as the web
 * (`loadPartnerContext`); every contact goes through the redirector `/r/{listingId}`; quotes and date requests use the
 * app's own session, and a 401 offers this app's sign-in with the way back.
 */

const SURFACE = "APP";
const base = (slug: string): string => `/p/${encodeURIComponent(slug)}`;

/** The contact through the redirector; null for a listing id the redirector does not accept (shown without the button). */
function contactUrl(listingId: string, destination: string, locale: string, message: PartnerMessageChoice = {}): string | null {
  // Came from «Proveedores para mi evento»: the lead counts as that tab's (surface and the celebration's own public id and slug, so /r names the
  // celebration in the WhatsApp message; never a guest or a link).
  const origin = readMarketplaceOrigin();
  const context = origin
    ? { surface: "CELEBRATION_SITE", celebrationId: origin.celebrationId, ...(origin.slug ? { celebrationSlug: origin.slug } : {}), ...(origin.eventType ? { eventType: origin.eventType } : {}) }
    : { surface: SURFACE };
  try { return partnerRedirectUrl(listingId, { destination, locale, ...context, ...(destination === "WHATSAPP" ? message : {}) }); } catch { return null; }
}

/** A text of the public celebration content, when it is one. */
const contentText = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value : undefined);

function Page({ children, testID, actions }: { readonly children: ReactNode; readonly testID: string; /** The one primary action, fixed at the bottom of the screen. */ readonly actions?: ReactNode }): ReactNode {
  const s = useSearchStyles();
  const scroller = (
    <ScrollView role="main" tabIndex={0} style={s.page} contentContainerStyle={{ paddingBottom: spacing[12] }} testID={testID}>
      <View style={s.column}>{children}<LanguageSwitch />{actions}</View>
    </ScrollView>
  );
  return <ArtScope>{actions ? <ActionDock fixed>{scroller}</ActionDock> : scroller}</ArtScope>;
}

function Loading(): ReactNode {
  const t = useT();
  return <Page testID="partner-loading"><View aria-busy accessibilityLabel={t("common.loading")} style={{ gap: spacing[3], paddingTop: spacing[8] }}><Skeleton width="60%" height={32} /><Skeleton width="100%" height={180} radius={12} /><Skeleton width="100%" height={96} radius={12} /></View></Page>;
}

function NotFound({ onNavigate }: DirectoryProps): ReactNode {
  const t = useT();
  return (
    <Page testID="partner-not-found">
      <EmptyState illustration="notFound" title={t("partner.notFound.title")} body={t("partner.notFound.body")} />
      <ActionButton icon="back" variant="secondary" label={t("partner.backToDirectory")} onPress={() => onNavigate("/proveedores")} />
    </Page>
  );
}

function Unavailable({ onRetry, onNavigate, body }: { readonly onRetry: () => void; readonly body?: string } & DirectoryProps): ReactNode {
  const t = useT();
  return (
    <Page testID="partner-unavailable">
      <EmptyState illustration="offline" title={t("partner.unavailable.title")} body={body ?? t("partner.unavailable.body")} />
      <ActionButton icon="refresh" label={t("directory.retry")} onPress={onRetry} testID="partner-retry" />
      <ActionButton icon="back" variant="secondary" label={t("partner.backToDirectory")} onPress={() => onNavigate("/proveedores")} />
    </Page>
  );
}

/** Loads the partner and renders the not-found / unavailable states the same way on every microsite page. */
function WithPartner({ slug, needsProfile = false, onNavigate, children }: { readonly slug: string; readonly needsProfile?: boolean; readonly children: (context: Extract<PartnerContext, { state: "ok" }> | { readonly state: "partial"; readonly partner: Partner }) => ReactNode } & DirectoryProps): ReactNode {
  const t = useT();
  const client = useApiClient();
  const context = usePartnerContext(client, slug);
  if (context.isPending) return <Loading />;
  const data = context.data;
  if (!data || context.isError) return <Unavailable onRetry={() => { void context.refetch(); }} onNavigate={onNavigate} />;
  if (data.state === "not-found") return <NotFound onNavigate={onNavigate} />;
  if (data.state === "unavailable") {
    // The cards are public: the microsite and its catalogue still show; only quote and agenda need the provider's profile.
    if (data.partner && !needsProfile) return children({ state: "partial", partner: data.partner });
    return <Unavailable onRetry={() => { void context.refetch(); }} onNavigate={onNavigate} {...(data.partner ? { body: t("quote.unavailable") } : {})} />;
  }
  return children(data);
}

/** The categories the catalogue publishes (names and listing types); empty while loading or unreachable. */
function useCategories() {
  const client = useApiClient();
  const locale = useLocale();
  return useOfferCategories(client, locale).data?.items ?? [];
}

function Money({ card }: { readonly card: Pick<DirectoryCard, "priceFrom"> }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const s = useSearchStyles();
  return card.priceFrom ? <Text style={[s.lead, { color: s.palette.text, fontVariant: ["tabular-nums"] }]}>{t("directory.priceFrom", { price: formatMinor(card.priceFrom.amountMinor, card.priceFrom.currency, locale) })}</Text> : null;
}

/**
 * REQ-F25-05: the platform disclaimer always precedes the contact buttons, and every button goes through /r/.
 * W5-2: «Escribir por WhatsApp» first opens the message picker (the provider's messages or DOne's, the final text in the reader's language), then
 * /r with the chosen `template`; on the microsite's home (no `offer`) the case is PROVIDER_INBOUND_GENERAL. A refused opening is shown (W5-5).
 */
function Contact({ partner, listingId, destinations, offer }: { readonly partner: Partner; readonly listingId: string; readonly destinations: readonly string[]; /** The offer of `/p/{slug}/catalogo/{sku}`; absent on the home. */ readonly offer?: DirectoryCard }): ReactNode {
  const t = useT();
  const s = useSearchStyles();
  const locale = useLocale();
  const client = useApiClient();
  const origin = readMarketplaceOrigin();
  // The public facts /r reads from the celebration's slug (only when the person came from that celebration's marketplace tab).
  const page = useCelebrationBySlug<PublicCelebrationView>(client, origin?.slug ?? "").data;
  const { open, error } = usePartnerOpen("contact");
  const [writing, setWriting] = useState(false);
  const message: PartnerMessageChoice = offer ? {} : { messageCase: "PROVIDER_INBOUND_GENERAL" };
  const usable = destinations.filter((destination) => contactUrl(listingId, destination, locale) !== null);
  const press = (destination: string): void => {
    if (destination !== "WHATSAPP") { const url = contactUrl(listingId, destination, locale); if (url) void open(url); return; }
    setWriting(true);
  };
  // Built on every render, so the celebration's public facts that arrive after the tap still reach the preview.
  const whatsapp: ProviderWhatsappTarget | null = writing ? {
    provider: { slug: partner.slug }, providerName: partner.name, listingId, ...(offer ? {} : { messageCase: "PROVIDER_INBOUND_GENERAL" as const }),
    preview: {
      ...(offer ? { offer: { title: offer.name, priceMinor: offer.priceFrom?.amountMinor, currency: offer.priceFrom?.currency } } : {}),
      celebration: page ? { title: contentText(page.content?.["title"]), eventDate: contentText(page.content?.["eventDate"]), timeZone: page.timeZone } : undefined
    },
    link: (template) => contactUrl(listingId, "WHATSAPP", locale, { ...message, template }) ?? ""
  } : null;
  return (
    <View style={{ gap: spacing[3] }} testID="partner-contact">
      <Text accessibilityRole="header" aria-level={2} style={s.h2}>{t("partner.contact")}</Text>
      <Text style={s.lead} testID="partner-disclaimer"><Text style={{ fontWeight: "700" }}>{t("partner.fineprint")}.</Text> {t("partner.disclaimer", { name: partner.name })}</Text>
      {usable.length ? usable.map((destination) => <ActionButton key={destination} icon="arrow" variant="secondary" label={t(`partner.destination.${destination}`, { name: partner.name })} onPress={() => press(destination)} testID={`contact-${destination}`} />)
        : <Text role="status" style={s.lead}>{t("partner.noContact")}</Text>}
      {error}
      <ProviderWhatsappPicker target={whatsapp} locale={messageLocaleOf(locale)} onClose={() => setWriting(false)} />
    </View>
  );
}

/** B5 · the microsite home. */
function PartnerScreenView({ slug, onNavigate }: { readonly slug: string } & DirectoryProps): ReactNode {
  return <WithPartner slug={slug} onNavigate={onNavigate}>{({ partner }) => <PartnerBody partner={partner} onNavigate={onNavigate} />}</WithPartner>;
}

function PartnerBody({ partner, onNavigate }: { readonly partner: Partner } & DirectoryProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const s = useSearchStyles();
  const categories = useCategories();
  const [failedImage, setFailedImage] = useState<string>();
  const category = categoryLabel(partner.category, t, Object.fromEntries(categories.map((item) => [item.code, item.name])));
  const categorySlug = PROVIDER_CATEGORIES.find((entry) => entry.code === partner.category)?.slug;
  const facts = { name: partner.name, category: category.toLocaleLowerCase(locale), city: partner.city };
  const here = base(partner.slug);
  const hours = hoursLines(partner.businessHours ?? partner.hours, locale);
  const heroImage = partner.logoUrl ?? partner.imageUrl;
  const heroAlt = partner.logoUrl ? t("partner.logoAlt", { name: partner.name }) : t("partner.imageAlt", { name: partner.name, category, city: partner.city });
  // Came from «Proveedores para mi evento»: the way back to that invitation (the address is a validated slug from memory, never a guest or a link).
  const fromInvitation = readMarketplaceOrigin()?.slug;
  return (
    <Page testID="partner-screen" actions={(
      <StickyActions label={t("common.actions")}>
        <ActionButton icon="arrow" label={t("detail.quote")} onPress={() => onNavigate(`${here}/cotizar`)} testID="partner-quote" />
      </StickyActions>
    )}>
      {fromInvitation ? <TextLink label={t("directory.guestMarketplace.back")} path={`/c/${encodeURIComponent(fromInvitation)}`} onNavigate={onNavigate} /> : null}
      <PageTop items={[...(categorySlug ? [{ label: category, href: `/proveedores/${categorySlug}` }] : []), { label: partner.name }]} title={partner.name} {...(heroImage ? {} : { art: "provider" as const })} onNavigate={onNavigate} />
      {heroImage ? (
        <View style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radius.lg, backgroundColor: s.palette.surfaceMuted, overflow: "hidden", alignItems: "center", justifyContent: "center", padding: partner.logoUrl ? spacing[4] : 0 }} testID="partner-hero">
          {heroImage === failedImage ? <Avatar name={partner.name} size={72} /> : (
            <Image source={{ uri: heroImage }} accessibilityLabel={heroAlt} style={{ width: "100%", height: "100%" }}
              resizeMode={partner.logoUrl ? "contain" : "cover"} onError={() => setFailedImage(heroImage)} testID={partner.logoUrl ? "partner-logo" : undefined} />
          )}
        </View>
      ) : null}
      <Text style={s.lead}>{category} · {partner.city}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}><CheckMark size={16} /><Text style={{ color: s.palette.text, fontFamily: fonts.sans, fontWeight: "600" }}>{t("directory.verified")}</Text></View>
      <TextLink label={t("detail.agenda")} path={`${here}/agenda`} onNavigate={onNavigate} />

      <View style={{ gap: spacing[3] }} testID="partner-services">
        <Text accessibilityRole="header" aria-level={2} style={s.h2}>{t("partner.services")}</Text>
        {partner.listings.length ? partner.listings.map((listing) => (
          <View key={listing.listingId} style={[s.card, { flexDirection: "column", gap: spacing[1] }]}>
            <TextLink label={listing.name} path={`${here}/catalogo/${encodeURIComponent(listing.listingId)}`} onNavigate={onNavigate} />
            {listing.summary ? <Text style={s.lead}>{listing.summary}</Text> : null}
            <Money card={listing} />
          </View>
        )) : <Text role="status" style={s.lead}>{t("partner.noServices")}</Text>}
        {partner.listings.length ? <TextLink label={t("partner.catalogLink")} path={`${here}/catalogo`} onNavigate={onNavigate} /> : null}
      </View>

      <View style={{ gap: spacing[2] }}>
        <Text accessibilityRole="header" aria-level={2} style={s.h2}>{t("partner.about")}</Text>
        <Text style={s.lead}>{partner.listings.length ? t(FACT_LEAD_KEY[offerKind(partner.listings, categories)], { ...facts, count: partner.listings.length }) : t("partner.factLeadNone", facts)}</Text>
        <Text style={s.lead}>{partner.summary ?? t("partner.noSummary")}</Text>
      </View>

      {partner.gallery?.length ? (
        <View style={{ gap: spacing[2] }} testID="partner-gallery">
          <Text accessibilityRole="header" aria-level={2} style={s.h2}>{t("partner.gallery")}</Text>
          {partner.gallery.map((picture) => <Image key={picture.url} source={{ uri: picture.url }} accessibilityLabel={picture.alt} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md }} resizeMode="cover" />)}
        </View>
      ) : null}

      <View style={{ gap: spacing[2] }} testID="partner-coverage">
        <Text accessibilityRole="header" aria-level={2} style={s.h2}>{t("partner.coverage")}</Text>
        <Text style={s.lead} testID="partner-zones">{partner.coverage.length ? partner.coverage.map(zoneName).join(" · ") : t("partner.noCoverage", { city: partner.city })}</Text>
        {partner.address || partner.point ? <PlaceView name={partner.name} address={partner.address} point={partner.point} /> : null}
      </View>

      {hours.length ? (
        <View style={{ gap: spacing[2] }} testID="partner-hours">
          {/* V70 · the hours are not coverage: their own heading, and the days in the reader's language. */}
          <Text accessibilityRole="header" aria-level={2} style={s.h2}>{t("partner.hours")}</Text>
          {hours.map((line) => <Text key={line} style={s.lead}>{line}</Text>)}
        </View>
      ) : null}

      <Contact partner={partner} listingId={partner.primaryListingId} destinations={partner.destinations} />
    </Page>
  );
}

/** B6 · the catalogue. */
function CatalogScreenView({ slug, onNavigate }: { readonly slug: string } & DirectoryProps): ReactNode {
  const t = useT();
  const s = useSearchStyles();
  return (
    <WithPartner slug={slug} onNavigate={onNavigate}>{({ partner }) => (
      <Page testID="catalog-screen">
        <PageTop items={[{ label: partner.name, href: base(slug) }, { label: t("partner.services") }]} title={t("catalog.title", { name: partner.name })} lead={t("catalog.intro")} art="productBox" onNavigate={onNavigate} />
        {partner.listings.length === 0 ? <Text role="status" style={s.lead}>{t("catalog.empty")}</Text> : partner.listings.map((listing) => (
          <View key={listing.listingId} style={[s.card, { flexDirection: "column", gap: spacing[2] }]} testID={`offer-${listing.listingId}`}>
            {/* V79 · the offer's name is its title; the summary (a sentence) reads under it. */}
            <Text accessibilityRole="header" aria-level={2} style={[s.h2, { fontSize: 18 }]}>{listing.name}</Text>
            {listing.summary ? <Text style={s.lead}>{listing.summary}</Text> : null}
            <Money card={listing} />
            {listing.fulfillment ? <Text style={s.lead}>{t(`fulfillment.responsibleValue.${listing.fulfillment.responsible === "CUSTOMER" ? "CUSTOMER" : "PROVIDER"}`)} · {listing.fulfillment.coverageZones.map(zoneName).join(", ")}</Text> : null}
            <ActionButton icon="arrow" variant="secondary" label={t("catalog.open")} onPress={() => onNavigate(`${base(slug)}/catalogo/${encodeURIComponent(listing.listingId)}`)} />
          </View>
        ))}
      </Page>
    )}</WithPartner>
  );
}

/** B7 · who is responsible, coverage, transport and lead time, always before any contact or quote button (REQ-F25-04). */
function FulfillmentNotice({ fulfillment, currency }: { readonly fulfillment: DirectoryCard["fulfillment"]; readonly currency: string }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const s = useSearchStyles();
  if (!fulfillment) return <Text role="status" style={s.lead} testID="fulfillment">{t("fulfillment.missing")}</Text>;
  const rows: readonly [string, string][] = [
    [t("fulfillment.responsible"), t(`fulfillment.responsibleValue.${fulfillment.responsible === "CUSTOMER" ? "CUSTOMER" : "PROVIDER"}`)],
    [t("fulfillment.coverage"), fulfillment.coverageZones.map(zoneName).join(", ")],
    [t("fulfillment.transport"), fulfillment.transportCostMinor !== undefined ? formatMinor(fulfillment.transportCostMinor, currency, locale) : t("fulfillment.transportNone")],
    [t("fulfillment.leadTime"), t("fulfillment.leadTimeValue", { days: fulfillment.leadTimeDays })],
    [t("fulfillment.conditions"), fulfillment.conditions]
  ];
  return (
    <View style={[s.card, { flexDirection: "column", gap: spacing[2] }]} testID="fulfillment">
      <Text accessibilityRole="header" aria-level={2} style={s.h2}>{t("fulfillment.title")}</Text>
      {rows.map(([term, value]) => <View key={term}><Text style={{ color: s.palette.text, fontFamily: fonts.sans, fontWeight: "600" }}>{term}</Text><Text style={s.lead}>{value}</Text></View>)}
      <Text style={s.lead}>{fulfillment.disclaimer}</Text>
    </View>
  );
}

function OfferScreenView({ slug, sku, onNavigate }: { readonly slug: string; readonly sku: string } & DirectoryProps): ReactNode {
  const t = useT();
  return (
    <WithPartner slug={slug} onNavigate={onNavigate}>{({ partner }) => {
      const listing = partner.listings.find((item) => item.listingId === sku);
      if (!listing) return <Page testID="offer-not-found"><EmptyState illustration="notFound" title={t("detail.notFound")} body={t("catalog.intro")} /><ActionButton icon="back" variant="secondary" label={t("partner.catalogLink")} onPress={() => onNavigate(`${base(slug)}/catalogo`)} /></Page>;
      const destinations = listing.destinations?.length ? listing.destinations : ["OFFICIAL_SITE"];
      return (
        <Page testID="offer-screen">
          <PageTop items={[{ label: partner.name, href: base(slug) }, { label: t("partner.services"), href: `${base(slug)}/catalogo` }, { label: listing.name }]} title={listing.name} {...(listing.summary ? { lead: listing.summary } : {})} onNavigate={onNavigate} />
          <Money card={listing} />
          <FulfillmentNotice fulfillment={listing.fulfillment} currency={listing.priceFrom?.currency ?? "BOB"} />
          <View style={{ gap: spacing[2] }}>
            <ActionButton icon="arrow" label={t("detail.quote")} onPress={() => onNavigate(`${base(slug)}/cotizar?l=${encodeURIComponent(listing.listingId)}`)} testID="offer-quote" />
            <ActionButton icon="calendar" variant="secondary" label={t("detail.agenda")} onPress={() => onNavigate(`${base(slug)}/agenda`)} testID="offer-agenda" />
          </View>
          <Contact partner={partner} listingId={listing.listingId} destinations={destinations} offer={listing} />
        </Page>
      );
    }}</WithPartner>
  );
}

type DayKind = "free" | "blocked" | "full";
type DayPalette = Readonly<Record<ColorToken, string>>;
type DayRoles = { readonly edge: ColorToken; readonly ground: ColorToken; readonly ink: ColorToken; readonly mark?: ColorToken };
/**
 * V74 · the three kinds of day of the public agenda, as palette roles. The public site (`.agenda-day` / `.agenda-legend` in seo-web's
 * provider.css) paints the same roles, and `apps/seo-web/tests/p5-ficha-web.test.tsx` pins them there. `edge` outlines the cell and its
 * legend sample and reaches 3:1 against the page and the card (WCAG 1.4.11), so the decorative `border` is never used; `ground` fills it;
 * `ink` is the number (4.5:1); `mark` draws the shape that tells blocked (struck through) from full (a bar under the number), at 3:1.
 */
export const AGENDA_DAY_ROLES = {
  free: { edge: "success", ground: "successBg", ink: "text" },
  blocked: { edge: "fieldBorder", ground: "canvas", ink: "textMuted", mark: "textMuted" },
  full: { edge: "fieldBorder", ground: "surfaceMuted", ink: "textMuted", mark: "textMuted" }
} as const satisfies Record<DayKind, DayRoles>;
/**
 * V74 · how each kind of day looks, in the grid and in its legend: the roles of `AGENDA_DAY_ROLES`. Free: a green ground with a green edge.
 * Blocked (the provider closed it): an empty, dashed cell with the number struck through. Full (no slot left): a filled cell with a bar
 * under the number. Never colour alone.
 */
export function dayLook(kind: DayKind, palette: DayPalette): { readonly cell: object; readonly text: object; readonly mark: object } {
  const look: DayRoles = AGENDA_DAY_ROLES[kind];
  const mark = { position: "absolute", bottom: 6, width: 14, height: 2, borderRadius: 1, backgroundColor: palette[look.mark ?? look.ink] } as const;
  const cell = { borderWidth: 1, borderStyle: kind === "blocked" ? "dashed" : "solid", borderColor: palette[look.edge], backgroundColor: palette[look.ground] } as const;
  return { cell, text: { color: palette[look.ink], textDecorationLine: kind === "blocked" ? "line-through" : "none" }, mark };
}

type Outcome = { readonly kind: "requested" | "blocked" | "full" | "signin" | "generic"; readonly text: string };

/** B10/B11 · free days in the provider's time zone; 422 (blocked day) and 409 (last slot gone) read differently (REQ-F26-05). */
function AgendaScreenView({ slug, onNavigate }: { readonly slug: string } & DirectoryProps): ReactNode {
  return <WithPartner slug={slug} needsProfile onNavigate={onNavigate}>{(context) => context.state === "ok" ? <AgendaBody slug={slug} partner={context.partner} providerId={context.profile.id} timeZone={context.profile.timeZone} onNavigate={onNavigate} /> : null}</WithPartner>;
}

function AgendaBody({ slug, partner, providerId, timeZone, onNavigate }: { readonly slug: string; readonly partner: Partner; readonly providerId: string; readonly timeZone: string } & DirectoryProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const s = useSearchStyles();
  const client = useApiClient();
  const [month, setMonth] = useState(() => todayIn(timeZone).month);
  const [picked, setPicked] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const calendar = useMonthCalendar(client, providerId, month);
  const book = useBookDate(client, providerId);
  // Only the first letter is raised («Noviembre de 2026»): `textTransform: "capitalize"` raised every word («Noviembre De 2026»).
  const monthLabel = monthName(month, locale);
  // Inside a sentence the month keeps its lower case («para febrero de 2027»).
  const monthInText = monthPhrase(month, locale);
  const dateLabel = (iso: string): string => new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2023, 0, 1 + index))));
  const days = calendar.data?.days ?? [];
  // A month with nothing to pick says why and what to do instead of leaving an empty grid (same rule as the web).
  const empty = calendar.data ? agendaEmptiness(days) : null;
  const lead = days[0] ? days[0].weekday : 0;
  const move = (delta: number): void => { setMonth(shiftMonth(month, delta)); setPicked(null); };
  const request = (): void => {
    if (!picked || book.isPending) return;
    setOutcome(null);
    book.mutate({ date: picked }, {
      onSuccess: (booking) => setOutcome({ kind: "requested", text: t("agenda.outcome.requestedBody", { date: dateLabel(picked), name: partner.name, expires: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(booking.expiresAt)) }) }),
      onError: (error) => {
        const status = error instanceof ApiError ? error.status : 0;
        if (status === 422) setOutcome({ kind: "blocked", text: t("agenda.outcome.blocked") });
        else if (status === 409) { setOutcome({ kind: "full", text: t("agenda.outcome.noCapacity") }); setPicked(null); }
        else if (status === 401) setOutcome({ kind: "signin", text: t("agenda.outcome.signIn") });
        else setOutcome({ kind: "generic", text: t("agenda.outcome.generic") });
      }
    });
  };
  const cell = `${100 / 7}%` as const;
  return (
    <Page testID="agenda-screen">
      <PageTop items={[{ label: partner.name, href: base(slug) }, { label: t("detail.agenda") }]} title={t("agenda.title", { name: partner.name })} art="freeAgenda" lead={t("agenda.intro", { zone: timeZoneName(calendar.data?.timeZone ?? timeZone, locale) })} onNavigate={onNavigate} />
      {/* The month on its own line and the two buttons in a row that may wrap: at 360 px the three never fit side by side. */}
      <Text accessibilityLiveRegion="polite" accessibilityRole="header" aria-level={2} style={s.h2} testID="agenda-month">{monthLabel}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: spacing[2] }}>
        <ActionButton icon="back" variant="secondary" label={t("agenda.prev")} onPress={() => move(-1)} testID="agenda-prev" />
        <ActionButton icon="arrow" variant="secondary" label={t("agenda.next")} onPress={() => move(1)} testID="agenda-next" />
      </View>
      {calendar.isPending ? <Text role="status" style={s.lead}>{t("agenda.loading")}</Text> : null}
      {calendar.isError ? <View role="alert" style={{ gap: spacing[2] }}><Text style={s.lead}>{t("agenda.error")}</Text><ActionButton icon="refresh" label={t("agenda.retry")} onPress={() => { void calendar.refetch(); }} /></View> : null}
      {empty ? (
        <View role="status" style={[s.card, { flexDirection: "column", gap: spacing[3] }]} testID="agenda-empty">
          <Text accessibilityRole="header" aria-level={2} style={[s.h2, { fontSize: 20 }]}>{t(`agenda.empty.${empty}Title`, { name: partner.name, month: monthInText })}</Text>
          <Text style={s.lead}>{t(`agenda.empty.${empty}Body`)}</Text>
          <ActionButton icon="arrow" label={t("agenda.empty.quote")} onPress={() => onNavigate(`${base(slug)}/cotizar`)} testID="agenda-empty-quote" />
          <ActionButton icon="calendar" variant="secondary" label={t("agenda.empty.nextMonth")} onPress={() => move(1)} testID="agenda-empty-next" />
        </View>
      ) : null}
      {calendar.data && empty !== "unpublished" ? (
        <View role="group" aria-label={t("agenda.month", { month: monthInText })} testID="agenda-grid">
          <View aria-hidden style={{ flexDirection: "row" }}>{weekdays.map((name, index) => <Text key={index} style={[s.lead, { width: cell, textAlign: "center", fontSize: 12 }]}>{name}</Text>)}</View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {Array.from({ length: lead }, (_, index) => <View key={`pad-${index}`} style={{ width: cell }} />)}
            {days.map((day) => {
              const state = dayState(day);
              const chosen = picked === day.date;
              const label = t("agenda.dayLabel", { date: dateLabel(day.date), state: t(`agenda.${state}`) });
              return (
                <View key={day.date} style={{ width: cell, padding: 2 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={chosen} accessibilityState={{ selected: chosen, disabled: state !== "free" }} disabled={state !== "free"}
                    onPress={() => { setPicked(day.date); setOutcome(null); }} testID={`day-${day.date}`}
                    style={[{ minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.md }, dayLook(state, s.palette).cell, chosen ? { borderWidth: 2, borderStyle: "solid", borderColor: s.palette.text } : null]}>
                    <Text style={[{ fontFamily: fonts.sans, fontWeight: chosen ? "700" : "400" }, dayLook(state, s.palette).text]}>{Number(day.date.slice(8))}</Text>
                    {state === "full" ? <View aria-hidden style={dayLook(state, s.palette).mark} /> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
          {/* V74 · a legend with a sample of each kind of day: blocked and full differ in shape (dashed and struck through, or filled with a bar), not only in colour. */}
          <View role="list" aria-label={t("agenda.legend")} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[3], marginTop: spacing[2] }} testID="agenda-legend">
            {(["free", "blocked", "full"] as const).map((kind) => (
              <View key={kind} role="listitem" style={{ flexDirection: "row", alignItems: "center", gap: spacing[1] }} testID={`agenda-legend-${kind}`}>
                <View aria-hidden style={[{ width: 24, height: 24, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" }, dayLook(kind, s.palette).cell]}>
                  <Text style={[{ fontFamily: fonts.sans, fontSize: 11 }, dayLook(kind, s.palette).text]}>8</Text>
                  {kind === "full" ? <View style={[dayLook(kind, s.palette).mark, { width: 10, bottom: 3 }]} /> : null}
                </View>
                <Text style={[s.lead, { fontSize: 13 }]}>{t(`agenda.${kind}`)}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <View accessibilityLiveRegion="polite" testID="agenda-outcome">
        {outcome ? (
          <Notice kind={outcome.kind === "requested" ? "success" : "error"}>
            <Text role={outcome.kind === "requested" ? "status" : "alert"} style={s.lead}>{outcome.kind === "requested" ? <Text style={{ fontWeight: "700" }}>{t("agenda.outcome.requestedTitle")}. </Text> : null}{outcome.text}</Text>
            {outcome.kind === "signin" ? <ActionButton icon="arrow" label={t("quote.signIn.action")} onPress={() => onNavigate(loginHref(`${base(slug)}/agenda`))} testID="agenda-signin" /> : null}
          </Notice>
        ) : null}
      </View>
      {empty ? null : (
        <>
          <Text style={s.lead}>{picked ? t("agenda.selected", { date: dateLabel(picked) }) : t("agenda.select")}</Text>
          <ActionButton icon="calendar" label={book.isPending ? t("agenda.requesting") : t("agenda.request")} busy={book.isPending} disabled={!picked} onPress={request} testID="agenda-request" />
        </>
      )}
    </Page>
  );
}

type QuoteField = "listingIds" | "eventDate" | "guestCount" | "budget" | "eventCity" | "name" | "email" | "phone" | "message";
type Draft = Readonly<Record<Exclude<QuoteField, "listingIds">, string>>;
const EMPTY: Draft = { eventDate: "", guestCount: "", budget: "", eventCity: "", name: "", email: "", phone: "", message: "" };

/** B8/B9 · the quote cart and its sent confirmation. The form keeps what was typed after any error. */
function QuoteScreenView({ slug, preselected, onNavigate }: { readonly slug: string; readonly preselected?: string } & DirectoryProps): ReactNode {
  return <WithPartner slug={slug} needsProfile onNavigate={onNavigate}>{(context) => context.state === "ok" ? <QuoteBody slug={slug} partner={context.partner} providerId={context.profile.id} timeZone={context.profile.timeZone} {...(preselected ? { preselected } : {})} onNavigate={onNavigate} /> : null}</WithPartner>;
}

function QuoteBody({ slug, partner, providerId, timeZone, preselected, onNavigate }: { readonly slug: string; readonly partner: Partner; readonly providerId: string; readonly timeZone: string; readonly preselected?: string } & DirectoryProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const s = useSearchStyles();
  const styles = useStyles();
  const client = useApiClient();
  const quote = useQuote(client, providerId, locale);
  const today = todayIn(timeZone).date;
  const [selected, setSelected] = useState<readonly string[]>(preselected && partner.listings.some((offer) => offer.listingId === preselected) ? [preselected] : []);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<QuoteField, string>>>({});
  const [receipt, setReceipt] = useState<QuoteReceipt | null>(null);
  const set = (key: keyof Draft) => (value: string): void => setDraft((current) => ({ ...current, [key]: value }));
  const err = (field: QuoteField): string | undefined => (errors[field] ? t(`quote.errors.${errors[field]}`) : undefined);
  /** V2: the phone is checked on leaving it (and on sending), never on each key. */
  const checkPhone = (): void => { if (draft.phone && !isValidPhone(draft.phone)) setErrors((current) => ({ ...current, phone: "phone" })); };
  const status = quote.error instanceof ApiError ? quote.error.status : undefined;

  const submit = (): void => {
    if (quote.isPending) return;
    const parsed = quoteSchema.safeParse({ listingIds: selected, ...draft });
    const found: Partial<Record<QuoteField, string>> = {};
    if (!parsed.success) for (const issue of parsed.error.issues) found[String(issue.path[0]) as QuoteField] ??= issue.message;
    else if (!isFutureDate(parsed.data.eventDate, today)) found.eventDate = "date";
    setErrors(found);
    if (!parsed.success || Object.keys(found).length > 0) return;
    const v = parsed.data;
    const budgetMinor = toMinor(v.budget ?? "");
    // Came from «Proveedores para mi evento»: the quote says so (surface CELEBRATION_SITE, the celebration's public id and type; statistics only).
    const origin = currentQuoteOrigin();
    quote.mutate({ listingIds: v.listingIds, eventDate: v.eventDate, guestCount: v.guestCount, ...(budgetMinor !== undefined ? { budgetMinor } : {}), ...(v.eventCity ? { eventCity: v.eventCity } : {}), contact: { name: v.name, email: v.email, ...(v.phone ? { phone: v.phone } : {}) }, ...(v.message ? { message: v.message } : {}), locale, ...(origin ? { origin } : {}) }, { onSuccess: setReceipt });
  };

  if (receipt) {
    return (
      <Page testID="quote-sent">
        <View style={{ alignItems: "center", gap: spacing[3], paddingTop: spacing[8] }}>
          <CheckMark size={64} />
          <Text accessibilityRole="header" aria-level={1} style={s.h1}>{t("quote.sent.title")}</Text>
          <Text role="status" style={[s.lead, { textAlign: "center" }]}>{t("quote.sent.body", { name: partner.name, id: receipt.id.slice(0, 8) })}</Text>
          <Text style={[s.lead, { textAlign: "center" }]}>{t("quote.sent.copy")}</Text>
          <Text style={[s.lead, { textAlign: "center", fontSize: 13 }]}>{receipt.disclaimer}</Text>
          <ActionButton icon="back" label={t("quote.sent.back")} onPress={() => onNavigate(base(slug))} testID="quote-back" />
        </View>
      </Page>
    );
  }
  const chosen = partner.listings.filter((offer) => selected.includes(offer.listingId));
  const failure = quote.isError && status !== 401 ? quoteFailureMessage(status, quote.error instanceof ApiError ? quote.error.problem?.code : undefined, quote.error instanceof ApiError ? quote.error.retryAfterSeconds : undefined) : null;
  return (
    <Page testID="quote-screen">
      <PageTop items={[{ label: partner.name, href: base(slug) }, { label: t("detail.quote") }]} title={t("quote.title", { name: partner.name })} art="quoteNote" lead={t("quote.intro", { name: partner.name })} onNavigate={onNavigate} />
      <View style={{ gap: spacing[2] }} testID="quote-items">
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("quote.items")}</Text>
        <Text style={s.lead}>{t("quote.itemsHelp")}</Text>
        {partner.listings.map((offer) => (
          <View key={offer.listingId} style={{ gap: spacing[1] }}>
            <Checkbox label={`${offer.name}${offer.priceFrom ? ` · ${t("detail.priceFrom", { price: formatMinor(offer.priceFrom.amountMinor, offer.priceFrom.currency, locale) })}` : ""}`} value={selected.includes(offer.listingId)}
              onChange={(checked) => setSelected((current) => (checked ? [...current, offer.listingId] : current.filter((id) => id !== offer.listingId)))} />
            {offer.fulfillment ? <Text style={[s.lead, { fontSize: 13 }]}>{t(`fulfillment.responsibleValue.${offer.fulfillment.responsible === "CUSTOMER" ? "CUSTOMER" : "PROVIDER"}`)} · {offer.fulfillment.coverageZones.map(zoneName).join(", ")} · {t("fulfillment.leadTimeValue", { days: offer.fulfillment.leadTimeDays })}</Text> : null}
          </View>
        ))}
        {err("listingIds") ? <Text role="alert" style={{ color: s.palette.danger, fontFamily: fonts.sans }} testID="quote-items-error">{err("listingIds")}</Text> : null}
      </View>
      <Text accessibilityLiveRegion="polite" style={s.lead} testID="quote-summary"><Text style={{ fontWeight: "700" }}>{t("quote.summary")}</Text>: {chosen.length ? chosen.map((offer) => offer.name).join(", ") : t("quote.noneSelected")}</Text>
      <DatePicker label={t("quote.eventDate")} value={draft.eventDate} onChange={set("eventDate")} {...(err("eventDate") ? { error: err("eventDate") } : {})} testID="quote-date" />
      <Field label={t("quote.guests")} value={draft.guestCount} onChange={(value) => set("guestCount")(value.replace(/[^0-9]/g, ""))} keyboardType="number-pad" error={err("guestCount")} testID="quote-guests" />
      <Field label={`${t("quote.budget")} ${t("quote.optional")}`} value={draft.budget} onChange={set("budget")} keyboardType="decimal-pad" help={t("quote.budgetHelp")} error={err("budget")} testID="quote-budget" />
      <Select label={`${t("quote.city")} ${t("quote.optional")}`} value={draft.eventCity} onChange={set("eventCity")} options={[{ label: t("directory.filters.any"), value: "" }, ...PROVIDER_CITIES.map((city) => ({ label: city.name, value: city.slug }))]} />
      <Field label={t("quote.name")} value={draft.name} onChange={set("name")} error={err("name")} testID="quote-name" />
      <Field label={t("quote.email")} value={draft.email} onChange={set("email")} keyboardType="email-address" error={err("email")} testID="quote-email" />
      <PhoneField label={`${t("quote.phone")} ${t("quote.optional")}`} value={draft.phone} onChange={(phone) => { set("phone")(phone); setErrors((current) => { const next = { ...current }; delete next.phone; return next; }); }} onBlur={checkPhone} error={err("phone")} own testID="quote-phone" />
      <Field label={`${t("quote.message")} ${t("quote.optional")}`} value={draft.message} onChange={set("message")} multiline maxLength={2000} testID="quote-message" />
      {status === 401 ? (
        <Notice kind="info">
          <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("quote.signIn.title")}</Text>
          <Text style={s.lead}>{t("quote.signIn.body")}</Text>
          <ActionButton icon="arrow" label={t("quote.signIn.action")} onPress={() => onNavigate(loginHref(`${base(slug)}/cotizar`))} testID="quote-signin" />
        </Notice>
      ) : failure ? <Notice kind="error"><Text role="alert" style={s.lead} testID="quote-error">{t(failure.key, failure.values)}</Text></Notice> : null}
      <ActionButton icon="arrow" label={quote.isPending ? t("quote.submitting") : t("quote.submit")} busy={quote.isPending} onPress={submit} testID="quote-submit" />
    </Page>
  );
}

/**
 * V68 · the provider's microsite (`/p/**`: profile, catalogue, offer, agenda, quote) is not offered in Portuguese (L7, `partnerRedirectPtBR`):
 * it speaks the app's language from top to bottom, even inside the guest area whose frame follows a Portuguese phone, and its language
 * switch offers and marks only the app's languages (V26). Before, the shared words came out in Portuguese and the microsite's own in Spanish.
 */
export function PartnerScreen(props: { readonly slug: string } & DirectoryProps): ReactNode { return <AppLanguageOnly><PartnerScreenView {...props} /></AppLanguageOnly>; }
export function CatalogScreen(props: { readonly slug: string } & DirectoryProps): ReactNode { return <AppLanguageOnly><CatalogScreenView {...props} /></AppLanguageOnly>; }
export function OfferScreen(props: { readonly slug: string; readonly sku: string } & DirectoryProps): ReactNode { return <AppLanguageOnly><OfferScreenView {...props} /></AppLanguageOnly>; }
export function AgendaScreen(props: { readonly slug: string } & DirectoryProps): ReactNode { return <AppLanguageOnly><AgendaScreenView {...props} /></AppLanguageOnly>; }
export function QuoteScreen(props: { readonly slug: string; readonly preselected?: string } & DirectoryProps): ReactNode { return <AppLanguageOnly><QuoteScreenView {...props} /></AppLanguageOnly>; }
