import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, Text, View, findNodeHandle } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@rsvp/api-client";
import { spacing } from "@rsvp/design-tokens";
import { isFutureDate, isValidPhone, normalizePhone, quoteSchema, toMinor } from "@rsvp/forms";
import { formatMinor } from "@rsvp/i18n";
import {
  hostQuoteDefaults, MY_QUOTES_KEY, PROVIDER_CITIES, quoteFailureMessage, todayIn, useGuestSummary, useMe, usePartnerContext, useQuote, zoneName,
  type Celebration, type Partner, type PartnerProfile, type QuoteReceipt
} from "@rsvp/query-hooks";
import { Checkbox, CheckMark, DatePicker, FilterSelect, fonts, useColors, useTheme } from "@rsvp/ui";
import { useApiClient, useClaims, useLocale, useT } from "../../platform/providers";
import { CelebrationScreen, useScreenHeader, type ScreenProps } from "../gate";
import { HOST_ROUTES, hostProviderPath, hostProvidersListPath, withCelebration } from "../routes";
import { ActionButton, Field, Notice, useStyles } from "../ui";
import { celebrationCity, Placeholder, StateBlock } from "./parts";
import { clearQuoteDraft, quoteDraftKey, readQuoteDraft, saveQuoteDraft, shouldKeepQuoteDraft } from "./quote-draft";
import { PhoneField } from "../../platform/phone-field";

/**
 * P2 · «Pedir cotización» from the host's app: POST /providers/{id}/quotes with the host's own session. The event's date (in the celebration's zone), city and an
 * approximate number of guests (guest-rsvp summary: guests plus companions) and the host's name, e-mail and phone (identity) are filled in and stay editable; what
 * the host typed wins over every default and survives any error, including a session that ends in between (kept in memory per user, celebration and provider:
 * see quote-draft.ts). The request says it came from the app for this celebration (`origin`: statistics only).
 * A sent request lands in «Mis cotizaciones».
 */

type Key = "eventDate" | "guestCount" | "budget" | "eventCity" | "name" | "email" | "phone" | "message";
type QuoteField = Key | "listingIds";
type Draft = Partial<Readonly<Record<Key, string>>>;

export interface QuoteScreenProps extends ScreenProps { readonly slug: string }

