import { useEffect, useRef, useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { radius, spacing } from "@rsvp/design-tokens";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@rsvp/api-client";
import { Chip, StepTransition, pressVisual, useColors, useReducedMotion } from "@rsvp/ui";
import {
  fetchGiftIdeas, msUntilLeadContextRenewal, newIdempotencyKey, useCreateProduct, useDuplicateListing, useGiftIdeas, useLeadContext, useListingSheet, usePatchListing, useProductCategories, useProviderGeo, useProviderMessageTemplates, usePublishListing, useWhatsappTemplate,
  type LeadContext, type MessageTemplateList, type ProductSheet, type Provider, type WhatsappTemplateView
} from "@rsvp/query-hooks";
import type { AppLocale } from "@rsvp/i18n/server";
import { formatMinor } from "@rsvp/i18n";
import { parseMinor } from "../../host/gifts/money";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { portalRedirectUrl } from "../../platform/partner-link";
import { ActionButton, EmptyState, Notice, ScreenActions, Section, SuccessNote, useScreenActionsInHeader, useStyles, type ScreenBack } from "../../host/ui";
import { PortalErrorNotice, PortalErrorState } from "../errors";
import { PORTAL_ROUTES, PortalScreen, usePortalHeader } from "../frame";
import { RowsSkeleton } from "../parts";
import {
  createBody, draftFromSheet, ideasAllowed, EMPTY_DRAFT, keepSteps, keptLocales, nextStep, patchBody, previousStep, STEP_SLUG, stepFromSlug, stepProblems, STEPS, stepsMissing,
  type EditorStep, type LocalProblem, type SheetDraft, type StepKey
} from "./model";
import { BasicStep, ContactStep, DeliveryStep, IdeasStep, PriceStep } from "./steps";
import { MissingList } from "./missing-list";
import { PhotoUploader } from "./photo-uploader";
import { PreviewCard, previewMessage, type PreviewDestination, type PreviewLinks } from "./preview-card";
import { SheetErrorNotice } from "./sheet-errors";
import { inboundFallback, templateBases, WhatsappTemplateField, type InboundFallback } from "./whatsapp-template-field";
import { WhatsappUnreadableNotice, whatsappFixable } from "../whatsapp-unreadable-notice";

const ALL_STEPS: readonly EditorStep[] = [...STEPS, "summary"];
const MIN_TOUCH = 44;
const STATUS_NOT_FOUND = 404;
const STATUS_FORBIDDEN = 403;
export const productHref = (listingId: string, step?: EditorStep, extra = ""): string => `${PORTAL_ROUTES.products}/${encodeURIComponent(listingId)}${step ? `?paso=${STEP_SLUG[step]}${extra}` : ""}`;

/** One step in the step list: its number and name, whether it still lacks something, and «current» for the open one. Never colour alone. */
function StepLink({ step, index, current, missing, enabled, onPress }: { readonly step: EditorStep; readonly index: number; readonly current: boolean; readonly missing: boolean; readonly enabled: boolean; readonly onPress: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const name = t(`portal.product.steps.${step}`);
  const label = step === "summary" ? name : missing ? t("portal.product.steps.missingHint", { name }) : name;
  return (
    <Pressable role="link" aria-current={current ? "step" : undefined} aria-disabled={!enabled} disabled={!enabled} accessibilityLabel={label} onPress={onPress} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)} testID={`step-${STEP_SLUG[step]}`}>
      <View style={[{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[2], paddingHorizontal: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: current ? palette.text : palette.fieldBorder, backgroundColor: current ? palette.surfaceMuted : palette.surface }, !enabled && styles.buttonDisabled, pressVisual(pressed && enabled, reduced)]}>
        {step !== "summary" ? <Text style={[styles.muted, { fontVariant: ["tabular-nums"] }]}>{index + 1}</Text> : null}
        <Text style={[styles.body, current && { fontWeight: "600" }]}>{name}</Text>
        {missing && step !== "summary" ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: palette.warning }} /> : null}
      </View>
    </Pressable>
  );
}

/** Under this width the seven steps are one row that scrolls sideways (wrapped, they took three rows, ~150 pt, and hid the first field at 375×667). */
const STEPS_ONE_ROW_BELOW = 600;

