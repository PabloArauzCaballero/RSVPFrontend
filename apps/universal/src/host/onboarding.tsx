import { useState, type ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { MAIN_LOCATION, themeFromTemplate, type CelebrationLocation } from "@rsvp/celebration-theme/model";
import { Enter, PressFeedback, Skeleton, SkeletonList, StepTransition, useColors } from "@rsvp/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { useCelebration, useCreateCelebration, useEventTypes, type Celebration, type TranslatedEventType } from "@rsvp/query-hooks";
import { useApiClient, useClaims, useLocale, useT } from "../platform/providers";
import { eventCopy } from "./event-profile";
import { canUseHostWorkspace } from "./gate";
import { isCalendarDate, prunedLocations, slugify, toWallClock, withPlaceLocation } from "./content-draft";
import { eventCalendarDay, eventDateInstant } from "./event-date";
import { editorPath, HOST_ROUTES, withCelebration } from "./routes";
import { useSingleFlight } from "../platform/single-flight";
import { CelebrationErrorNotice, eventDateErrorKey } from "./celebration-errors";
import { LIMITS, overLimit, slugProblem } from "./limits";
import { extraFields, fieldLabel } from "./content-editor";
import { CenteredActions, LoadFailed } from "./load-failed";
import { previewView, type PreviewSource } from "./preview-model";
import { PreviewFrame } from "./preview-stage";
import { LocationField } from "./location-field";
import { MoreOptions } from "./more-options";
import { useConfirmSignOut } from "../auth/sign-out";
import { StepProgress } from "./step-progress";
import { TextAction } from "./guests/parts";
import { ActionButton, Celebrate, ChoiceGroup, DateInput, Field, FilterSelect, Illustration, Notice, Screen, TimeInput, useStyles } from "./ui";
import { timeZoneName } from "@rsvp/i18n";

/**
 * Guided sign-up (docs/design/upgrade-brief.md §2): what you celebrate; who, when and where; name and link, in three short
 * steps with the invitation drawing itself beside the form. The second step asks for everything the event type needs to be
 * published (`requiredFieldsForPublish`: the hosts, the date, the venue and its own fields such as the child's or the
 * company's name), so a host who fills it leaves with an invitation that is ready to publish, not with a list of pending data. Time zone, language and currency are chosen for the host
 * (device zone, app language, the currency of that zone) and only show up if they want to change them.
 */

export const TIME_ZONES = ["America/La_Paz", "America/Lima", "America/Bogota", "America/Santiago", "America/Argentina/Buenos_Aires", "America/Asuncion", "America/Mexico_City", "America/New_York", "Europe/Madrid"] as const;
export const CURRENCIES = ["BOB", "USD", "EUR", "ARS", "BRL", "CLP", "PEN", "PYG", "MXN"] as const;
const LANGUAGES = ["es-BO", "en-US"] as const;
/** The day reads in full («18 de diciembre de 2026»): on a phone (a column under ~352 px, so 375 and 390 too) the time goes under the date; on a tablet or a wide screen they share the row. */
const DATE_BASIS = 220;
const TIME_BASIS = 120;
/** The currency people in each listed zone pay with; anything else starts at BOB and can be changed. */
const ZONE_CURRENCY: Readonly<Record<string, (typeof CURRENCIES)[number]>> = {
  "America/La_Paz": "BOB", "America/Lima": "PEN", "America/Santiago": "CLP", "America/Argentina/Buenos_Aires": "ARS", "America/Asuncion": "PYG", "America/Mexico_City": "MXN", "America/New_York": "USD", "Europe/Madrid": "EUR"
};
const STEPS = ["type", "who", "name"] as const;
type StepName = (typeof STEPS)[number];
const LAST = STEPS.length;
const HOST_PREFIX = "hosts.";
const WIDE = 960;
const PREVIEW_WIDTH = 360;
const MAX_PREVIEW_NAMES = 2;
const PREVIEW_NARROW = 220;
const PREVIEW_WIDE = 480;
const PREVIEW_READY = 400;
const READY_WIDTH = 560;
/** AN-8 · the hour most celebrations start: a proposal in sight, changed in the same field, instead of four taps for everyone. */
const PROPOSED_TIME = "19:00";

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function defaultCurrency(timeZone: string): string {
  return ZONE_CURRENCY[timeZone] ?? CURRENCIES[0];
}

/** "America/La_Paz" → "La Paz": how the zone pickers list each zone (the city). Readable sentences use `timeZoneName` of @rsvp/i18n. */
export function zoneLabel(zone: string): string {
  return (zone.split("/").pop() ?? zone).replaceAll("_", " ");
}

function zoneChoices(): string[] {
  const device = deviceTimeZone();
  return TIME_ZONES.includes(device as (typeof TIME_ZONES)[number]) ? [...TIME_ZONES] : [...TIME_ZONES, device];
}

/** The celebration's name proposed from the hosts' names, in the order the event type lists the roles ("Ana" + "Luis" → "Ana y Luis"). */
export function suggestedTitle(type: TranslatedEventType | undefined, hosts: Readonly<Record<string, string>>, join: (first: string, second: string) => string): string {
  const names = (type?.hostRoles ?? []).map((role) => (hosts[role.role] ?? "").trim()).filter(Boolean).slice(0, MAX_PREVIEW_NAMES);
  const [first, second] = names;
  return first && second ? join(first, second) : first ?? "";
}

/** Three segments that fill as the host moves on (the shared `StepProgress`). */
function OnboardingProgress({ step, onBack }: { readonly step: number; readonly onBack?: () => void }): ReactNode {
  const t = useT();
  return <StepProgress step={step} total={LAST} name={t(`host.onboarding.stepLabels.${STEPS[step - 1] ?? "type"}`)} progressLabel={t("host.onboarding.progress")} stepText={t("host.onboarding.step", { step })} {...(onBack ? { back: { label: t("host.common.back"), onPress: onBack, testID: "onboarding-back" } } : {})} />;
}

export function OnboardingScreen({ step: initialStep, celebrationId, onNavigate }: { readonly step: number; readonly celebrationId?: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const locale = useLocale();
  const claims = useClaims();
  const { width } = useWindowDimensions();
  const types = useEventTypes(client, locale);
  const create = useCreateCelebration<Celebration>(client);
  const existing = useCelebration(client, celebrationId ?? "");
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 1), LAST));
  const [typeCode, setTypeCode] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [titleEdited, setTitleEdited] = useState(false);
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [when, setWhen] = useState({ date: "", time: PROPOSED_TIME });
  const [timeZone, setTimeZone] = useState(deviceTimeZone());
  const [currency, setCurrency] = useState<string>(() => defaultCurrency(deviceTimeZone()));
  const [language, setLanguage] = useState<string>(locale);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [hosts, setHosts] = useState<Record<string, string>>({});
  /** Text content the event type needs to publish, by content key: the venue and the type's own fields. */
  const [details, setDetails] = useState<Record<string, string>>({});
  /** The exact point of the venue, when the host searched or marked it. Optional: without it the invitation shows the name only. */
  const [location, setLocation] = useState<CelebrationLocation | null>(null);
  const [tried, setTried] = useState(false);
  const once = useSingleFlight();
  const confirmSignOut = useConfirmSignOut();
  const type = types.data?.items.find((item) => item.code === (typeCode ?? existing.data?.eventTypeCode));
  const wide = width >= WIDE;
  if (!canUseHostWorkspace(claims)) return <Screen title={t("host.onboarding.title")}><Notice kind="error">{t("host.common.accessDenied")}</Notice></Screen>;

  const join = (first: string, second: string): string => t("host.onboarding.joinNames", { first, second });
  const effectiveTitle = titleEdited ? title : suggestedTitle(type, hosts, join);
  const effectiveSlug = slugEdited ? slug : slugify(effectiveTitle);
  const wall = toWallClock(when);
  const localDateTime = wall.ok ? wall.value : null;
  const instant = localDateTime ? eventDateInstant(localDateTime, timeZone) : null;
  const dateMissing = !isCalendarDate(when.date.trim());
  const datePassed = (): boolean => instant !== null && instant <= Date.now();
  const pastDate = datePassed();
  const serverDateError = eventDateErrorKey(create.error);
  const setDatePart = (part: "date" | "time", value: string): void => {
    if (serverDateError) create.reset();
    setWhen((current) => ({ ...current, [part]: value }));
  };
  const ownFields = extraFields(type);
  const detail = (key: string): string => details[key] ?? "";
  const setDetail = (key: string, value: string): void => setDetails((current) => ({ ...current, [key]: value }));
  const tooLong = (value: string, max: number): { error: string } | Record<string, never> => {
    const count = overLimit(value, max);
    return count === null ? {} : { error: t("host.limits.tooLong", { count, max }) };
  };
  const filledDetails = Object.fromEntries(["venueName", ...ownFields].map((key) => [key, detail(key).trim()] as const).filter(([, value]) => value));
  /** The point is saved as `locations.main` and mirrored as an OpenStreetMap link in `venueMapUrl` for apps that do not know `locations` yet. */
  const locationContent = location && detail("venueName").trim() ? prunedLocations(withPlaceLocation({}, MAIN_LOCATION, location)) : {};
  // Everything the event type needs to publish is asked for here and is mandatory: the step does not let an empty field through.
  const requiredRoles = (type?.requiredFieldsForPublish ?? []).filter((field) => field.startsWith(HOST_PREFIX)).map((field) => field.slice(HOST_PREFIX.length));
  const missing = (value: string): { error: string } | Record<string, never> => (tried && !value.trim() ? { error: t("host.onboarding.required") } : {});
  const whoIncomplete = !localDateTime || !detail("venueName").trim() || ownFields.some((key) => !detail(key).trim()) || requiredRoles.some((role) => !(hosts[role] ?? "").trim());
  const whoOverLimit = overLimit(detail("venueName"), LIMITS.venueName) !== null || ownFields.some((key) => overLimit(detail(key), LIMITS.extraField) !== null) || Object.values(hosts).some((name) => overLimit(name, LIMITS.hostName) !== null);
  const titleProblem = !effectiveTitle.trim() ? t("host.onboarding.titleRequired") : overLimit(effectiveTitle, LIMITS.title) !== null ? t("host.limits.tooLong", { count: overLimit(effectiveTitle, LIMITS.title) ?? 0, max: LIMITS.title }) : null;
  const slugIssue = slugProblem(effectiveSlug);

  const source: PreviewSource = {
    id: "draft", slug: effectiveSlug, eventTypeCode: typeCode ?? "", defaultLocale: language, supportedLocales: [language], timeZone, currency, templateId: null, publishedAt: null, version: 0, translations: {},
    content: {
      title: effectiveTitle.trim() || t("host.onboarding.previewFallbackTitle"),
      ...(instant !== null && !pastDate && !serverDateError ? { eventDate: new Date(instant).toISOString() } : {}),
      ...filledDetails,
      ...locationContent,
      ...(Object.values(hosts).some((name) => name.trim()) ? { hosts: Object.fromEntries(Object.entries(hosts).filter(([, name]) => name.trim())) } : {})
    }
  };
  const theme = themeFromTemplate(null, type?.enabledSections ?? []);
  const live = (height: number): ReactNode => <PreviewFrame device="mobile" theme={theme} view={previewView(source, type, language)} label={t("host.onboarding.previewTitle")} height={height} />;

  const submit = (): void => {
    setTried(true);
    if (!localDateTime || whoIncomplete || whoOverLimit || datePassed()) { setStep(2); return; }
    if (!typeCode || titleProblem || slugIssue) return;
    const namedHosts = Object.fromEntries(Object.entries(hosts).filter(([, name]) => name.trim()));
    once((release) => create.mutate({
      slug: effectiveSlug, eventTypeCode: typeCode, defaultLocale: language, supportedLocales: [language], timeZone, currency,
      content: { title: effectiveTitle.trim(), eventDate: localDateTime, ...filledDetails, ...locationContent, ...(Object.keys(namedHosts).length ? { hosts: namedHosts } : {}) }
    }, {
      onSuccess: (created) => onNavigate(withCelebration(`${HOST_ROUTES.onboarding}/listo`, created.id)),
      onError: (error) => { if (eventDateErrorKey(error)) setStep(2); },
      onSettled: release
    }));
  };
  const goWho = (): void => setStep(2);
  const goName = (): void => {
    setTried(true);
    if (!whoIncomplete && !whoOverLimit && !datePassed() && !serverDateError) {
      setTried(false);
      setStep(3);
    }
  };

  if (celebrationId) {
    return (
      <Screen title={t("host.onboarding.title")}>
        {existing.isPending ? <SkeletonList label={t("host.common.loading")}><View style={{ gap: spacing[4], alignItems: "center" }}><Skeleton width={96} height={96} radius={radius.xl} /><Skeleton width="60%" height={24} /><Skeleton width={PREVIEW_WIDTH} height={PREVIEW_READY} radius={radius.xl} /></View></SkeletonList> : null}
        {existing.data ? (
          <View style={{ gap: spacing[5] }}>
            {/* The moment: rings of light behind the drawn check; the only celebration of the sign-up. */}
            <View style={{ width: "100%", maxWidth: READY_WIDTH, alignSelf: "center", borderRadius: radius.lg, paddingVertical: spacing[10], paddingHorizontal: spacing[6], backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border }}>
              <Celebrate title={t("host.onboarding.readyTitle")} body={t("host.onboarding.readyBody")}>
                <CenteredActions>
                  {/* AN-16 · one next step: the style. «Personalizar» waits in Mi invitación; another celebration is a quiet link. */}
                  <ActionButton icon="arrow" label={t("hostCelebration.created.style")} onPress={() => onNavigate(withCelebration(HOST_ROUTES.templates, celebrationId))} testID="onboarding-style" />
                  <ActionButton icon="edit" variant="secondary" label={t("host.onboarding.finish")} onPress={() => onNavigate(withCelebration(editorPath("general"), celebrationId))} testID="onboarding-finish" />
                </CenteredActions>
                <View style={{ alignSelf: "center" }}><TextAction label={t("host.onboarding.another")} onPress={() => onNavigate(`${HOST_ROUTES.onboarding}/1`)} testID="onboarding-another" /></View>
              </Celebrate>
            </View>
            <Enter from="down" delay={120}>
              <View style={{ width: "100%", maxWidth: PREVIEW_WIDTH, alignSelf: "center" }}>
                <PreviewFrame device="mobile" theme={themeFromTemplate(null, type?.enabledSections ?? [])} view={previewView(existing.data, type, existing.data.defaultLocale)} label={t("host.onboarding.previewTitle")} height={PREVIEW_READY} />
              </View>
            </Enter>
          </View>
        ) : null}
      </Screen>
    );
  }

  const dateErrorKey = serverDateError ?? (pastDate ? "host.onboarding.dateRejected" : tried && dateMissing ? "host.onboarding.dateInvalid" : null);
  const stepName = STEPS[step - 1] as StepName;
  const bodies: Readonly<Record<StepName, () => ReactNode>> = {
    type: () => (
      <View style={{ gap: spacing[4] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[4] }}>
          <Illustration name="welcomeHost" tone="auto" size="md" />
          <View style={{ flex: 1, gap: spacing[1] }}>
            <Text accessibilityRole="header" style={styles.subtitle}>{t("host.onboarding.typeTitle")}</Text>
            <Text style={styles.muted}>{t("host.onboarding.typeHelp")}</Text>
          </View>
        </View>
        {types.isPending ? <SkeletonList label={t("host.common.loading")}><View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>{[120, 96, 140, 110, 128].map((width, index) => <Skeleton key={index} width={width} height={44} radius={radius.md} />)}</View></SkeletonList> : null}
        {types.isError ? <LoadFailed title={t("host.onboarding.typeTitle")} error={types.error} onRetry={() => { void types.refetch(); }} /> : null}
        <ChoiceGroup label={t("host.onboarding.typeLabel")} value={typeCode} onChange={(code) => { if (code !== typeCode) { setHosts({}); setDetails((current): Record<string, string> => (current["venueName"] ? { venueName: current["venueName"] } : {})); } setTypeCode(code); }} choices={(types.data?.items ?? []).map((item) => ({ value: item.code, label: item.name }))} />
        {type?.description ? <Text style={styles.muted}>{type.description}</Text> : null}
        {/* The way out of the flow lives here, at its start, not in the top bar over every step. */}
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.signOut")} onPress={() => confirmSignOut()} testID="onboarding-sign-out" style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={[styles.body, { color: palette.primary, textDecorationLine: "underline" }]}>{t("common.signOut")}</Text>
        </Pressable>
      </View>
    ),
    who: () => (
      <View style={{ gap: spacing[4] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[4] }}>
          <Illustration name="calendar" tone="auto" size="md" />
          <View style={{ flex: 1, gap: spacing[1] }}>
            <Text accessibilityRole="header" style={styles.subtitle}>{t("host.onboarding.whoTitle")}</Text>
            <Text style={styles.muted}>{eventCopy(t, typeCode ?? undefined, "hostsHelp")}</Text>
          </View>
        </View>
        {tried && whoIncomplete ? <Notice kind="error">{t("host.onboarding.requiredNotice")}</Notice> : null}
        {(type?.hostRoles ?? []).map((role) => <Field key={role.role} label={role.label} value={hosts[role.role] ?? ""} {...(requiredRoles.includes(role.role) ? missing(hosts[role.role] ?? "") : {})} {...tooLong(hosts[role.role] ?? "", LIMITS.hostName)} onChange={(name) => setHosts((current) => ({ ...current, [role.role]: name }))} />)}
        {ownFields.map((field) => <Field key={field} label={fieldLabel(t, field)} value={detail(field)} {...missing(detail(field))} {...tooLong(detail(field), LIMITS.extraField)} onChange={(value) => setDetail(field, value)} testID={`onboarding-${field}`} />)}
        <View style={[styles.row, { alignItems: "flex-start" }]}>
          <View style={{ flexGrow: 1, flexBasis: DATE_BASIS }}><DateInput label={t("host.onboarding.dateLabel")} value={when.date} onChange={(date) => setDatePart("date", date)} minimumDate={eventCalendarDay(timeZone)} calendar={{ locale, timeZone }} testID="onboarding-date" {...(dateErrorKey ? { error: t(dateErrorKey) } : {})} /></View>
          <View style={{ flexGrow: 1, flexBasis: TIME_BASIS }}><TimeInput label={t("host.onboarding.timeLabel")} value={when.time} onChange={(time) => setDatePart("time", time)} testID="onboarding-time" {...(tried && (!when.time.trim() || (!dateMissing && !wall.ok)) ? { error: t("host.onboarding.timeInvalid") } : {})} /></View>
        </View>
        <Text style={styles.muted}>{t("host.editor.schedule.zoneHelp", { timeZone: timeZoneName(timeZone, locale) })}</Text>
        <LocationField name={detail("venueName")} onName={(value) => setDetail("venueName", value)} location={location} onLocation={setLocation} placeholder={eventCopy(t, typeCode ?? undefined, "venuePlaceholder")} referenceHelp={eventCopy(t, typeCode ?? undefined, "referenceHelp")} referencePlaceholder={eventCopy(t, typeCode ?? undefined, "referencePlaceholder")} testID="onboarding-venue"
          {...(missing(detail("venueName")).error ?? tooLong(detail("venueName"), LIMITS.venueName).error ? { nameError: missing(detail("venueName")).error ?? tooLong(detail("venueName"), LIMITS.venueName).error } : {})} />
        <Text style={styles.muted}>{t("host.onboarding.dateHelp")}</Text>
      </View>
    ),
    name: () => (
      <View style={{ gap: spacing[4] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[4] }}>
          <Illustration name="landingShare" tone="auto" size="md" />
          <Text accessibilityRole="header" style={[styles.subtitle, { flex: 1 }]}>{t("host.onboarding.nameTitle")}</Text>
        </View>
        <Field label={t("host.onboarding.titleLabel")} placeholder={eventCopy(t, typeCode ?? undefined, "titlePlaceholder")} help={t("host.onboarding.titleHelp")} value={effectiveTitle} testID="onboarding-title" {...(titleProblem && (tried || effectiveTitle) ? { error: titleProblem } : {})}
          onChange={(value) => { setTitleEdited(true); setTitle(value); }} />
        <Field label={t("host.onboarding.slugLabel")} help={t("host.onboarding.slugHelp", { url: `/c/${effectiveSlug}` })} value={effectiveSlug} testID="onboarding-slug" {...(slugIssue && !effectiveSlug ? (tried ? { error: t("host.onboarding.slugRequired") } : {}) : slugIssue ? { error: t(`host.limits.slug${slugIssue === "length" ? "Length" : "Pattern"}`) } : {})}
          onChange={(value) => { setSlugEdited(true); setSlug(value.toLowerCase()); }} />
        {/* Zone, language and currency come from the device and the zone: nobody has to decide them to get an invitation. */}
        <View style={{ gap: spacing[2] }}>
          <Text style={styles.muted}>{t("host.onboarding.defaultsSummary", { timeZone: zoneLabel(timeZone), language: t(`celebration.language.${language}`), currency })}</Text>
          <MoreOptions label={t("ui.moreOptions")} testID="onboarding-more">
            {/* One column, every control as wide as the form: the zone first (it sets the currency), then the currency, then the language. */}
            <View style={{ gap: spacing[2] }}>
              <Text style={styles.label}>{t("host.onboarding.timeZoneLabel")}</Text>
              <FilterSelect label={t("host.onboarding.timeZoneLabel")} value={timeZone} onChange={(zone) => { if (serverDateError) create.reset(); setTimeZone(zone); setCurrency(defaultCurrency(zone)); }} options={zoneChoices().map((zone) => ({ value: zone, label: zoneLabel(zone) }))} testID="onboarding-time-zone" />
              <Text style={styles.muted}>{t("host.onboarding.timeZoneHelp")}</Text>
            </View>
            <View style={{ gap: spacing[2] }}>
              <Text style={styles.label}>{t("host.onboarding.currencyLabel")}</Text>
              <FilterSelect label={t("host.onboarding.currencyLabel")} value={currency} onChange={setCurrency} options={CURRENCIES.map((value) => ({ value, label: value }))} testID="onboarding-currency" />
            </View>
            <ChoiceGroup label={t("host.onboarding.languageLabel")} value={language} onChange={setLanguage} choices={LANGUAGES.map((value) => ({ value, label: t(`celebration.language.${value}`) }))} />
          </MoreOptions>
        </View>
      </View>
    )
  };

  // The step's one action sits where every screen keeps it (top right; a fixed bar on a phone); going back is a quiet link above the step.
  const primary = step === 1
    ? <ActionButton icon="arrow" label={t("host.common.next")} disabled={!typeCode} onPress={goWho} testID="onboarding-next" />
    : step === 2
      ? <ActionButton icon="arrow" label={t("host.common.next")} onPress={goName} testID="onboarding-next" />
      : <ActionButton icon="plus" label={t("host.onboarding.create")} busy={create.isPending} onPress={submit} testID="onboarding-create" />;
  const form = (
    <View style={{ gap: spacing[5], flex: wide ? 1 : undefined, width: "100%" }}>
      <OnboardingProgress step={step} {...(step > 1 && !create.isPending ? { onBack: () => setStep(step - 1) } : {})} />
      {/* AN-8 · on a phone the fields come first: the preview has nothing to show yet, so it waits closed behind its line. */}
      {!wide && step > 1 ? (
        <Enter from="down" key="preview">
          <View style={{ gap: spacing[2] }}>
            <PressFeedback accessibilityRole="button" accessibilityLabel={previewOpen ? t("host.onboarding.previewHide") : t("host.onboarding.previewShow")} aria-expanded={previewOpen} onPress={() => setPreviewOpen((open) => !open)} testID="onboarding-preview-toggle" style={{ alignSelf: "flex-start", justifyContent: "center", minHeight: 44 }}>
              <Text style={[styles.label, { color: palette.primary }]}>{`${t("host.onboarding.previewTitle")} · ${previewOpen ? t("host.onboarding.previewHide") : t("host.onboarding.previewShow")}`}</Text>
            </PressFeedback>
            {previewOpen ? live(PREVIEW_NARROW) : null}
          </View>
        </Enter>
      ) : null}
      <StepTransition step={step} announce={`${t("host.onboarding.step", { step })}: ${t(`host.onboarding.stepLabels.${stepName}`)}`}>{bodies[stepName]()}</StepTransition>
    </View>
  );
  return (
    <Screen title={t("host.onboarding.title")} intro={t("host.onboarding.intro")} current="onboarding" actions={primary} status={step === 3 && create.error ? <CelebrationErrorNotice createdIn="celebrations" error={create.error} /> : null}>
      {wide ? (
        <View style={{ flexDirection: "row", gap: spacing[8], alignItems: "flex-start" }}>
          {form}
          {typeCode ? (
            <Enter from="left">
            <View style={{ width: PREVIEW_WIDTH, gap: spacing[2] }}>
              <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.onboarding.previewTitle")}</Text>
              <Text style={styles.muted}>{t("host.onboarding.previewHint")}</Text>
              {live(PREVIEW_WIDE)}
            </View>
            </Enter>
          ) : null}
        </View>
      ) : form}
    </Screen>
  );
}