function QuoteForm({ celebration, partner, profile, onNavigate }: { readonly celebration: Celebration; readonly partner: Partner; readonly profile: PartnerProfile; readonly onNavigate: (href: string) => void }): ReactNode {
  const { styles: ui } = useTheme();
  const userId = useClaims().userId;
  const draftKey = quoteDraftKey(userId, celebration.id, partner.slug);
  const kept = readQuoteDraft(draftKey);
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const quote = useQuote(client, profile.id, locale);
  const guests = useGuestSummary(client, celebration.id).data;
  const me = useMe(client).data;
  const defaults = hostQuoteDefaults({ eventDate: celebration.content["eventDate"], timeZone: celebration.timeZone, ...(celebrationCity(celebration) ? { city: celebrationCity(celebration) } : {}), ...(guests ? { guests } : {}) });
  const fullName = [me?.profile.givenName, me?.profile.familyName].filter(Boolean).join(" ");
  const prefilled: Readonly<Record<Key, string>> = {
    eventDate: defaults.eventDate ?? "", guestCount: defaults.guestCount ? String(defaults.guestCount) : "", eventCity: defaults.eventCity ?? "", budget: "",
    name: fullName, email: me?.email ?? "", phone: normalizePhone(me?.profile.phone), message: ""
  };
  // Only what the host changed is kept here; every other field shows the default as it arrives (no effect copies data into state).
  const [draft, setDraft] = useState<Draft>(() => (kept?.fields ?? {}) as Draft);
  const value = (key: Key): string => draft[key] ?? prefilled[key];
  const set = (key: Key) => (next: string): void => setDraft((current) => ({ ...current, [key]: next }));
  const [selected, setSelected] = useState<readonly string[]>(() => kept?.selected ?? (partner.listings.length === 1 && partner.listings[0] ? [partner.listings[0].listingId] : []));
  // Every change is kept for this app session, so signing in again (session ended) brings the host back to what they wrote.
  // Only for a signed-in person: when the session ends with the form open, the key would turn anonymous and the contact would be copied there.
  useEffect(() => { const next = { fields: draft as Readonly<Record<string, string>>, selected }; if (shouldKeepQuoteDraft(userId, next)) saveQuoteDraft(draftKey, next); }, [userId, draftKey, draft, selected]);
  const [errors, setErrors] = useState<Partial<Record<QuoteField, string>>>({});
  const [receipt, setReceipt] = useState<{ readonly receipt: QuoteReceipt; readonly email: string } | null>(null);
  const err = (field: QuoteField): string | undefined => (errors[field] ? t(`quote.errors.${errors[field]}`) : undefined);
  /** V2: the phone is checked on leaving it (and on sending), never on each key. */
  const checkPhone = (): void => { const phone = value("phone"); if (phone && !isValidPhone(phone)) setErrors((current) => ({ ...current, phone: "phone" })); };
  const status = quote.error instanceof ApiError ? quote.error.status : undefined;
  // «Future» is the celebration's calendar (AGENTS.md: dates in the celebration's zone), not the provider's.
  const today = todayIn(celebration.timeZone).date;

  const submit = (): void => {
    if (quote.isPending) return;
    const form = { listingIds: selected, eventDate: value("eventDate"), guestCount: value("guestCount"), budget: value("budget"), eventCity: value("eventCity"), name: value("name"), email: value("email"), phone: value("phone"), message: value("message") };
    const parsed = quoteSchema.safeParse(form);
    const found: Partial<Record<QuoteField, string>> = {};
    if (!parsed.success) for (const issue of parsed.error.issues) found[String(issue.path[0]) as QuoteField] ??= issue.message;
    else if (!isFutureDate(parsed.data.eventDate, today)) found.eventDate = "date";
    setErrors(found);
    if (!parsed.success || Object.keys(found).length > 0) return;
    const v = parsed.data;
    const budgetMinor = toMinor(v.budget ?? "");
    quote.mutate(
      { listingIds: v.listingIds, eventDate: v.eventDate, guestCount: v.guestCount, ...(budgetMinor !== undefined ? { budgetMinor } : {}), ...(v.eventCity ? { eventCity: v.eventCity } : {}),
        contact: { name: v.name, email: v.email, ...(v.phone ? { phone: v.phone } : {}) }, ...(v.message ? { message: v.message } : {}), locale,
        origin: { surface: "APP", celebrationId: celebration.id, eventType: celebration.eventTypeCode } },
      { onSuccess: (answer) => { clearQuoteDraft(draftKey); setReceipt({ receipt: answer, email: v.email }); void queryClient.invalidateQueries({ queryKey: MY_QUOTES_KEY }); } }
    );
  };

  // The confirmation replaces a long form: scroll the screen back to the top (web) and move the screen reader to it (iOS), so the host never lands mid-page.
  const sentRef = useRef<View>(null);
  useEffect(() => {
    if (!receipt) return;
    if (Platform.OS === "web") {
      // The screen's own scroller (the shell's role="main" around this view) goes back to the top: title, tabs and the confirmation all in sight.
      // After the frame that swaps the form for the confirmation (the header's sticky action leaves in the same pass), or the old offset comes back.
      const frame = requestAnimationFrame(() => {
        let node = sentRef.current as unknown as HTMLElement | null;
        while (node && node.getAttribute?.("role") !== "main") node = node.parentElement;
        if (node) node.scrollTop = 0;
      });
      return () => cancelAnimationFrame(frame);
    }
    const node = findNodeHandle(sentRef.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
    return undefined;
  }, [receipt]);

  const code = quote.error instanceof ApiError ? quote.error.problem?.code : undefined;
  // The catalogue checks the city against the offers' coverage (422 OUT_OF_COVERAGE): say which field to change, not a generic «revisa los datos».
  const failure = quote.isError && status !== 401 ? (code === "OUT_OF_COVERAGE" ? { key: "host.providers.quote.outOfCoverage" } : quoteFailureMessage(status, quote.error instanceof ApiError ? quote.error.problem?.code : undefined, quote.error instanceof ApiError ? quote.error.retryAfterSeconds : undefined)) : null;
  // The one primary action sits in the header (a sticky bar on a phone), like every host screen; it is hidden once the request is sent.
  // A 401 never reaches here: the API client refreshes the session or ends it; the route guard sends the host to sign in with this screen as
  // returnTo, and the draft kept for this user comes back.
  useScreenHeader({
    status: failure ? <Notice kind="error"><Text role="alert" style={styles.body} testID="host-quote-error">{"values" in failure && failure.values ? t(failure.key, failure.values) : t(failure.key)}</Text></Notice> : null,
    actions: receipt ? null : <ActionButton icon="arrow" label={quote.isPending ? t("quote.submitting") : t("quote.submit")} busy={quote.isPending} onPress={submit} testID="host-quote-submit" />
  });

  if (receipt) {
    return (
      <View ref={sentRef} role="status" style={{ alignItems: "center", gap: spacing[3], paddingVertical: spacing[6] }} testID="host-quote-sent">
        <CheckMark size={56} />
        <Text accessibilityRole="header" aria-level={2} style={[styles.subtitle, { textAlign: "center" }]}>{t("host.providers.quote.sentTitle")}</Text>
        <Text style={[styles.body, { textAlign: "center" }]}>{t("host.providers.quote.sentBody", { name: partner.name, email: receipt.email })}</Text>
        <Text style={[styles.muted, { textAlign: "center" }]}>{t("host.providers.quote.sentList")}</Text>
        <Text style={[styles.muted, { textAlign: "center", fontSize: 13 }]}>{receipt.receipt.disclaimer}</Text>
        <View style={{ alignSelf: "stretch", gap: spacing[3], paddingTop: spacing[2] }}>
          <ActionButton icon="arrow" label={t("host.providers.quote.seeMyQuotes")} onPress={() => onNavigate(withCelebration(HOST_ROUTES.providerQuotes, celebration.id))} testID="host-quote-my-quotes" />
          <ActionButton icon="back" variant="secondary" label={t("host.providers.quote.keepLooking")} onPress={() => onNavigate(hostProvidersListPath(celebration.id))} testID="host-quote-keep-looking" />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: spacing[5] }} testID="host-quote-form">
      <View style={styles.card} testID="host-quote-items">
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("quote.items")}</Text>
        <Text style={styles.muted}>{t("quote.itemsHelp")}</Text>
        {partner.listings.map((offer) => (
          <View key={offer.listingId} style={{ gap: spacing[1] }}>
            <Checkbox label={`${offer.name}${offer.priceFrom ? ` · ${t("host.providers.sheet.priceFrom", { price: formatMinor(offer.priceFrom.amountMinor, offer.priceFrom.currency, locale) })}` : ""}`} value={selected.includes(offer.listingId)}
              onChange={(checked) => setSelected((current) => (checked ? [...current, offer.listingId] : current.filter((id) => id !== offer.listingId)))} />
            {offer.fulfillment ? <Text style={[styles.muted, { fontSize: 13 }]}>{offer.fulfillment.coverageZones.map(zoneName).join(", ")}</Text> : null}
          </View>
        ))}
        {err("listingIds") ? <Text role="alert" style={{ color: palette.danger, fontFamily: fonts.sans }} testID="host-quote-items-error">{err("listingIds")}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.providers.quote.eventSection")}</Text>
        <Text style={styles.muted} testID="host-quote-prefilled">{t("host.providers.quote.prefilled")}</Text>
        <DatePicker label={t("quote.eventDate")} value={value("eventDate")} onChange={set("eventDate")} {...(err("eventDate") ? { error: err("eventDate") } : {})} testID="host-quote-date" />
        <Field label={t("quote.guests")} value={value("guestCount")} onChange={(next) => set("guestCount")(next.replace(/[^0-9]/g, "").slice(0, 6))} keyboardType="number-pad" error={err("guestCount")}
          {...(defaults.guestCount ? { help: t("host.providers.quote.guestsHelp", { count: defaults.guestCount }) } : {})} testID="host-quote-guests" />
        {/* A closed control (the list opens on demand): ten cities written out in the form would push the contact far down on a phone. */}
        <View>
          <Text style={ui.label}>{`${t("quote.city")} ${t("quote.optional")}`}</Text>
          <FilterSelect label={`${t("quote.city")} ${t("quote.optional")}`} value={value("eventCity")} onChange={set("eventCity")} testID="host-quote-city" options={[{ label: t("host.providers.list.allBolivia"), value: "" }, ...PROVIDER_CITIES.map((city) => ({ label: city.name, value: city.slug }))]} />
        </View>
        <Field label={`${t("quote.budget")} ${t("quote.optional")}`} value={value("budget")} onChange={set("budget")} keyboardType="decimal-pad" help={t("quote.budgetHelp")} error={err("budget")} testID="host-quote-budget" />
        <Field label={`${t("quote.message")} ${t("quote.optional")}`} value={value("message")} onChange={set("message")} multiline maxLength={2000} testID="host-quote-message" />
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.providers.quote.contactSection")}</Text>
        <Field label={t("quote.name")} value={value("name")} onChange={set("name")} error={err("name")} testID="host-quote-name" />
        <Field label={t("quote.email")} value={value("email")} onChange={set("email")} keyboardType="email-address" error={err("email")} testID="host-quote-email" />
        <PhoneField label={`${t("quote.phone")} ${t("quote.optional")}`} value={value("phone")} onChange={(phone) => { set("phone")(phone); setErrors((current) => { const next = { ...current }; delete next.phone; return next; }); }} onBlur={checkPhone} error={err("phone")} own testID="host-quote-phone" />
      </View>
    </View>
  );
}