function StepList({ step, missing, created, locked, onOpen }: { readonly step: EditorStep; readonly missing: ReadonlySet<StepKey>; readonly created: boolean; readonly locked: boolean; readonly onOpen: (step: EditorStep) => void }): ReactNode {
  const t = useT();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  const oneRow = width < STEPS_ONE_ROW_BELOW;
  const links = ALL_STEPS.map((key, index) => (
    <View key={key} onLayout={oneRow && key === step ? (event) => { scroller.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - spacing[5]), animated: false }); } : undefined}>
      <StepLink step={key} index={index} current={key === step} missing={key !== "summary" && missing.has(key)} enabled={!locked && (created || key === "basic")} onPress={() => onOpen(key)} />
    </View>
  ));
  if (!oneRow) return <View role="navigation" aria-label={t("portal.product.steps.label")} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>{links}</View>;
  // The row reaches the screen edges (the column has 20 pt of padding) so the next step peeking at the edge says «there is more».
  return (
    <View role="navigation" aria-label={t("portal.product.steps.label")} style={{ marginHorizontal: -spacing[5] }}>
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing[5] }}>{links}</ScrollView>
    </View>
  );
}

/** The completeness state as a chip: dot plus word (DESIGN.md), never colour alone. */
export function CompletenessChip({ state }: { readonly state: ProductSheet["completeness"] }): ReactNode {
  const t = useT();
  if (!state) return null;
  return <Chip tone={state === "COMPLETE" ? "yes" : state === "HIDDEN_BY_ADMIN" ? "no" : "wait"}>{t(`portal.product.completeness.${state}`)}</Chip>;
}

/** The preview's product values come from the draft (what the provider sees right now); everything else is sample data. */
function templateSample(draft: SheetDraft, sheet: ProductSheet | undefined, providerName: string, locale: AppLocale): { producto: string; version: string; precio: string; proveedor: string } {
  const chosen = draft.hasVariants ? draft.variants.find((variant) => variant.isDefault) ?? draft.variants[0] : undefined;
  const minor = parseMinor(chosen ? chosen.price : draft.price);
  return { producto: draft.title.trim() || sheet?.title || "", version: chosen?.label.trim() ?? "", precio: minor ? formatMinor(minor, "BOB", locale) : "", proveedor: providerName };
}

/** W4-5: where the message comes from when the product has none of its own, named for the provider. */
function fallbackLabel(fallback: InboundFallback, t: ReturnType<typeof useT>): string {
  const source = t(`providerMessages.preview.source.${fallback.source}`);
  return fallback.name ? `${source}: «${fallback.name}»` : source;
}

interface EditorProps { readonly provider: Provider; readonly listingId: string | undefined; readonly initialStep: EditorStep; readonly duplicated: boolean; /** Tells the screen a save is in flight, so the way back in the header waits (leaving mid-create would orphan the draft). */ readonly onBusyChange?: (busy: boolean) => void }

/**
 * R2 · the product sheet, step by step (Básico, Ideas, Fotos, Precio y versiones, Entrega, Contacto) and the summary with the card as
 * the guest sees it. Each step saves only its own fields (PATCH with If-Match = the loaded version); a 409 reloads the sheet and keeps
 * what was typed in the open step. A new product is created on Básico (POST with one Idempotency-Key per draft), because photos need it.
 */
