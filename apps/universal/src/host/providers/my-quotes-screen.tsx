import { useMemo, type ReactNode } from "react";
import { Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { formatCelebrationDate, formatMinor } from "@rsvp/i18n";
import { useMyQuotes, type Celebration, type MyQuote } from "@rsvp/query-hooks";
import { useColors } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { hostProviderPath, hostProvidersListPath, withCelebration } from "../routes";
import { ActionButton, useCompact, useStyles } from "../ui";
import { cityName, dayLabel, Placeholder, StateBlock } from "./parts";

/**
 * P2 · «Mis cotizaciones»: what the host asked providers for, newest first (GET /providers/me/quotes, Provider Catalog 3.17.0: only the caller's own requests).
 * Each row says to whom, which offers, for which day and how many guests, and its state in words (never colour alone). A state this build does not know yet reads as
 * sent. The day of the event is the celebration's own calendar day; the day it was asked is said in the celebration's zone.
 */

const KNOWN_STATUS = new Set(["REQUESTED"]);

function QuoteRow({ quote, celebration, onNavigate }: { readonly quote: MyQuote; readonly celebration: Celebration; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const compact = useCompact();
  const known = KNOWN_STATUS.has(quote.status);
  const status = known ? t(`host.providers.quotes.status.${quote.status}`) : t("host.providers.quotes.statusUnknown");
  const help = known ? t(`host.providers.quotes.statusHelp.${quote.status}`) : t("host.providers.quotes.statusHelpUnknown");
  const offers = quote.listings.map((listing) => listing.title ?? t("host.providers.quotes.offerUnnamed")).join(", ");
  const details = [t("host.providers.quotes.event", { date: dayLabel(quote.eventDate, locale) }), t("host.providers.quotes.guests", { count: quote.guestCount }), quote.eventCity ? cityName(quote.eventCity) : ""].filter(Boolean).join(" · ");
  return (
    <View role="listitem" style={styles.card} testID={`my-quote-${quote.id}`}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: spacing[2] }}>
        <Text accessibilityRole="header" aria-level={2} style={[styles.itemTitle, { fontSize: 18, lineHeight: 24, flexShrink: 1 }]}>{quote.providerName}</Text>
        <Text style={[styles.label, { borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surfaceMuted, borderRadius: radius.md, paddingHorizontal: spacing[2], paddingVertical: 2 }]} testID={`my-quote-status-${quote.id}`}>{status}</Text>
      </View>
      <View style={{ gap: spacing[1] }}>
        <Text style={styles.body}>{offers}</Text>
        <Text style={styles.muted}>{details}</Text>
        {quote.budget ? <Text style={[styles.muted, { fontVariant: ["tabular-nums"] }]}>{t("host.providers.quotes.budget", { amount: formatMinor(quote.budget.amountMinor, quote.budget.currency, locale) })}</Text> : null}
        <Text style={styles.muted}>{t("host.providers.quotes.sentOn", { date: formatCelebrationDate(quote.createdAt, { locale, timeZone: celebration.timeZone }, { dateStyle: "medium" }) })}</Text>
        <Text style={styles.muted}>{help}</Text>
      </View>
      <View style={{ alignSelf: compact ? "stretch" : "flex-start" }}>
        <ActionButton icon="arrow" variant="secondary" label={t("host.providers.quotes.viewProvider")} accessibilityLabel={t("host.providers.quotes.viewProviderLabel", { name: quote.providerName })} onPress={() => onNavigate(withCelebration(hostProviderPath(quote.providerSlug), celebration.id))} testID={`my-quote-provider-${quote.id}`} />
      </View>
    </View>
  );
}

function MyQuotesBody({ celebration, onNavigate }: { readonly celebration: Celebration; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale();
  const client = useApiClient();
  const quotes = useMyQuotes(client, locale);
  const items = useMemo(() => quotes.data?.pages.flatMap((page) => page.items) ?? [], [quotes.data]);
  const browse = { icon: "search", label: t("host.providers.quotes.browse"), onPress: () => onNavigate(hostProvidersListPath(celebration.id)), testID: "my-quotes-browse" };
  if (quotes.isPending) return <Placeholder label={t("host.providers.quotes.loading")} heights={[150, 150]} testID="my-quotes-loading" />;
  if (quotes.isError && !items.length) return <StateBlock testID="my-quotes-error" illustration="offline" title={t("host.providers.quotes.errorTitle")} body={t("host.providers.quotes.errorBody")} action={{ icon: "refresh", label: t("host.providers.quotes.retry"), onPress: () => { void quotes.refetch(); }, testID: "my-quotes-retry" }} />;
  if (!items.length) return <StateBlock testID="my-quotes-empty" illustration="emptySearch" title={t("host.providers.quotes.emptyTitle")} body={t("host.providers.quotes.emptyBody")} action={browse} />;
  return (
    <View style={{ gap: spacing[4] }}>
      <Text style={styles.muted}>{t("host.providers.quotes.allCelebrations")}</Text>
      <View role="list" style={{ gap: spacing[4] }} testID="my-quotes-list">
        {items.map((quote) => <QuoteRow key={quote.id} quote={quote} celebration={celebration} onNavigate={onNavigate} />)}
      </View>
      {quotes.hasNextPage ? <ActionButton icon="arrow" variant="secondary" label={t("host.providers.quotes.loadMore")} busy={quotes.isFetchingNextPage} onPress={() => { void quotes.fetchNextPage(); }} testID="my-quotes-more" /> : null}
    </View>
  );
}

export function MyQuotesScreen(props: ScreenProps): ReactNode {
  const t = useT();
  return (
    <CelebrationScreen {...props} current="providerQuotes" title={t("host.providers.quotes.title")} intro={t("host.providers.quotes.intro")}>
      {({ celebration }) => <MyQuotesBody celebration={celebration} onNavigate={props.onNavigate} />}
    </CelebrationScreen>
  );
}
