import { useState, type ReactNode } from "react";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { formatMinor } from "@rsvp/i18n";
import { categoryLabel, leadContextOf, messageLocaleOf, useCelebrationBySlug, useGiftList, usePartnerContext, useOfferCategories, zoneName, type Celebration, type Partner } from "@rsvp/query-hooks";
import type { PublicCelebrationView } from "@rsvp/celebration-theme/model";
import { CheckMark } from "@rsvp/ui";
import { ProviderWhatsappPicker, usePartnerOpen, type ProviderWhatsappTarget } from "../../messages/provider-contact";
import { partnerRedirectUrl } from "../../platform/partner-link";
import { PlaceView } from "../../platform/place-view";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { useHostRoute } from "../../platform/route";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { hostProviderQuotePath, hostProvidersListPath, withCelebration } from "../routes";
import { ActionButton, useCompact, useStyles } from "../ui";
import { Placeholder, ProviderPicture, StateBlock } from "./parts";

/**
 * P2 · the provider's sheet inside the host's app (never the browser): photos, what it offers with its «desde» price, where it works, the contact the provider enabled
 * (after the platform disclaimer, every button through the redirector `/r/{listingId}`) and the one primary action, «Pedir cotización». Same partner model as the
 * public microsite (`usePartnerContext`: verified, published listings only); an unknown or paused provider is a plain not-found.
 */

const SURFACE = "APP";

export interface ProviderSheetProps extends ScreenProps { readonly slug: string }

function Gallery({ partner }: { readonly partner: Partner }): ReactNode {
  const t = useT();
  const compact = useCompact();
  const { width } = useWindowDimensions();
  const pictures = [...(partner.gallery ?? []).map((picture) => picture.url), ...partner.listings.map((listing) => listing.imageUrl).filter((url): url is string => Boolean(url))]
    .filter((url, index, all) => all.indexOf(url) === index).slice(0, 12);
  const hero = pictures[0] ?? partner.logoUrl;
  if (!hero) return null;
  if (pictures.length <= 1) return <ProviderPicture uri={hero} name={partner.name} width="100%" contain={!pictures.length} />;
  // Phone: one photo per screen with the next one peeking; wider: a row of photos. The row scrolls under the finger only.
  const photoWidth = compact ? Math.max(240, width - spacing[4] * 2 - spacing[10]) : 320;
  return (
    <View testID="host-provider-gallery">
      {/* Focusable on the web so a keyboard can scroll the row (WCAG 2.1.1, axe scrollable-region-focusable); the photos themselves are not controls. */}
      <ScrollView horizontal tabIndex={0} aria-label={t("host.providers.sheet.photosLabel", { name: partner.name })} showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={photoWidth + spacing[3]} contentContainerStyle={{ gap: spacing[3] }}>
        {pictures.map((uri, index) => (
          <View key={uri} role="img" accessible accessibilityLabel={t("host.providers.sheet.photo", { index: index + 1, total: pictures.length, name: partner.name })}>
            <ProviderPicture uri={uri} name={partner.name} width={photoWidth} height={Math.round((photoWidth * 3) / 4)} />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** A text of the public celebration content, when it is one. */
const contentText = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value : undefined);

/**
 * W5-2 · the host writes to the provider about THIS celebration: every `/r` link carries `celebrationId` and `celebrationSlug` (so /r fills
 * {celebracion} and {fecha} from its public page), the event type, and the member's signed `ctx` (R6a, from the gift list read as a member), so
 * the host's own click is never billed to the provider (D-10). The WhatsApp button first opens the message picker (§2.6): the provider's
 * messages or DOne's, the final text in the host's language, then `/r` with `template` and `messageCase=PROVIDER_INBOUND_GENERAL` (the card,
 * not one offer). Every other contact opens through `/r` too, and a refusal is shown (W5-5).
 */
function Contact({ partner, celebration }: { readonly partner: Partner; readonly celebration: Celebration }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale();
  const client = useApiClient();
  // R6a: the member's lead context, re-read before it expires while this sheet is open (LEAD_CONTEXT_REFRESH_MS).
  const ctx = leadContextOf(useGiftList(client, celebration.id, undefined, undefined, { refreshLeadContext: true }).data);
  // The same public facts /r reads from `celebrationSlug`: an unpublished celebration has none there, so the preview leaves them out too.
  const page = useCelebrationBySlug<PublicCelebrationView>(client, celebration.slug).data;
  const { open, error } = usePartnerOpen("host-contact");
  const [writing, setWriting] = useState(false);
  const linkFor = (destination: string, template?: string): string | null => {
    try {
      return partnerRedirectUrl(partner.primaryListingId, {
        destination, surface: SURFACE, locale, celebrationId: celebration.id, celebrationSlug: celebration.slug, eventType: celebration.eventTypeCode, ctx: ctx ?? null,
        ...(destination === "WHATSAPP" ? { messageCase: "PROVIDER_INBOUND_GENERAL" as const, template } : {})
      });
    } catch { return null; }
  };
  const destinations = partner.destinations.filter((destination) => linkFor(destination) !== null);
  const press = (destination: string): void => {
    if (destination !== "WHATSAPP") { const url = linkFor(destination); if (url) void open(url); return; }
    setWriting(true);
  };
  // Built on every render, so facts that arrive after the tap (the public page, a fresher ctx) reach the preview and the link.
  const whatsapp: ProviderWhatsappTarget | null = writing ? {
    provider: { slug: partner.slug }, providerName: partner.name, messageCase: "PROVIDER_INBOUND_GENERAL",
    preview: { celebration: { title: contentText(page?.content?.["title"]), eventDate: contentText(page?.content?.["eventDate"]), timeZone: page?.timeZone } },
    link: (template) => linkFor("WHATSAPP", template) ?? ""
  } : null;
  return (
    <View style={styles.card} testID="host-provider-contact">
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("partner.contact")}</Text>
      <Text style={styles.body} testID="host-provider-disclaimer"><Text style={{ fontWeight: "700" }}>{t("partner.fineprint")}.</Text> {t("partner.disclaimer", { name: partner.name })}</Text>
      {destinations.length
        ? destinations.map((destination) => <ActionButton key={destination} icon="arrow" variant="secondary" label={t(`partner.destination.${destination}`, { name: partner.name })} onPress={() => press(destination)} testID={`host-contact-${destination}`} />)
        : <Text role="status" style={styles.muted}>{t("partner.noContact")}</Text>}
      {error}
      <ProviderWhatsappPicker target={whatsapp} locale={messageLocaleOf(locale)} onClose={() => setWriting(false)} />
    </View>
  );
}

function SheetBody({ partner, celebration, categoryNames }: { readonly partner: Partner; readonly celebration: Celebration; readonly categoryNames: Readonly<Record<string, string>> }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const category = categoryLabel(partner.category, t, categoryNames);
  return (
    <View style={{ gap: spacing[5] }} testID="host-provider-sheet">
      <Gallery partner={partner} />
      <View style={{ gap: spacing[2] }}>
        <Text style={styles.muted}>{category} · {partner.city}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}><CheckMark size={16} /><Text style={styles.label}>{t("host.providers.sheet.verified")}</Text></View>
        {partner.summary ? <Text style={styles.body}>{partner.summary}</Text> : null}
      </View>

      <View style={styles.card} testID="host-provider-services">
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("partner.services")}</Text>
        {partner.listings.length ? partner.listings.map((listing) => (
          <View key={listing.listingId} style={{ gap: spacing[1] }}>
            <Text style={styles.itemTitle}>{listing.name}</Text>
            {listing.summary ? <Text style={styles.muted}>{listing.summary}</Text> : null}
            {listing.priceFrom ? <Text style={[styles.label, { fontVariant: ["tabular-nums"] }]}>{t("host.providers.sheet.priceFrom", { price: formatMinor(listing.priceFrom.amountMinor, listing.priceFrom.currency, locale) })}</Text> : null}
          </View>
        )) : <Text role="status" style={styles.muted}>{t("partner.noServices")}</Text>}
      </View>

      <View style={styles.card} testID="host-provider-coverage">
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("partner.coverage")}</Text>
        <Text style={styles.body}>{partner.coverage.length ? partner.coverage.map(zoneName).join(" · ") : t("partner.noCoverage", { city: partner.city })}</Text>
        {partner.address || partner.point ? <PlaceView name={partner.name} address={partner.address} point={partner.point} /> : null}
        {partner.hours.map((line) => <Text key={line} style={styles.muted}>{line}</Text>)}
      </View>

      <Contact partner={partner} celebration={celebration} />
    </View>
  );
}