function ProductEditor({ provider, listingId, initialStep, duplicated, onBusyChange }: EditorProps): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale();
  const client = useApiClient();
  const router = useRouter();
  const creating = !listingId;
  const sheetQuery = useListingSheet(client, provider.id, listingId, locale);
  const sheet = sheetQuery.data;
  const categories = useProductCategories(client, locale);
  const geo = useProviderGeo(client);
  const template = useWhatsappTemplate(client, creating ? undefined : provider.id);
  // W4-5: the provider's default per case and DOne's library, so the fallback shown is the one `/r` sends.
  const templates = useProviderMessageTemplates(client, creating ? undefined : provider.id);
  const create = useCreateProduct(client, provider.id, locale);
  const patch = usePatchListing(client, provider.id, listingId ?? "", locale);
  const publish = usePublishListing(client, provider.id, locale);
  const duplicate = useDuplicateListing(client, provider.id, locale);
  const [step, setStep] = useState<EditorStep>(creating ? "basic" : initialStep);
  const [draft, setDraft] = useState<SheetDraft>(EMPTY_DRAFT);
  const [problems, setProblems] = useState<readonly LocalProblem[]>([]);
  const loadedVersion = useRef<number | null>(null);
  // False once the editor is gone: a read that resolves afterwards must not save or navigate.
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const createKey = useRef(newIdempotencyKey());
  const duplicateKey = useRef(newIdempotencyKey());
  const queryClient = useQueryClient();
  // Ideas are those of the category the catalog holds: with a category change not yet saved in Básico, the backend still validates them against the saved one.
  const ideas = useGiftIdeas(client, (sheet?.category ?? draft.category) || undefined, locale);
  const [checkingIdeas, setCheckingIdeas] = useState(false);
  const [ideasFailed, setIdeasFailed] = useState(false);
  const [published, setPublished] = useState(false);
  // Steps with unsaved edits: leaving one from the step list keeps what was typed there when a newer version of the sheet arrives.
  const dirty = useRef(new Set<EditorStep>());
  const [showCopyNote, setShowCopyNote] = useState(duplicated);
  const [versionLost, setVersionLost] = useState(false);

  // The draft follows the server whenever a newer version arrives (first load, a save, a photo, a reload after 409); the open
  // step keeps what was typed so a conflict never throws work away.
  useEffect(() => {
    if (!sheet || loadedVersion.current === sheet.version) return;
    const first = loadedVersion.current === null;
    loadedVersion.current = sheet.version ?? null;
    setDraft((typed) => (first ? draftFromSheet(sheet) : keepSteps([step, ...dirty.current], draftFromSheet(sheet), typed)));
  }, [sheet, step]);
  // Ideas the category does not offer (left over from a previous category) are neither shown nor counted nor sent: the open Ideas step drops them.
  useEffect(() => {
    if (step !== "ideas" || !ideas.data) return;
    const allowed = ideas.data.map((idea) => idea.code);
    setDraft((current) => (current.giftIdeas.every((code) => allowed.includes(code)) ? current : { ...current, giftIdeas: ideasAllowed(current.giftIdeas, allowed) }));
  }, [step, ideas.data, draft.giftIdeas]);
  // A new product starts on the first product category, so «Categoría» never shows a value the draft does not hold.
  useEffect(() => {
    const first = categories.data?.items[0]?.code;
    if (creating && !draft.category && first) setDraft((current) => ({ ...current, category: first }));
  }, [categories.data, creating, draft.category]);

  const set = (change: Partial<SheetDraft>): void => { setIdeasFailed(false); dirty.current.add(step); setDraft((current) => ({ ...current, ...change })); if (problems.length) setProblems([]); };
  const open = (target: EditorStep): void => {
    setProblems([]); patch.reset(); publish.reset(); setVersionLost(false); setIdeasFailed(false);
    // The «Copia creada» note belongs to the arrival, not to the product: it goes with the first step change.
    setShowCopyNote(false);
    setStep(target);
    if (listingId) router.setParams({ paso: STEP_SLUG[target], copia: undefined });
  };
  const missing = stepsMissing(sheet?.missing);
  const busy = checkingIdeas || create.isPending || patch.isPending || publish.isPending || duplicate.isPending;
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  const reload = (): void => { patch.reset(); setIdeasFailed(false); void sheetQuery.refetch(); };
  const hasDestination = (sheet?.destinations ?? []).some((destination) => destination === "WHATSAPP" || destination === "PRODUCT_PAGE");

  const save = (current: StepKey): void => {
    if (busy) return;
    const found = stepProblems(current, draft, { creating, hasDestination });
    setProblems(found);
    if (found.length) return;
    if (creating) {
      create.mutate({ input: createBody(draft), idempotencyKey: createKey.current }, { onSuccess: (created) => router.replace(productHref(created.id, "ideas") as Href) });
      return;
    }
    // Without a version there is no If-Match: say so and offer to reload, never move on as if it had been saved.
    if (!sheet?.version) { setVersionLost(true); return; }
    const version = sheet.version;
    const send = (ideaCodes?: readonly string[]): void => {
      const body = patchBody(current, draft, sheet, { ideaCodes });
      if (!body) { open(nextStep(current)); return; }
      patch.mutate({ version, input: body }, { onSuccess: () => { dirty.current.delete(current); open(nextStep(current)); } });
    };
    // A category change must send the ideas the new category allows: read its list first and never guess (a failed read blocks the save).
    if (current === "basic" && draft.category !== sheet.category) {
      setCheckingIdeas(true); setIdeasFailed(false);
      fetchGiftIdeas(queryClient, client, draft.category, locale).then((items) => { if (!alive.current) return; setCheckingIdeas(false); send(items.map((idea) => idea.code)); }, () => { setCheckingIdeas(false); setIdeasFailed(true); });
      return;
    }
    send();
  };
  const reorder = (order: readonly string[]): void => { if (!sheet?.version) { setVersionLost(true); return; } patch.mutate({ version: sheet.version, input: { photoOrder: [...order] } }); };
  /** The order of the reorder that failed, and only while it is the failure: a finished one is never repeated. */
  const failedOrder = patch.isError ? patch.variables.input.photoOrder : undefined;
  const publishNow = (): void => { if (sheet && !busy) publish.mutate(sheet.id, { onSuccess: () => { setPublished(true); void sheetQuery.refetch(); } }); };
  const duplicateNow = (): void => {
    if (!sheet || busy) return;
    duplicate.mutate({ listingId: sheet.id, idempotencyKey: duplicateKey.current }, { onSuccess: (copy) => { duplicateKey.current = newIdempotencyKey(); router.push(productHref(copy.id, "photos", "&copia=1") as Href); } });
  };

  // A product of the own gift catalog (SNAPSHOT_V1) has no sheet yet: PATCH and photos answer 409/422, so there is nothing to edit.
  const noSheet = sheet?.incompleteReason === "OWN_CATALOG_NO_SHEET";
  const canPublish = Boolean(sheet && sheet.completeness === "COMPLETE" && !sheet.published);
  usePortalHeader(
    step === "summary" && sheet && !sheet.published ? { icon: "check", label: publish.isPending ? t("portal.product.actions.publishing") : t("portal.product.actions.publish"), busy: publish.isPending, disabled: !canPublish || busy, onPress: publishNow, testID: "product-publish" } : undefined,
    sheet && !noSheet ? [{ key: "duplicate", label: duplicate.isPending ? t("portal.product.actions.duplicating") : t("portal.product.actions.duplicate"), disabled: busy || sheet.completeness === "HIDDEN_BY_ADMIN", onPress: duplicateNow }, { key: "offers", label: t("portal.product.actions.backToOffers"), disabled: checkingIdeas, onPress: () => router.push(PORTAL_ROUTES.services as Href) }] : undefined
  );

  // Where the shell draws `ScreenActions` (its header from `ACTIONS_IN_HEADER`), «Atrás» sits beside them and covers nothing.
  // A hook: it is called before the early returns below, so every render calls the same hooks in the same order (Rules of Hooks).
  const backInHeader = useScreenActionsInHeader();

  if (!creating && sheetQuery.isPending) return <RowsSkeleton count={4} minHeight={96} />;
  if (!creating && sheetQuery.isError) {
    const status = sheetQuery.error instanceof ApiError ? sheetQuery.error.status : 0;
    if (status === STATUS_NOT_FOUND || status === STATUS_FORBIDDEN) {
      return <EmptyState illustration="noOffers" title={t(status === STATUS_NOT_FOUND ? "portal.product.errors.notFound" : "portal.product.errors.forbidden")} body={t("portal.product.intro")} action={<ActionButton variant="secondary" icon="back" label={t("portal.product.actions.backToOffers")} onPress={() => router.push(PORTAL_ROUTES.services as Href)} testID="product-back" />} />;
    }
    return <PortalErrorState error={sheetQuery.error} onRetry={() => { void sheetQuery.refetch(); }} />;
  }
  if (sheet && sheet.type !== "PRODUCT") return <Notice>{t("portal.product.errors.notProduct")}</Notice>;
  if (noSheet) {
    return (
      <View style={{ gap: spacing[4] }} testID="product-no-sheet">
        <Notice>{t("portal.product.notGift")}</Notice>
        <View style={{ alignSelf: "flex-start" }}><ActionButton variant="secondary" icon="back" label={t("portal.product.actions.backToOffers")} onPress={() => router.push(PORTAL_ROUTES.services as Href)} testID="product-back" /></View>
      </View>
    );
  }

  const stepIndex = ALL_STEPS.indexOf(step);
  const stepName = t(`portal.product.steps.${step}`);
  const announce = step === "summary" ? stepName : t("portal.product.steps.position", { n: stepIndex + 1, total: STEPS.length, name: stepName });
  const stepProps = { draft, set, problems, disabled: busy };
  const categoriesError = categories.isError ? <PortalErrorNotice error={categories.error} onRetry={() => { void categories.refetch(); }} /> : null;
  const fallback = inboundFallback("PROVIDER_INBOUND_PRODUCT", templates.data, template.data);
  const templateField = (
    <WhatsappTemplateField own={draft.ownTemplate} value={draft.template} disabled={busy}
      fallback={fallback.text} fallbackIsProvider={fallback.source !== "done"} fallbackLabel={fallbackLabel(fallback, t)}
      bases={templateBases("PROVIDER_INBOUND_PRODUCT", templates.data, t("providerMessages.defaultDone"))}
      sample={templateSample(draft, sheet, provider.name, locale)} keptLocales={keptLocales(sheet?.whatsappTemplate)}
      onOwn={(ownTemplate) => set({ ownTemplate })} onChange={(value) => set({ template: value })} />
  );

  const body = (() => {
    switch (step) {
      case "basic": return <BasicStep {...stepProps} creating={creating} categories={{ items: categories.data?.items, pending: categories.isPending, error: categoriesError }} cities={geo.data?.items} />;
      case "ideas": return <IdeasStep {...stepProps} categoryUnsaved={Boolean(sheet && draft.category !== sheet.category)} ideas={{ items: ideas.data, pending: ideas.isPending && Boolean(draft.category), error: ideas.isError ? <PortalErrorNotice error={ideas.error} onRetry={() => { void ideas.refetch(); }} /> : null }} />;
      case "photos": return sheet ? <PhotoUploader sheet={sheet} providerId={provider.id} locale={locale} reordering={patch.isPending} onReorder={reorder} /> : null;
      case "price": return <PriceStep {...stepProps} />;
      case "delivery": return <DeliveryStep {...stepProps} cities={geo.data?.items} citiesError={geo.isError ? <PortalErrorNotice error={geo.error} onRetry={() => { void geo.refetch(); }} /> : null} />;
      case "contact": return <ContactStep {...stepProps} saved={(sheet?.destinations ?? []).filter((destination) => destination === "WHATSAPP" || destination === "PRODUCT_PAGE").map((destination) => t(`portal.destinations.destination.${destination}`))} unreadable={whatsappFixable(sheet)} template={templateField} />;
      case "summary": return sheet ? <Summary sheet={sheet} provider={provider} published={published} onOpen={open} templates={templates.data} business={template.data} /> : null;
    }
  })();

  const back = previousStep(step);
  const backButton = !creating && back ? <ActionButton icon="back" variant="secondary" label={t("portal.product.actions.back")} disabled={busy} onPress={() => open(back)} testID="step-back" /> : null;
  return (
    <View style={{ gap: spacing[5] }}>
      {showCopyNote ? <SuccessNote message={t("portal.product.summary.duplicated")} /> : null}
      <StepList step={step} missing={missing} created={!creating} locked={busy} onOpen={open} />
      {sheet ? <View style={[styles.row, { gap: spacing[2] }]}><CompletenessChip state={sheet.completeness} /><Text style={styles.muted}>{sheet.title}</Text></View> : null}
      <Section title={announce}>
        <StepTransition step={stepIndex + 1} announce={announce}>
          <View style={{ gap: spacing[4] }}>{body}</View>
        </StepTransition>
        {step === "summary" ? (
          <SheetErrorNotice error={publish.error ?? duplicate.error} onReload={reload} onRetry={publish.error ? publishNow : duplicateNow} onMissing={(codes) => <MissingList missing={codes} onOpen={open} title={false} />} />
        ) : (
          <>
            {versionLost ? <Notice kind="error"><View style={{ gap: spacing[2] }} testID="sheet-no-version"><Text style={styles.body}>{t("portal.product.errors.noVersion")}</Text><ActionButton icon="refresh" variant="secondary" label={t("portal.product.actions.reload")} onPress={() => { setVersionLost(false); reload(); }} testID="sheet-reload" /></View></Notice> : null}
            {ideasFailed ? <Notice kind="error"><View style={{ gap: spacing[2] }} testID="ideas-load-error"><Text style={styles.body}>{t("portal.product.errors.ideasLoad")}</Text><ActionButton icon="refresh" variant="secondary" label={t("portal.errors.retry")} onPress={() => save("basic")} testID="ideas-load-retry" /></View></Notice> : null}
            {/* V63 · on a phone the fixed bar holds ONE button: with «Atrás» stacked under it, the bar and the tab bar covered all but two lines of
                the step at 375×667 and with large text. There «Atrás» reads at the end of the step, in the flow; in the wide header it stays beside
                «Guardar y seguir». Leaving a new sheet is the header's way back to Ofertas. */}
            {backButton && !backInHeader ? <View style={{ alignItems: "flex-start" }}>{backButton}</View> : null}
            <SheetErrorNotice error={create.error ?? patch.error ?? duplicate.error} onReload={reload} onRetry={() => { if (duplicate.error && !create.error && !patch.error) duplicateNow(); else if (step !== "photos") save(step); else if (failedOrder) reorder(failedOrder); }} />
            <ScreenActions label={t("common.actions")} ground="surface">
              {step === "photos" ? (
                <ActionButton icon="arrow" label={t("portal.product.actions.next")} disabled={busy} onPress={() => open(nextStep(step))} testID="step-next" />
              ) : (
                <ActionButton icon="arrow" label={creating ? (create.isPending ? t("portal.product.actions.creating") : t("portal.product.actions.create")) : patch.isPending ? t("portal.product.actions.saving") : t("portal.product.actions.next")} busy={create.isPending || patch.isPending} disabled={busy} onPress={() => save(step)} testID="step-next" />
              )}
              {backInHeader ? backButton : null}
            </ScreenActions>
          </>
        )}
      </Section>
    </View>
  );
}