export function HostQuoteScreen(props: QuoteScreenProps): ReactNode {
  const t = useT();
  const client = useApiClient();
  const context = usePartnerContext(client, props.slug);
  const data = context.data;
  const name = data?.state === "ok" ? data.partner.name : "";
  const back = { label: name || t("host.providers.sheet.back"), accessibilityLabel: name ? t("host.providers.quote.backLabel", { name }) : t("host.providers.sheet.backLabel"), onPress: () => props.onNavigate(withCelebration(hostProviderPath(props.slug), props.celebrationId)) };
  return (
    <CelebrationScreen {...props} current="providers" back={back} title={t("host.providers.quote.title")} {...(name ? { intro: t("host.providers.quote.intro", { name }) } : {})}>
      {({ celebration }) => {
        if (context.isPending) return <Placeholder label={t("host.providers.sheet.loading")} heights={[140, 260, 200]} testID="host-quote-loading" />;
        // Keyed by celebration and provider: switching either starts a fresh form (with that pair's own kept draft), never the previous one.
        if (data?.state === "ok") return <QuoteForm key={`${celebration.id}|${data.partner.slug}`} celebration={celebration} partner={data.partner} profile={data.profile} onNavigate={props.onNavigate} />;
        if (data?.state === "not-found") return <StateBlock testID="host-quote-not-found" illustration="notFound" title={t("host.providers.sheet.notFoundTitle")} body={t("host.providers.sheet.notFoundBody")} action={{ icon: "back", label: t("host.providers.sheet.backLabel"), onPress: () => props.onNavigate(hostProvidersListPath(props.celebrationId)), testID: "host-quote-back" }} />;
        return <StateBlock testID="host-quote-unavailable" illustration="offline" title={t("host.providers.sheet.errorTitle")} body={t("host.providers.sheet.errorBody")} action={{ icon: "refresh", label: t("host.providers.sheet.retry"), onPress: () => { void context.refetch(); }, testID: "host-quote-retry" }} />;
      }}
    </CelebrationScreen>
  );
}
