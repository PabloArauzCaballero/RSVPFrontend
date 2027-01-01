import { useState, type ReactNode } from "react";
import { Linking, Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { Chip, Stagger, depth, useColors, useTheme } from "@rsvp/ui";
import { formatCelebrationDate, formatMinor } from "@rsvp/i18n";
import { formatEventDate, isMessageLocale, MESSAGE_LOCALES, whatsappPhoneLabel, type MessageCase, type MessageLocale, type MessageValues } from "@rsvp/forms/whatsapp";
import { useInfiniteProviderQuotes, useOwnListings, useProviderMessageTemplates, useProviderQuote, zoneName, type MessageTemplateList, type Provider, type ProviderQuote, type ProviderQuoteSummary } from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { copyText } from "../platform/clipboard";
import { MessagePicker } from "../messages/message-picker";
import { libraryChoices, type MessageChoice } from "../messages/model";
import { ActionButton, ChoiceGroup, EmptyState, Notice, useStyles } from "../host/ui";
import { PortalErrorNotice, PortalErrorState } from "./errors";
import { PortalScreen } from "./frame";
import { RowsSkeleton } from "./parts";

/** A calendar date (YYYY-MM-DD) shown as written: formatted at noon UTC so no time zone moves it to another day. */
const calendarDate = (date: string, locale: ReturnType<typeof useLocale>): string => formatCelebrationDate(`${date}T12:00:00Z`, { locale, timeZone: "UTC" }, { dateStyle: "long" });

/** W4-4: the three ways the provider answers a client (plan WhatsApp 04-12 §2.2), «Responder una cotización» first. */
export const REPLY_CASES = ["PROVIDER_REPLY_QUOTE", "PROVIDER_REPLY_AVAILABILITY", "PROVIDER_REPLY_THANKS"] as const satisfies readonly MessageCase[];
export type ReplyCase = (typeof REPLY_CASES)[number];

/** §2.2 (c): the reply is written in the quote's language; a language DOne does not write messages in falls back to es-BO. */
export const replyLocale = (quote: Pick<ProviderQuote, "locale">): MessageLocale => (isMessageLocale(quote.locale) ? quote.locale : "es-BO");

/**
 * The real values of a reply (W4-4): `{cliente}` the name the client left, `{oferta}` the provider's offers the quote names, `{fecha}`
 * the event's calendar day as the client chose it (the celebration's own day, never moved by a time zone), `{ciudad}` and `{invitados}`.
 * Never a phone or an e-mail: no case has a variable for them (PF-1).
 */
export function replyValues(quote: ProviderQuote, provider: Pick<Provider, "name">, offerTitles: ReadonlyMap<string, string>, locale: MessageLocale): MessageValues {
  const offers = quote.listingIds.map((id) => offerTitles.get(id)).filter((title): title is string => Boolean(title));
  return {
    cliente: quote.contact.name, proveedor: provider.name, oferta: offers.join(", "),
    fecha: formatEventDate(`${quote.eventDate}T12:00:00Z`, "UTC", locale) ?? "", ciudad: quote.eventCity ? zoneName(quote.eventCity) : "", invitados: String(quote.guestCount)
  };
}

/**
 * The choices of the picker for one reply case, in the reply's language: the provider's own templates (their text in that language, or
 * another of the same template, never DOne's in its place) and DOne's library. The default is the provider's for the case, else DOne's.
 */
export function replyChoices(templates: MessageTemplateList | undefined, messageCase: ReplyCase, locale: MessageLocale): readonly MessageChoice[] {
  const own = (templates?.items ?? []).filter((item) => item.case === messageCase).flatMap((item): MessageChoice[] => {
    const texts = item.texts as Readonly<Partial<Record<MessageLocale, string>>>;
    const text = texts[locale] ?? MESSAGE_LOCALES.map((other) => texts[other]).find((value): value is string => Boolean(value));
    return text ? [{ ref: item.templateRef, source: "own", name: item.name, text }] : [];
  });
  return [...own, ...libraryChoices(messageCase, locale)];
}

type OpenFailure = { readonly kind: "email" | "phone"; readonly value: string };

/** W4-6: `mailto:` and `tel:` inside try/catch. A refusal is said, with the address or number to copy: never a silence. */
function useOpenContact(): { readonly failure: OpenFailure | null; readonly open: (kind: OpenFailure["kind"], url: string, value: string) => void; readonly clear: () => void } {
  const [failure, setFailure] = useState<OpenFailure | null>(null);
  const open = (kind: OpenFailure["kind"], url: string, value: string): void => {
    setFailure(null);
    Linking.openURL(url).catch(() => setFailure({ kind, value }));
  };
  return { failure, open, clear: () => setFailure(null) };
}

function OpenFailureNotice({ failure, quoteId }: { readonly failure: OpenFailure; readonly quoteId: string }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const [copied, setCopied] = useState<"" | "ok" | "failed">("");
  return (
    <Notice kind="error">
      <View style={{ gap: spacing[2] }} testID={`quote-open-failed-${quoteId}`}>
        <Text style={styles.body}>{t(`providerMessages.quotes.openFailed.${failure.kind}`)}</Text>
        <Text selectable style={[styles.body, { color: palette.text, fontWeight: "600" }]}>{failure.value}</Text>
        <View style={{ alignSelf: "flex-start" }}>
          <ActionButton variant="secondary" icon="copy" label={t("providerMessages.quotes.copy")} onPress={() => { void copyText(failure.value).then((ok) => setCopied(ok ? "ok" : "failed")); }} testID={`quote-copy-${quoteId}`} />
        </View>
        <Text aria-live="polite" accessibilityLiveRegion="polite" style={styles.body}>{copied === "ok" ? t("providerMessages.quotes.copied") : copied === "failed" ? t("providerMessages.quotes.copyFailed") : ""}</Text>
      </View>
    </Notice>
  );
}

/**
 * W4-4 · «Responder por WhatsApp»: the kind of reply, then the picker (W1's MessagePicker) with the provider's own templates and DOne's,
 * the exact text with the quote's real values, an edit for this send only, and «Abrir WhatsApp» to the client's number. The link is
 * built by the shared core (`whatsappLink`) and opened with `openWhatsapp`; what follows is «Abierto en WhatsApp», never «enviado» (PF-2).
 */
function WhatsappReply({ quote, provider }: { readonly quote: ProviderQuote; readonly provider: Provider }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const templates = useProviderMessageTemplates(client, provider.id);
  const listings = useOwnListings(client, provider.id, locale);
  const [kind, setKind] = useState<ReplyCase>("PROVIDER_REPLY_QUOTE");
  const [open, setOpen] = useState(false);
  const messageLocale = replyLocale(quote);
  const titles = new Map((listings.data?.items ?? []).map((listing) => [listing.id, listing.title] as const));
  const phone = quote.contact.whatsapp;
  if (!phone) return null;
  const state = templates.isPending ? "loading" : templates.isError ? "error" : "ready";
  return (
    <View style={{ gap: spacing[3] }} testID={`quote-whatsapp-${quote.id}`}>
      <ChoiceGroup<ReplyCase> label={t("providerMessages.quotes.replyKind")} value={kind} onChange={setKind}
        choices={REPLY_CASES.map((value) => ({ value, label: t(`providerMessages.cases.${value}.label`), testID: `quote-reply-kind-${value}` }))} />
      <View style={{ alignSelf: "flex-start" }}>
        <ActionButton icon="share" label={t("providerMessages.quotes.replyWhatsapp")} accessibilityLabel={t("providerMessages.quotes.replyWhatsappFor", { name: quote.contact.name })} onPress={() => setOpen(true)} testID={`quote-reply-whatsapp-${quote.id}`} />
      </View>
      <MessagePicker visible={open} onClose={() => setOpen(false)} messageCase={kind} choices={replyChoices(templates.data, kind, messageLocale)} defaultRef={templates.data?.defaults?.[kind] ?? null}
        values={replyValues(quote, provider, titles, messageLocale)} phoneE164={phone} recipientName={quote.contact.name} editable state={state} onRetryLoad={() => { void templates.refetch(); }} testID={`quote-picker-${quote.id}`} />
    </View>
  );
}

/** The contact is read only when the provider opens the request (the list never carries e-mail or phone). */
function QuoteContact({ provider, quoteId }: { readonly provider: Provider; readonly quoteId: string }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const styles = useStyles();
  const detail = useProviderQuote(client, provider.id, quoteId);
  const contactOpen = useOpenContact();
  if (detail.isPending) return <Text style={styles.muted}>{t("portal.quotes.loadingContact")}</Text>;
  if (detail.isError) return <PortalErrorNotice error={detail.error} onRetry={() => { void detail.refetch(); }} />;
  const quote = detail.data;
  const { contact, message } = quote;
  const dial = contact.phone?.replace(/[^+0-9]/g, "") ?? "";
  return (
    <View style={{ gap: spacing[2] }} testID={`quote-contact-${quoteId}`}>
      <Text style={styles.label} accessibilityRole="header" aria-level={2}>{t("portal.quotes.contactTitle", { name: contact.name })}</Text>
      <Text style={styles.body}>{`${t("portal.quotes.email")}: ${contact.email}`}</Text>
      <Text style={styles.body}>{contact.phone ? `${t("portal.quotes.phone")}: ${contact.whatsapp ? whatsappPhoneLabel(contact.whatsapp) : contact.phone}` : t("portal.quotes.noPhone")}</Text>
      {message ? <View style={{ gap: spacing[1] }}><Text style={styles.label}>{t("portal.quotes.message")}</Text><Text style={styles.body} testID={`quote-message-${quoteId}`}>{message}</Text></View> : null}
      <Text style={[styles.label, { marginTop: spacing[2] }]} accessibilityRole="header" aria-level={3}>{t("providerMessages.quotes.replyTitle")}</Text>
      {contact.whatsapp ? <WhatsappReply quote={quote} provider={provider} /> : (
        <View testID={`quote-no-whatsapp-${quoteId}`} style={{ gap: spacing[1] }}>
          <Text style={styles.body}>{t("providerMessages.quotes.noWhatsapp")}</Text>
          {contact.phone ? <Text style={styles.muted}>{t("providerMessages.quotes.noWhatsappPhone", { phone: contact.phone })}</Text> : null}
        </View>
      )}
      <View style={[styles.row, { gap: spacing[2] }]}>
        <ActionButton icon="arrow" variant="secondary" label={t("portal.quotes.writeEmail", { email: contact.email })} onPress={() => contactOpen.open("email", `mailto:${encodeURIComponent(contact.email)}`, contact.email)} testID={`quote-email-${quoteId}`} />
        {contact.phone && dial ? <ActionButton icon="arrow" variant="secondary" label={t("portal.quotes.call", { phone: contact.phone })} onPress={() => contactOpen.open("phone", `tel:${dial}`, contact.phone ?? dial)} testID={`quote-call-${quoteId}`} /> : null}
      </View>
      {contactOpen.failure ? <OpenFailureNotice failure={contactOpen.failure} quoteId={quoteId} /> : null}
    </View>
  );
}

function QuoteRow({ quote, provider }: { readonly quote: ProviderQuoteSummary; readonly provider: Provider }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const { scheme } = useTheme();
  const [open, setOpen] = useState(false);
  // 3.19.0 (W2-8): a row whose sealed contact cannot be opened comes without a name; its detail would answer 503, so it is not offered.
  const readable = quote.contactName !== null;
  return (
    <View style={{ gap: spacing[2], padding: spacing[5], marginBottom: spacing[3], backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, ...depth(scheme) }} testID={`quote-${quote.id}`}>
      <View style={[styles.row, { justifyContent: "space-between", flexWrap: "nowrap" }]}>
        <Text style={[styles.label, { flex: 1 }]}>{quote.contactName ?? t("providerMessages.quotes.unavailableName")}</Text>
        <Chip tone="yes">{t(`portal.quotes.status.${quote.status}`)}</Chip>
      </View>
      <Text style={styles.muted}>{t("portal.quotes.received", { date: formatCelebrationDate(quote.createdAt, { locale, timeZone: provider.timeZone }) })}</Text>
      <Text style={styles.body}>{t("portal.quotes.event", { date: calendarDate(quote.eventDate, locale) })}</Text>
      <Text style={styles.body}>{t("portal.quotes.guests", { count: quote.guestCount })}</Text>
      <Text style={styles.body}>{quote.budget ? t("portal.quotes.budget", { amount: formatMinor(quote.budget.amountMinor, quote.budget.currency, locale) }) : t("portal.quotes.noBudget")}</Text>
      {quote.eventCity ? <Text style={styles.body}>{t("portal.quotes.city", { city: zoneName(quote.eventCity) })}</Text> : null}
      {quote.hasMessage ? <Text style={styles.muted}>{t("portal.quotes.withMessage")}</Text> : null}
      {readable ? (
        <>
          <ActionButton icon="arrow" variant={open ? "secondary" : "primary"} label={t(open ? "portal.quotes.close" : "portal.quotes.open")} onPress={() => { setOpen((value) => !value); }} testID={`quote-toggle-${quote.id}`} />
          {open ? <QuoteContact provider={provider} quoteId={quote.id} /> : null}
        </>
      ) : <Text style={styles.muted} testID={`quote-unavailable-${quote.id}`}>{t("providerMessages.quotes.unavailable")}</Text>}
    </View>
  );
}

/** B11 · The quote inbox: every request a visitor sent from the listing, with the contact to answer it (W4-4: also on WhatsApp). */
function Quotes({ provider }: { readonly provider: Provider }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const styles = useStyles();
  const quotes = useInfiniteProviderQuotes(client, provider.id);
  if (quotes.isPending) return <View style={{ gap: spacing[4] }}><RowsSkeleton count={3} minHeight={160} /></View>;
  if (quotes.isError && !quotes.data) return <PortalErrorState error={quotes.error} onRetry={() => { void quotes.refetch(); }} />;
  const items = quotes.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <View style={{ gap: spacing[4] }}>
      {items.length === 0
        ? <EmptyState illustration="emptySearch" title={t("portal.quotes.emptyTitle")} body={t("portal.quotes.empty")} />
        : <Stagger>{items.map((quote) => <QuoteRow key={quote.id} quote={quote} provider={provider} />)}</Stagger>}
      {items.length > 0 ? <Text style={styles.muted} testID="quotes-shown">{t("portal.quotes.shown", { shown: items.length })}</Text> : null}
      {quotes.isFetchNextPageError ? <PortalErrorNotice error={quotes.error} onRetry={() => { void quotes.fetchNextPage(); }} /> : null}
      {quotes.hasNextPage ? <ActionButton icon="arrow" variant="secondary" label={t("portal.quotes.more")} busy={quotes.isFetchingNextPage} disabled={quotes.isFetchingNextPage} onPress={() => { void quotes.fetchNextPage(); }} testID="quotes-more" /> : null}
    </View>
  );
}

export function QuotesScreen(): ReactNode {
  const t = useT();
  return <PortalScreen title={t("portal.quotes.title")} intro={t("portal.quotes.intro")} current="quotes">{(provider) => <Quotes provider={provider} />}</PortalScreen>;
}