const MIN_USABLE_MS = 10_000;
/** A ctx the server issued less than this ago is trusted whatever the device clock says: the clock of the device only judges older ones (a clock ahead made every fresh ctx look expired). */
const JUST_ISSUED_MS = 60_000;
const justIssued = (updatedAt: number): boolean => Date.now() - updatedAt < JUST_ISSUED_MS;
const usable = (grant: LeadContext | undefined, updatedAt: number): grant is LeadContext => Boolean(grant) && (Date.parse(grant?.expiresAt ?? "") - Date.now() > MIN_USABLE_MS || justIssued(updatedAt));

/**
 * R6b (M-2) · the buttons of the preview open the real destination with the preview's ctx: the portal asks for it (POST lead-context, PREVIEW for this listing)
 * and keeps it fresh until the screen closes. A press always opens synchronously (an `await` before `Linking.openURL` loses the user gesture and the popup blocker
 * stops the tab): the buttons are enabled only with a ctx that is valid and outside the renewal margin («ready»). Inside the margin they wait («preparing», disabled)
 * while the ctx is renewed once; if that renewal fails but the ctx is still valid they stay enabled with it. If the renewal answers a ctx that is still inside the margin
 * the device clock is off (the server just issued it): it is trusted and no second POST is made here; the hook's own interval renews it at most once every 30 s.
 * Without a valid ctx nothing opens (a click without it would be a normal visitor's, and bill), and a press on a ctx that went stale says so. Only when the card has a button.
 */