/** The list's filters as the sheet's address carries them (`?categoria=`, `?ciudad=`); `ciudad=bolivia` stays «toda Bolivia» (an empty city). */
export function listFilters(params: Readonly<Record<string, string | undefined>>): { readonly category?: string; readonly city?: string } {
  const category = params["categoria"];
  const city = params["ciudad"];
  return { ...(category ? { category } : {}), ...(city ? { city: city === "bolivia" ? "" : city } : {}) };
}

export function HostProviderSheetScreen(props: ProviderSheetProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const context = usePartnerContext(client, props.slug);
  const categories = useOfferCategories(client, locale).data?.items ?? [];
  const categoryNames = Object.fromEntries(categories.map((item) => [item.code, item.name]));
  const data = context.data;
  const partner = data?.state === "ok" ? data.partner : data?.state === "unavailable" ? data.partner : undefined;
  const canQuote = data?.state === "ok";
  // V56 · back to the list with the category and city it had (the list put them in this address); none when the sheet was opened from elsewhere.
  const { params } = useHostRoute();
  const back = { label: t("host.providers.sheet.back"), accessibilityLabel: t("host.providers.sheet.backLabel"), onPress: () => props.onNavigate(hostProvidersListPath(props.celebrationId, listFilters(params))) };
  return (
    <CelebrationScreen {...props} current="providers" back={back} title={partner?.name ?? t("host.providers.list.title")}
      actions={canQuote ? <ActionButton icon="arrow" label={t("host.providers.sheet.quote")} onPress={() => props.onNavigate(withCelebration(hostProviderQuotePath(props.slug), props.celebrationId))} testID="host-provider-quote" /> : undefined}>
      {({ celebration }) => {
        if (context.isPending) return <Placeholder label={t("host.providers.sheet.loading")} heights={[220, 96, 140]} testID="host-provider-loading" />;
        if (data?.state === "not-found") {
          return <StateBlock testID="host-provider-not-found" illustration="notFound" title={t("host.providers.sheet.notFoundTitle")} body={t("host.providers.sheet.notFoundBody")} action={{ icon: "back", label: t("host.providers.sheet.backLabel"), onPress: back.onPress, testID: "host-provider-back" }} />;
        }
        if (!partner) {
          return <StateBlock testID="host-provider-error" illustration="offline" title={t("host.providers.sheet.errorTitle")} body={t("host.providers.sheet.errorBody")} action={{ icon: "refresh", label: t("host.providers.sheet.retry"), onPress: () => { void context.refetch(); }, testID: "host-provider-retry" }} />;
        }
        return <SheetBody partner={partner} celebration={celebration} categoryNames={categoryNames} />;
      }}
    </CelebrationScreen>
  );
}
