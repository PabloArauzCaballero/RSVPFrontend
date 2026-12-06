import { useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View, type TextInput } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { formatMinor, type Translate } from "@rsvp/i18n";
import { TEMPLATE_MAX_CHARS } from "@rsvp/forms/whatsapp";
import { Chip, Enter, Stagger, fonts, useColors } from "@rsvp/ui";
import { useRouter, type Href } from "expo-router";
import { newIdempotencyKey, useCreateOwnListing, useDuplicateListing, useListingSheet, useOfferCategories, useOwnListings, usePatchListing, useProviderGeo, useProviderMessageTemplates, usePublishListing, useWhatsappTemplate, type CreateListingInput, type OwnListing, type Provider, type ProviderGeoCity } from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { ActionButton, ChoiceGroup, EmptyState, Field, FilterSelect, Illustration, Notice, OverflowMenu, ScreenActions, Section, SuccessNote, useStyles } from "../host/ui";
import { PortalErrorNotice as ErrorNotice, PortalErrorState } from "./errors";
import { parseMinor } from "../host/gifts/money";
import { PortalScreen, usePortalHeader, type PortalRoute } from "./frame";
import { PRODUCT_NEW_ROUTE } from "./routes";
import { useSingleMutation } from "../platform/single-flight";
import { MoreToggle, RowsSkeleton } from "./parts";
import { CoveragePicker, cityLabel, cityName } from "./coverage-picker";
import { CompletenessChip, productHref } from "./product-editor/product-editor-screen";
import { missingShort, MissingList } from "./product-editor/missing-list";
import { MISSING_STEP } from "./product-editor/model";
import { SheetErrorNotice } from "./product-editor/sheet-errors";
import { PhotoUploader } from "./product-editor/photo-uploader";
import type { AppLocale } from "@rsvp/i18n/server";
import { PhoneField } from "../platform/phone-field";
import { focusField } from "../platform/focus-field";
import { keptLocales, whatsappDestination } from "./product-editor/model";
import { WhatsappUnreadableNotice, whatsappFixable } from "./whatsapp-unreadable-notice";
import { inboundFallback, templateBases, unknownVariables, WhatsappTemplateField } from "./product-editor/whatsapp-template-field";

const MAX_TITLE = 120;
const HTTPS = /^https:\/\/[^\s]+$/i;
type Kind = CreateListingInput["type"];
const DEFAULT_CITY = "la-paz";

/**
 * Photos of a SERVICE (provider-catalog 3.13.0): the same uploader as a product's (up to 5, drag and drop or the device's gallery and camera),
 * never a link. The first READY photo is the cover the directory shows; «Usar como portada» reorders through the PATCH with the loaded version.
 */
function ServicePhotos({ providerId, listingId }: { readonly providerId: string; readonly listingId: string }): ReactNode {
  const client = useApiClient();
  const locale = useLocale() as AppLocale;
  const sheet = useListingSheet(client, providerId, listingId, locale);
  const patch = usePatchListing(client, providerId, listingId, locale);
  if (sheet.isPending) return <RowsSkeleton count={1} minHeight={80} trailing={false} />;
  if (sheet.isError) return <ErrorNotice error={sheet.error} onRetry={() => { void sheet.refetch(); }} />;
  return (
    <View testID={`service-photos-${listingId}`} style={{ gap: spacing[3] }}>
      <PhotoUploader kind="service" sheet={sheet.data} providerId={providerId} locale={locale} reordering={patch.isPending}
        onReorder={(order) => { if (sheet.data.version !== undefined) patch.mutate({ version: sheet.data.version, input: { photoOrder: [...order] } }); }} />
      <SheetErrorNotice error={patch.error} />
    </View>
  );
}

/** W4-1: the local check of a service's own message (the catalog stays the judge: 422 UNKNOWN_TEMPLATE_VARIABLE, CONTACT_IN_TEXT). */
export function serviceTemplateProblem(own: boolean, text: string, t: Translate): string | null {
  if (!own) return null;
  if (!text.trim()) return t("portal.destinations.template.empty");
  if (text.length > TEMPLATE_MAX_CHARS) return t("portal.destinations.template.long");
  const unknown = unknownVariables(text, "PROVIDER_INBOUND_SERVICE");
  return unknown.length ? t("portal.product.whatsapp.unknown", { list: unknown.join(", ") }) : null;
}