function usePreviewLinks(sheet: ProductSheet, providerId: string): PreviewLinks | undefined {
  const client = useApiClient();
  const hasButtons = (sheet.destinations ?? []).some((destination) => destination === "PRODUCT_PAGE" || destination === "WHATSAPP");
  const grant = useLeadContext(client, providerId, { relation: "PREVIEW", listingId: sheet.id }, hasButtons);
  const [renewTried, setRenewTried] = useState(false);
  const [stalePress, setStalePress] = useState(false);
  const valid = usable(grant.data, grant.dataUpdatedAt);
  const inMargin = valid && msUntilLeadContextRenewal(grant.data) === 0;
  const refetch = grant.refetch;
  // One renewal per time the ctx enters the margin; a ctx outside it re-arms. Never a loop of POSTs, whatever the device clock says.
  useEffect(() => {
    if (!inMargin && valid && msUntilLeadContextRenewal(grant.data) > 0) setRenewTried(false);
    if (inMargin && !renewTried && !grant.isFetching && !grant.isError) { setRenewTried(true); void refetch(); }
  }, [inMargin, valid, renewTried, grant.data, grant.isFetching, grant.isError, refetch]);
  useEffect(() => { setStalePress(false); }, [grant.dataUpdatedAt]);
  if (!hasButtons) return undefined;
  const waiting = inMargin && (!renewTried || grant.isFetching) && !grant.isError;
  const status: PreviewLinks["status"] = stalePress ? "unavailable"
    : valid ? (waiting ? "preparing" : "ready")
      : grant.isFetching || (!grant.isError && !grant.data) ? "preparing" : "unavailable";
  const onOpen = (destination: PreviewDestination): void => {
    if (!usable(grant.data, grant.dataUpdatedAt)) { setStalePress(true); void refetch(); return; }
    Linking.openURL(portalRedirectUrl(sheet.id, { relation: "PREVIEW", ctx: grant.data.ctx, destination })).catch(() => setStalePress(true));
  };
  return { status, onOpen, onRetry: () => { setStalePress(false); void refetch(); } };
}

/** Resumen: the card as the guest sees it, the state, and what is still missing, each item a link to its step. */
function Summary({ sheet, provider, published, onOpen, templates, business }: { readonly sheet: ProductSheet; readonly provider: Provider; readonly published: boolean; readonly onOpen: (step: EditorStep) => void; readonly templates: MessageTemplateList | undefined; readonly business: WhatsappTemplateView | undefined }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const locale = useLocale() as AppLocale;
  const geo = useProviderGeo(client);
  const missing = sheet.missing ?? [];
  const links = usePreviewLinks(sheet, provider.id);
  const message = previewMessage(sheet, inboundFallback("PROVIDER_INBOUND_PRODUCT", templates, business), provider.name, locale, t);
  return (
    <View style={{ gap: spacing[4] }}>
      <Text style={styles.body}>{t("portal.product.summary.intro")}</Text>
      {/* W4-8: the card's WhatsApp button does not open the chat for a customer while the stored number cannot be read. Same rule as the row
          in Ofertas (`whatsappFixable`): also while an administrator hides the product, since showing it again would bring back a broken button. */}
      {whatsappFixable(sheet) ? <WhatsappUnreadableNotice onFix={() => onOpen("contact")} testID="summary-whatsapp-unreadable" /> : null}
      <PreviewCard sheet={sheet} providerName={provider.name} cities={geo.data?.items} {...(links ? { links } : {})} {...(message ? { message } : {})} />
      {sheet.completeness === "HIDDEN_BY_ADMIN" ? <Notice kind="error">{sheet.adminHiddenReason ? t("portal.product.summary.hidden", { reason: sheet.adminHiddenReason }) : t("portal.product.summary.hiddenNoReason")}</Notice> : null}
      {published ? <SuccessNote message={t("portal.product.summary.published")} detail={t("portal.product.summary.publishedDetail")} />
        : sheet.published && sheet.completeness === "COMPLETE" ? <Text style={styles.muted} testID="summary-published">{t("portal.product.summary.isPublished")}</Text>
        : sheet.completeness === "COMPLETE" ? <Text style={styles.body} testID="summary-ready">{t("portal.product.summary.ready")}</Text> : null}
      <MissingList missing={missing} onOpen={onOpen} />
    </View>
  );
}