/**
 * W4-1 · A service's WhatsApp message, like a product's (case PROVIDER_INBOUND_SERVICE): its own text with the service's variables, or the
 * one `/r` falls back to (the provider's default for services, the business's general message, DOne's), with «Partir de un mensaje» and
 * a preview with the service's own name and price (W4-5).
 */
function ServiceMessageField({ providerId, providerName, serviceName, price, own, value, kept, disabled, error, onOwn, onChange }: { readonly providerId: string; readonly providerName: string; readonly serviceName: string; readonly price: string; readonly own: boolean; readonly value: string; readonly kept?: readonly string[]; readonly disabled: boolean; readonly error?: string | undefined; readonly onOwn: (own: boolean) => void; readonly onChange: (value: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale() as AppLocale;
  const client = useApiClient();
  const templates = useProviderMessageTemplates(client, providerId);
  const business = useWhatsappTemplate(client, providerId);
  const fallback = inboundFallback("PROVIDER_INBOUND_SERVICE", templates.data, business.data);
  const minor = price.trim() ? parseMinor(price) : null;
  const source = t(`providerMessages.preview.source.${fallback.source}`);
  return (
    <WhatsappTemplateField messageCase="PROVIDER_INBOUND_SERVICE" title={t("providerMessages.service.templateTitle")} ownLabel={t("providerMessages.service.templateOwn")}
      own={own} value={value} disabled={disabled} error={error} fallback={fallback.text} fallbackIsProvider={fallback.source !== "done"}
      fallbackLabel={fallback.name ? `${source}: «${fallback.name}»` : source}
      bases={templateBases("PROVIDER_INBOUND_SERVICE", templates.data, t("providerMessages.defaultDone"))}
      sample={{ producto: serviceName.trim() || t("providerMessages.sample.servicio"), version: "", precio: typeof minor === "number" ? formatMinor(minor, "BOB", locale) : "", proveedor: providerName }}
      {...(kept ? { keptLocales: kept } : {})} onOwn={onOwn} onChange={onChange} />
  );
}

/**
 * W4-1 · The contact and the WhatsApp message of a published or draft service, editable after it was created (before W4 a service could
 * not be edited). PATCH with If-Match = the loaded version, only what the person changed: the catalog never returns stored contacts, so a
 * typed number or site replaces the saved destinations (the screen says so) and an untouched field keeps them.
 */
function ServiceContactEditor({ provider, listing, focusWhatsapp = false }: { readonly provider: Provider; readonly listing: OwnListing; /** W4-8: opened from «Volver a escribir el número»: the WhatsApp field takes the focus once it is on screen. */ readonly focusWhatsapp?: boolean }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale() as AppLocale;
  const client = useApiClient();
  const sheet = useListingSheet(client, provider.id, listing.id, locale);
  const patch = usePatchListing(client, provider.id, listing.id, locale);
  const [whatsapp, setWhatsapp] = useState("");
  const [site, setSite] = useState("");
  const [own, setOwn] = useState<boolean | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [errors, setErrors] = useState<readonly string[]>([]);
  const whatsappInput = useRef<TextInput>(null);
  const loaded = sheet.isSuccess;
  // `focusField` also centres it: below 960 px the field would otherwise stay behind the «Nueva oferta» bar fixed at the bottom edge.
  useEffect(() => { if (focusWhatsapp && loaded) focusField(whatsappInput.current); }, [focusWhatsapp, loaded]);
  if (sheet.isPending) return <RowsSkeleton count={2} minHeight={64} trailing={false} />;
  if (sheet.isError) return <ErrorNotice error={sheet.error} onRetry={() => { void sheet.refetch(); }} />;
  const stored = ((sheet.data.whatsappTemplate ?? {}) as Readonly<Partial<Record<string, string>>>)["es-BO"] ?? "";
  // The message map is replaced whole: the other languages it already holds go back as they came; switching it off leaves only those
  // (the field says so under the switch).
  const others = Object.fromEntries(Object.entries((sheet.data.whatsappTemplate ?? {}) as Record<string, string>).filter(([key]) => key !== "es-BO"));
  const ownNow = own ?? Boolean(stored);
  const textNow = text ?? stored;
  const saved = (listing.destinations ?? sheet.data.destinations ?? []).filter((destination) => destination === "WHATSAPP" || destination === "OFFICIAL_SITE");
  const change = (apply: () => void): void => { apply(); setErrors([]); if (patch.isSuccess || patch.isError) patch.reset(); };
  const submit = (): void => {
    if (patch.isPending) return;
    const found: string[] = [];
    const number = whatsapp ? whatsappDestination(whatsapp) : null;
    if (whatsapp && !number) found.push(t("providerMessages.phone.invalid"));
    if (site.trim() && !HTTPS.test(site.trim())) found.push(t("portal.services.errors.url"));
    const problem = serviceTemplateProblem(ownNow, textNow, t);
    if (problem) found.push(problem);
    setErrors(found);
    if (found.length) return;
    const version = sheet.data.version;
    if (version === undefined) { setErrors([t("providerMessages.service.noVersion")]); return; }
    const destinations: Record<string, string> = {};
    if (number) destinations["WHATSAPP"] = number;
    if (site.trim()) destinations["OFFICIAL_SITE"] = site.trim();
    const merged = { ...others, ...(ownNow && textNow.trim() ? { "es-BO": textNow.trim() } : {}) };
    patch.mutate({ version, input: { ...(Object.keys(destinations).length ? { destinations } : {}), whatsappTemplate: Object.keys(merged).length ? merged : null } }, {
      onSuccess: () => { setWhatsapp(""); setSite(""); setOwn(null); setText(null); }
    });
  };
  return (
    <View style={{ gap: spacing[3] }} testID={`service-contact-${listing.id}`}>
      <Text style={styles.body}>{t("providerMessages.service.contactIntro")}</Text>
      {/* W4-8: the sheet is the owner's fresh read of the offer; the PATCH below answers with `true` and the notice goes away. */}
      {whatsappFixable(sheet.data) ? <WhatsappUnreadableNotice testID={`service-whatsapp-unreadable-${listing.id}`} /> : null}
      {saved.length ? <Text style={styles.muted} testID={`service-contact-saved-${listing.id}`}>{t("providerMessages.service.savedContacts", { list: saved.map((destination) => t(`portal.destinations.destination.${destination}`)).join(" · ") })} {t("providerMessages.service.replaceNote")}</Text> : null}
      <PhoneField label={t("portal.services.new.whatsapp")} value={whatsapp} onChange={(value) => change(() => setWhatsapp(value))} help={t("providerMessages.phone.stored")} editable={!patch.isPending} own inputRef={whatsappInput} testID={`service-whatsapp-${listing.id}`} />
      <Field label={t("providerMessages.service.site")} value={site} onChange={(value) => change(() => setSite(value))} keyboardType="url" editable={!patch.isPending} testID={`service-site-${listing.id}`} />
      <ServiceMessageField providerId={provider.id} providerName={provider.name} serviceName={listing.title} price={typeof listing.priceFromMinor === "number" ? String(listing.priceFromMinor / 100) : ""} own={ownNow} value={textNow} kept={keptLocales(others)} disabled={patch.isPending}
        onOwn={(next) => change(() => setOwn(next))} onChange={(value) => change(() => setText(value))} />
      {errors.length ? <Notice kind="error">{errors.map((message) => <Text key={message} style={styles.body}>{message}</Text>)}</Notice> : null}
      {patch.isSuccess ? <SuccessNote message={t("providerMessages.service.saved")} /> : null}
      <SheetErrorNotice error={patch.error} onReload={() => { patch.reset(); void sheet.refetch(); }} onRetry={submit} />
      <View style={{ alignSelf: "flex-start" }}>
        <ActionButton variant="secondary" icon="check" label={patch.isPending ? t("providerMessages.service.saving") : t("providerMessages.service.save")} busy={patch.isPending} disabled={patch.isPending} onPress={submit} testID={`service-contact-save-${listing.id}`} />
      </View>
    </View>
  );
}

/** One offer as a row: the name, its state and ONE line of delivery terms. "Publicar" lives in the row's "⋯" menu (a draft without terms shows it off, with the reason under the terms). */
function OfferRow({ provider, listing, cities, publishing, duplicating, onPublish, onDuplicate }: { readonly provider: Provider; readonly listing: OwnListing; readonly cities: readonly ProviderGeoCity[] | undefined; readonly publishing: boolean; readonly duplicating: boolean; readonly onPublish: () => void; readonly onDuplicate: () => void }): ReactNode {
  const router = useRouter();
  const sheet = listing.type === "PRODUCT" && listing.completeness !== undefined && listing.completeness !== null;
  const missing = listing.missing ?? [];
  // R2: a product of the own gift catalog has no sheet yet (`missing` comes empty): it is not editable and is not offered as a gift.
  const noSheet = listing.incompleteReason === "OWN_CATALOG_NO_SHEET";
  // R2: a product publishes only when its sheet is COMPLETE (the catalog answers 422 LISTING_INCOMPLETE otherwise).
  const publishBlocked = sheet ? listing.completeness !== "COMPLETE" : !listing.fulfillment;
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const palette = useColors();
  const f = listing.fulfillment;
  const [photosOpen, setPhotosOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [fixing, setFixing] = useState(false);
  // The platform hid it (type and category disagree): it cannot be published until the provider creates it again.
  const hidden = listing.hiddenReason === "CATEGORY_TYPE_MISMATCH";
  const terms = f ? [
    t("portal.delivery.responsible", { who: f.responsible === "PROVIDER" ? t("portal.services.new.responsibleProvider") : t("portal.services.new.responsibleCustomer") }),
    t("portal.delivery.coverage", { zones: f.coverageZones.map((zone) => cityName(cities, zone)).join(", ") || "-" }),
    t("portal.delivery.transport", { price: f.transportCostMinor === undefined ? t("portal.delivery.noTransport") : formatMinor(f.transportCostMinor, provider.currency, locale) }),
    t("portal.delivery.lead", { days: f.leadTimeDays })
  ].join(" · ") : null;
  return (
    <View style={{ gap: spacing[3], padding: spacing[6], marginBottom: spacing[4], backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg }} testID={`listing-${listing.id}`}>
      <View style={[styles.row, { alignItems: "flex-start", flexWrap: "nowrap" }]}>
        <View style={[styles.row, { flex: 1, minWidth: 0 }]}>
          <Text accessibilityRole="header" aria-level={2} style={[styles.subtitle, { flexGrow: 1, flexShrink: 1, maxWidth: "100%" }]}>{listing.title}</Text>
          <View style={[styles.row, { gap: spacing[2], maxWidth: "100%" }]}>
            <View testID={`listing-state-${listing.id}`}><Chip tone={hidden ? "no" : listing.published ? "yes" : "wait"}>{hidden ? t("portal.services.hiddenChip") : listing.published ? t("portal.services.published") : t("portal.services.draft")}</Chip></View>
            {sheet && !hidden ? <View testID={`listing-completeness-${listing.id}`}><CompletenessChip state={listing.completeness ?? null} /></View> : null}
          </View>
        </View>
        {hidden || (sheet && noSheet) ? null : sheet ? (
          <OverflowMenu label={t("portal.product.actions.rowMenu", { title: listing.title })} items={[
            { key: "duplicate", label: duplicating ? t("portal.product.actions.duplicating") : t("portal.product.actions.duplicate"), disabled: duplicating || listing.completeness === "HIDDEN_BY_ADMIN", onPress: onDuplicate },
            ...(listing.published ? [] : [{ key: "publish", label: publishing ? t("portal.product.actions.publishing") : t("portal.product.actions.publish"), disabled: publishBlocked || publishing, onPress: onPublish }])
          ]} />
        ) : listing.published ? null : <OverflowMenu label={t("portal.services.rowMenu", { title: listing.title })} items={[{ key: "publish", label: publishing ? t("portal.services.publishing") : t("portal.services.publish"), disabled: publishBlocked || publishing, onPress: onPublish }]} />}
      </View>
      <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: spacing[3] }}>
        {listing.priceFromMinor !== undefined ? <Text style={{ color: palette.text, fontSize: 26, lineHeight: 30, fontWeight: "500", letterSpacing: -0.6, fontFamily: fonts.display, fontVariant: ["tabular-nums"] }}>{formatMinor(listing.priceFromMinor, provider.currency, locale)}</Text> : null}
        <Text style={styles.muted}>{t(`portal.services.type.${listing.type === "SERVICE" ? "SERVICE" : "PRODUCT"}`)}</Text>
      </View>
      <View style={{ gap: spacing[3], paddingTop: spacing[3], borderTopWidth: 1, borderTopColor: palette.border }} testID={`delivery-${listing.id}`}>
        {terms ? <><Text style={styles.muted}>{terms}</Text>{f?.conditions ? <Text style={styles.body}>{f.conditions}</Text> : null}</> : listing.published ? <Notice kind="error">{t("portal.delivery.missing")}</Notice> : null}
      </View>
      {/* W4-8: the stored WhatsApp cannot be read (the customer's button answers 404) and the owner can fix it (`whatsappFixable`, the one
          rule shared with the product sheet). The fix opens a service's contact editor (which then shows its own notice beside the field)
          or the product sheet's «Contacto» step. */}
      {whatsappFixable(listing) && !contactOpen ? (
        <WhatsappUnreadableNotice offerTitle={listing.title} testID={`listing-whatsapp-unreadable-${listing.id}`}
          onFix={() => { if (listing.type === "SERVICE") { setFixing(true); setContactOpen(true); } else router.push(productHref(listing.id, "contact") as Href); }} />
      ) : null}
      {hidden ? <Notice kind="error"><Text style={styles.body} testID={`listing-hidden-${listing.id}`}>{t("portal.services.hidden.CATEGORY_TYPE_MISMATCH")}</Text></Notice> : null}
      {!sheet && !hidden && !listing.published && !listing.fulfillment ? <Text style={styles.muted} testID={`publish-blocked-${listing.id}`}>{t("portal.services.needsTerms")}</Text> : null}
      {sheet && !hidden && missing.length ? <Text style={styles.muted} testID={`listing-missing-${listing.id}`}>{missingShort(missing, t)}</Text> : null}
      {sheet && !hidden && (noSheet || listing.completeness === "INCOMPLETE") ? <Text style={styles.muted} testID={`listing-not-gift-${listing.id}`}>{t("portal.product.notGift")}</Text> : null}
      {listing.type === "SERVICE" && !hidden ? (
        <View style={{ gap: spacing[3] }}>
          <View style={{ alignSelf: "flex-start" }}>
            <ActionButton variant="secondary" icon="upload" label={t(photosOpen ? "portal.services.photos.hide" : "portal.services.photos.show")} onPress={() => setPhotosOpen((current) => !current)} testID={`listing-photos-${listing.id}`} />
          </View>
          {photosOpen ? <ServicePhotos providerId={provider.id} listingId={listing.id} /> : null}
          <View style={{ alignSelf: "flex-start" }}>
            <ActionButton variant="secondary" icon="text" label={t(contactOpen ? "providerMessages.service.hideContact" : "providerMessages.service.editContact")} onPress={() => { setFixing(false); setContactOpen((current) => !current); }} testID={`listing-contact-${listing.id}`} />
          </View>
          {contactOpen ? <ServiceContactEditor provider={provider} listing={listing} focusWhatsapp={fixing} /> : null}
        </View>
      ) : null}
      {sheet && !hidden && !noSheet ? (
        <View style={{ alignSelf: "flex-start" }}>
          <ActionButton variant="secondary" icon="arrow" label={t("portal.product.actions.edit")} onPress={() => router.push(productHref(listing.id, missing[0] ? MISSING_STEP[missing[0]] : "summary") as Href)} testID={`listing-edit-${listing.id}`} />
        </View>
      ) : null}
    </View>
  );
}

/** Short form with progressive disclosure: what you offer, how they reach you, how you deliver. City, a second contact and transport hide behind "More options". */
function NewOffer({ providerId, providerName, onClose, onCreated }: { readonly providerId: string; readonly providerName: string; readonly onClose: () => void; readonly onCreated: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale();
  const client = useApiClient();
  const router = useRouter();
  const create = useCreateOwnListing(client, providerId, locale);
  const categories = useOfferCategories(client, locale);
  const geo = useProviderGeo(client);
  const cities = geo.data?.items;
  const createOnce = useSingleMutation(create);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("DECORATION");
  const [city, setCity] = useState(DEFAULT_CITY);
  const [whatsapp, setWhatsapp] = useState("");
  // W4-1: a service has its own WhatsApp message, like a product (provider-catalog 3.19.0, case PROVIDER_INBOUND_SERVICE).
  const [ownTemplate, setOwnTemplate] = useState(false);
  const [template, setTemplate] = useState("");
  const [site, setSite] = useState("");
  const [responsible, setResponsible] = useState<"PROVIDER" | "CUSTOMER">("PROVIDER");
  const [coverage, setCoverage] = useState<readonly string[]>([]);
  const [transport, setTransport] = useState("");
  const [lead, setLead] = useState("");
  const [conditions, setConditions] = useState("");
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<readonly string[]>([]);
  const categoryLabel = t("portal.services.new.category");
  const categoryOptions = (categories.data?.items ?? [])
    .filter((item) => item.listingType === "SERVICE" || item.listingType === null || item.listingType === undefined)
    .map((item) => ({ value: item.code, label: item.name, listingType: item.listingType }));
  const category = categoryOptions.find((option) => option.value === selectedCategory)?.value
    ?? categoryOptions.find((option) => option.listingType === "SERVICE")?.value
    ?? categoryOptions[0]?.value;

  const submit = (): void => {
    if (!category) return;
    const found: string[] = [];
    const destinations: Record<string, string> = {};
    // W4-2: the WhatsApp destination is the number in E.164, as the phone field holds it; `/r` builds the wa.me link (never the app).
    const whatsappNumber = whatsapp ? whatsappDestination(whatsapp) : null;
    if (whatsappNumber) destinations["WHATSAPP"] = whatsappNumber;
    if (site.trim()) destinations["OFFICIAL_SITE"] = site.trim();
    const zones = [...coverage];
    const priceMinor = price.trim() ? parseMinor(price) : undefined;
    const transportMinor = transport.trim() ? parseMinor(transport) : undefined;
    const leadDays = Number(lead);
    if (!name.trim()) found.push(t("portal.services.errors.name"));
    else if (name.trim().length > MAX_TITLE) found.push(t("portal.services.errors.nameLong"));
    if (whatsapp && !whatsappNumber) found.push(t("providerMessages.phone.invalid"));
    else if (Object.keys(destinations).length === 0) found.push(t("portal.services.errors.destination"));
    else if (destinations["OFFICIAL_SITE"] !== undefined && !HTTPS.test(destinations["OFFICIAL_SITE"])) found.push(t("portal.services.errors.url"));
    const templateProblem = serviceTemplateProblem(ownTemplate, template, t);
    if (templateProblem) found.push(templateProblem);
    if (zones.length === 0) found.push(t("portal.services.errors.coverage"));
    if (priceMinor === null || transportMinor === null) found.push(t("portal.services.errors.price"));
    if (!conditions.trim()) found.push(t("portal.services.errors.conditions"));
    if (lead.trim() === "" || !Number.isInteger(leadDays) || leadDays < 0) found.push(t("portal.services.errors.lead"));
    setErrors(found);
    if (found.length) return;
    const body: CreateListingInput = {
      type: "SERVICE", category, city, titles: { [locale]: name.trim() }, destinations,
      fulfillment: { responsible, coverageZones: zones, ...(typeof transportMinor === "number" ? { transportCostMinor: transportMinor } : {}), leadTimeDays: leadDays, conditions: { [locale]: conditions.trim() } },
      ...(typeof priceMinor === "number" ? { priceFromMinor: priceMinor } : {}),
      ...(ownTemplate && template.trim() ? { whatsappTemplate: { "es-BO": template.trim() } } : {})
    };
    createOnce(body, { onSuccess: () => { setName(""); setPrice(""); setOwnTemplate(false); setTemplate(""); onCreated(); } });
  };
  const chooseKind = (kind: Kind): void => {
    if (kind === "PRODUCT") {
      onClose();
      router.push(PRODUCT_NEW_ROUTE as Href);
    }
  };
  return (
    <>
    <Section title={t("portal.services.new.title")}>
      <ChoiceGroup<Kind>
        label={t("portal.services.new.kind")}
        value="SERVICE"
        onChange={chooseKind}
        disabled={create.isPending}
        choices={[
          { value: "SERVICE", label: t("portal.services.type.SERVICE") },
          { value: "PRODUCT", label: t("portal.services.type.PRODUCT"), testID: "kind-product" }
        ]}
      />
      <Field label={t("portal.services.new.name")} value={name} onChange={setName} testID="listing-name" />
      <View style={{ gap: spacing[1] }}>
        <Text style={styles.label}>{categoryLabel}</Text>
        {category ? (
          <FilterSelect compactOnDesktop label={categoryLabel} value={category} onChange={setSelectedCategory} options={categoryOptions} testID="listing-category" />
        ) : categories.isPending ? (
          <Text style={styles.muted} accessibilityLiveRegion="polite">{t("portal.services.new.loadingCategories")}</Text>
        ) : categories.isError ? (
          <ErrorNotice error={categories.error} onRetry={() => { void categories.refetch(); }} />
        ) : (
          <Text style={styles.muted} accessibilityLiveRegion="polite">{t("portal.services.new.emptyCategories")}</Text>
        )}
      </View>
      <Field label={t("portal.services.new.price")} value={price} onChange={setPrice} help={t("portal.services.new.priceHelp")} keyboardType="decimal-pad" testID="listing-price" />
      <PhoneField label={t("portal.services.new.whatsapp")} value={whatsapp} onChange={setWhatsapp} help={t("portal.services.new.destinationsHelp")} own testID="listing-whatsapp" />
      <ServiceMessageField providerId={providerId} providerName={providerName} serviceName={name} price={price} own={ownTemplate} value={template} disabled={create.isPending} onOwn={setOwnTemplate} onChange={setTemplate} />
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("portal.services.new.fulfillmentTitle")}</Text>
      <CoveragePicker cities={cities} value={coverage} onChange={setCoverage} label={t("portal.services.new.coverage")} help={t("portal.services.new.coverageHelp")} failed={geo.isError} />
      {geo.isError ? <ErrorNotice error={geo.error} onRetry={() => { void geo.refetch(); }} /> : null}
      <Field label={t("portal.services.new.lead")} value={lead} onChange={setLead} keyboardType="number-pad" testID="listing-lead" />
      <Field label={t("portal.services.new.conditions")} value={conditions} onChange={setConditions} multiline testID="listing-conditions" />
      <MoreToggle label={t(more ? "portal.home.less" : "portal.home.more")} onPress={() => setMore((current) => !current)} testID="offer-more" />
      {more ? (
        <View style={{ gap: spacing[3] }}>
          <ChoiceGroup<"PROVIDER" | "CUSTOMER"> label={t("portal.services.new.responsible")} value={responsible} onChange={setResponsible} choices={[{ value: "PROVIDER", label: t("portal.services.new.responsibleProvider") }, { value: "CUSTOMER", label: t("portal.services.new.responsibleCustomer") }]} />
          {cities?.length ? (
            <View style={{ gap: spacing[1] }}>
              <Text style={styles.label}>{t("portal.services.new.city")}</Text>
              <FilterSelect compactOnDesktop label={t("portal.services.new.city")} value={city} onChange={setCity} options={cities.map((option) => ({ value: option.slug, label: cityLabel(option) }))} testID="listing-city" />
            </View>
          ) : null}
          <Field label={t("portal.services.new.site")} value={site} onChange={setSite} keyboardType="url" testID="listing-site" />
          <Field label={t("portal.services.new.transport")} value={transport} onChange={setTransport} keyboardType="decimal-pad" testID="listing-transport" />
        </View>
      ) : null}
      {errors.length ? <Notice kind="error">{errors.map((message) => <Text key={message} style={styles.body}>{message}</Text>)}</Notice> : null}
      <ErrorNotice error={create.error} onRetry={submit} />
    </Section>
    <ScreenActions label={t("common.actions")}>
      <ActionButton icon="plus" label={create.isPending ? t("portal.services.new.creating") : t("portal.services.new.submit")} busy={create.isPending} disabled={create.isPending || !category} onPress={submit} testID="listing-submit" />
      <ActionButton icon="close" variant="secondary" label={t("portal.services.new.cancel")} disabled={create.isPending} onPress={onClose} testID="offer-new-close" />
    </ScreenActions>
    </>
  );
}

/**
 * D5/D6/D8 · Offers: services, products and their delivery terms as ONE list with a state (draft / published).
 * «Nueva oferta» is the single primary action (top right of the header, bottom bar on a phone) and hides while the form is open, which has its own bar.
 * The backend has no archive or delete of an offer (provider-catalog), so the row offers "Publish" inside its menu; a service's photos and,
 * since W4-1, its contact and WhatsApp message are edited in the row.
 */
function Offers({ provider }: { readonly provider: Provider }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale();
  const client = useApiClient();
  const listings = useOwnListings(client, provider.id, locale);
  const geo = useProviderGeo(client);
  const publish = usePublishListing(client, provider.id, locale);
  const publishOnce = useSingleMutation(publish);
  const duplicate = useDuplicateListing(client, provider.id, locale);
  const duplicateKeys = useRef(new Map<string, string>());
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState(false);
  const items = listings.data?.items ?? [];
  const open = (): void => { setCreated(false); setAdding(true); };
  /** One Idempotency-Key per source listing until it answers, so a double tap or a retry never makes two copies (PF-4). */
  const duplicateOnce = (listingId: string): void => {
    if (duplicate.isPending) return;
    let key = duplicateKeys.current.get(listingId);
    if (!key) { key = newIdempotencyKey(); duplicateKeys.current.set(listingId, key); }
    duplicate.mutate({ listingId, idempotencyKey: key }, { onSuccess: (copy) => { duplicateKeys.current.delete(listingId); router.push(productHref(copy.id, "photos", "&copia=1") as Href); } });
  };
  usePortalHeader(adding || !listings.data ? undefined : { icon: "plus", label: t("portal.services.add"), onPress: open, testID: "offer-new" });
  return (
    <View style={{ gap: spacing[6] }}>
      {created ? <SuccessNote message={t("portal.services.new.created")} /> : null}
      {adding ? <NewOffer providerId={provider.id} providerName={provider.name} onClose={() => setAdding(false)} onCreated={() => { setCreated(true); setAdding(false); }} /> : null}
      {listings.isPending ? <RowsSkeleton count={3} minHeight={110} /> : listings.isError ? <PortalErrorState error={listings.error} onRetry={() => { void listings.refetch(); }} /> : items.length === 0 ? (
        adding ? null : <EmptyState illustration="noOffers" title={t("portal.services.emptyTitle")} body={t("portal.services.empty")} />
      ) : (
        <View>
          {publish.isSuccess ? <Enter key={String(publish.submittedAt)} from="down"><View style={[styles.row, { flexWrap: "nowrap", paddingBottom: spacing[3] }]} testID="offer-published"><Illustration name="offerPublished" tone="auto" size="sm" /><View style={{ flex: 1 }}><SuccessNote message={t("portal.services.publishedNote")} detail={t("portal.services.publishedDetail")} /></View></View></Enter> : null}
          <Stagger>{items.map((listing) => <OfferRow key={listing.id} provider={provider} listing={listing} cities={geo.data?.items} publishing={publish.isPending && publish.variables === listing.id} duplicating={duplicate.isPending && duplicate.variables?.listingId === listing.id} onPublish={() => publishOnce(listing.id)} onDuplicate={() => duplicateOnce(listing.id)} />)}</Stagger>
          {items.some((listing) => listing.type === "SERVICE") ? <Text style={[styles.muted, { paddingTop: spacing[3] }]}>{t("portal.delivery.fixedNote")}</Text> : null}
        </View>
      )}
      {/* R2: the catalog's own refusals (LISTING_INCOMPLETE with what is missing, CONTACT_IN_TEXT with the fragment…) are worded per code. */}
      <SheetErrorNotice error={publish.error} onRetry={() => { if (publish.variables) publishOnce(publish.variables); }}
        onMissing={(codes) => <MissingList missing={codes} title={false} onOpen={(step) => { if (publish.variables) router.push(productHref(publish.variables, step) as Href); }} />} />
      <SheetErrorNotice error={duplicate.error} onRetry={() => { if (duplicate.variables) duplicateOnce(duplicate.variables.listingId); }} />
    </View>
  );
}

const offersScreen = (current: PortalRoute) => function OffersScreen(): ReactNode {
  const t = useT();
  return <PortalScreen title={t(current === "services" ? "portal.services.title" : `portal.nav.${current}`)} intro={t("portal.services.intro")} current={current}>{(provider) => <Offers provider={provider} />}</PortalScreen>;
};

/** The three old entries (services, products, delivery) open the same list; the routes stay so shared links keep working. */
export const ServicesScreen = offersScreen("services");
export const ProductsScreen = offersScreen("products");
export const DeliveryScreen = offersScreen("delivery");