/** The product sheet is a drill-down of Ofertas: the standard way back sits above the title. */
function useOffersBack(busy: boolean): ScreenBack {
  const t = useT();
  const router = useRouter();
  return { label: t("portal.dest.offers"), accessibilityLabel: t("portal.product.actions.backToOffers"), disabled: busy, onPress: () => router.dismissTo(PORTAL_ROUTES.services as Href) };
}

export function NewProductScreen(): ReactNode {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const back = useOffersBack(busy);
  return <PortalScreen title={t("portal.product.newTitle")} intro={t("portal.product.intro")} back={back} current="products">{(provider) => <ProductEditor provider={provider} listingId={undefined} initialStep="basic" duplicated={false} onBusyChange={setBusy} />}</PortalScreen>;
}

export function ProductEditorScreen(): ReactNode {
  const t = useT();
  const params = useLocalSearchParams<{ lid?: string; paso?: string; copia?: string }>();
  const listingId = typeof params.lid === "string" ? params.lid : undefined;
  const [busy, setBusy] = useState(false);
  const back = useOffersBack(busy);
  return (
    <PortalScreen title={t("portal.product.editTitle")} intro={t("portal.product.intro")} back={back} current="products">
      {(provider) => listingId ? <ProductEditor key={listingId} provider={provider} listingId={listingId} initialStep={stepFromSlug(params.paso, "summary")} duplicated={params.copia === "1"} onBusyChange={setBusy} /> : null}
    </PortalScreen>
  );
}
