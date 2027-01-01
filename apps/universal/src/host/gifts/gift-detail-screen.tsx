import { useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View, type TextInput } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { fonts, useColors } from "@rsvp/ui";
import { useQueryClient } from "@tanstack/react-query";
import { effectivePrice, isGiftListMissing, isGiftUnavailable, isGiftVersionConflict, isSavedCopy, giftListKey, loadFailed, quantityFloor, reservedUnits, useGiftCatalogProduct, useGiftList, useUpdateGiftItem, type Celebration, type GiftItem, type GiftItemPatch } from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { ConnectionNeeded } from "../connection-needed";
import { CelebrationScreen, useScreenHeader, type ScreenProps } from "../gate";
import { RetryNotice } from "../guests/parts";
import { useUnsavedChangesGuard } from "../leave-guard";
import { HOST_ROUTES, withCelebration } from "../routes";
import { ActionButton, EmptyState, Field, Loading, Notice, useStyles } from "../ui";
import { GiftErrorNotice } from "./gift-errors";
import { leaveGiftNotice } from "./gift-notice";
import { GiftOrder } from "./gift-order";
import { GroupSwitch, QuantityStepper, VersionChoice } from "./gift-options";
import { GiftThumbnail, useOwnGiftPhotos } from "./gift-photo";
import { NOTE_MAX, formatBs } from "./money";
import { OwnGiftDetails, OwnGiftName, useOwnGiftFields, useOwnGiftProblem } from "./own-gift-fields";
import { draftOf, priceCurrencyOf, ownGiftPatch, ownGiftProblems, rebase } from "./own-gift";
import { RemoveGiftDialog } from "./remove-gift";

/** What the host may change of a partner product: the title and the price are the catalog's. */
interface PartnerDraft { readonly quantity: number; readonly group: boolean; readonly note: string; readonly variantCode: string | null }
const partnerDraftOf = (item: GiftItem): PartnerDraft => ({ quantity: Math.max(1, item.quantity ?? 1), group: item.groupGiftEnabled === true, note: item.description ?? "", variantCode: item.variantCode ?? null });
function partnerPatch(before: PartnerDraft, after: PartnerDraft, version: number): GiftItemPatch | null {
  const patch: Omit<GiftItemPatch, "version"> = {
    ...(after.quantity !== before.quantity ? { quantity: after.quantity } : {}), ...(after.group !== before.group ? { groupGiftEnabled: after.group } : {}),
    ...(after.note.trim() !== before.note.trim() ? { description: after.note.trim() || null } : {}), ...(after.variantCode !== before.variantCode ? { variantCode: after.variantCode } : {})
  };
  return Object.keys(patch).length === 0 ? null : { ...patch, version };
}

/**
 * Saving one gift. The draft starts from the gift as it was opened and only what the host changed is sent, with the version now on the list. If somebody
 * saved first (409) the gift is read again, the host's text stays, and they decide whether to save it over the new one.
 */
function useSaveGift(celebrationId: string, item: GiftItem): { readonly save: (patch: GiftItemPatch | null, done: (saved: GiftItem) => void) => void; readonly update: ReturnType<typeof useUpdateGiftItem>; readonly saved: boolean; readonly clear: () => void } {
  const client = useApiClient();
  const update = useUpdateGiftItem(client, celebrationId);
  const flight = useSingleFlightGate();
  const [saved, setSaved] = useState(false);
  return {
    update, saved,
    clear: () => { setSaved(false); if (update.isError) update.reset(); },
    save: (patch, done) => {
      if (!patch || !flight.begin()) return;
      setSaved(false);
      update.mutate({ giftItemId: item.id, patch }, { onSuccess: (gift) => { setSaved(true); done(gift); }, onSettled: flight.end });
    }
  };
}

/** The draft of a gift that follows it: see `rebase`. `before` is what the server holds, so what is sent is only the difference. */
function useDraft<T extends object>(item: GiftItem, read: (item: GiftItem) => T): { readonly before: T; readonly draft: T; readonly setDraft: (next: (current: T) => T) => void; readonly reset: (item: GiftItem) => void } {
  const [state, setState] = useState(() => { const fresh = read(item); return { version: item.version, before: fresh, draft: fresh }; });
  if (state.version < item.version) { const fresh = read(item); setState({ version: item.version, before: fresh, draft: rebase(state.before, state.draft, fresh) }); }
  return {
    before: state.before, draft: state.draft,
    setDraft: (next) => setState((current) => ({ ...current, draft: next(current.draft) })),
    reset: (saved) => { const fresh = read(saved); setState({ version: saved.version, before: fresh, draft: fresh }); }
  };
}

/**
 * What came of «Guardar». It goes in the header's status line, beside the button and always in sight: at the end of the form it was off the screen, so a save that
 * failed looked like one that worked. Null when there is nothing to say, so the bar takes no room.
 */
function saveOutcome(saved: boolean, error: unknown, problem: string | null): ReactNode {
  return saved || error || problem ? <SaveOutcome saved={saved} error={error} problem={problem} /> : null;
}
function SaveOutcome({ saved, error, problem }: { readonly saved: boolean; readonly error: unknown; readonly problem: string | null }): ReactNode {
  const styles = useStyles();
  const t = useT();
  if (problem) return <Notice kind="error"><Text style={styles.body} testID="gift-problem">{problem}</Text></Notice>;
  if (saved) return <Notice kind="success"><Text style={styles.body} testID="gift-saved">{t("gifts.host.free.item.saved")}</Text></Notice>;
  if (isGiftVersionConflict(error)) return <Notice kind="error"><Text style={styles.body} testID="gift-conflict">{t("gifts.host.free.item.conflict")}</Text></Notice>;
  const floor = quantityFloor(error);
  if (floor !== undefined) return <Notice kind="error">{t("gifts.host.free.options.floor", { count: floor })}</Notice>;
  return <GiftErrorNotice typed error={error} />;
}

function SaveAction({ busy, disabled, onPress }: { readonly busy: boolean; readonly disabled: boolean; readonly onPress: () => void }): ReactNode {
  const t = useT();
  return <ActionButton icon="check" label={t("gifts.host.free.item.save")} busy={busy} disabled={disabled} onPress={onPress} testID="gift-save" />;
}

const isHeld = (item: GiftItem): boolean => reservedUnits(item) > 0 || (item.participants ?? 0) > 0 || item.status === "PENDING_REVIEW" || item.status === "COMMITTED";

function OwnGiftEditor({ celebration, item, photoUrl }: { readonly celebration: Celebration; readonly item: GiftItem; readonly photoUrl: string | undefined }): ReactNode {
  const { save, update, saved, clear } = useSaveGift(celebration.id, item);
  const { before, draft, setDraft, reset } = useDraft(item, draftOf);
  const [photoBusy, setPhotoBusy] = useState(false);
  // A priced gift keeps its own currency, also after the celebration changed to another one.
  const currency = priceCurrencyOf(item, celebration.currency);
  const patch = ownGiftPatch(before, draft, item.version, currency);
  const problems = ownGiftProblems(draft, currency);
  const { fields, focusFirst } = useOwnGiftFields();
  const [tried, setTried] = useState(false);
  const wrong = useOwnGiftProblem(problems, currency);
  useUnsavedChangesGuard(patch !== null);
  const change = (next: Parameters<typeof setDraft>[0]): void => { clear(); setTried(false); setDraft(next); };
  const submit = (): void => {
    if (wrong) { clear(); setTried(true); focusFirst(problems); return; }
    if (!photoBusy) save(patch, reset);
  };
  useScreenHeader({ actions: <SaveAction busy={update.isPending} disabled={!patch || photoBusy} onPress={submit} />, status: saveOutcome(saved, update.error, tried ? wrong : null) });
  return (
    <View style={{ gap: spacing[5] }}>
      <OwnGiftName draft={draft} problems={problems} onChange={(next) => change(() => next)} onSubmit={submit} disabled={update.isPending} editing fields={fields} />
      <OwnGiftDetails celebration={celebration} currency={currency} draft={draft} problems={problems} photoUrl={photoUrl} minQuantity={Math.max(1, reservedUnits(item))} groupInUse={isHeld(item)} onChange={change} onPhotoBusy={setPhotoBusy} disabled={update.isPending} fields={fields} />
    </View>
  );
}

function PartnerGiftEditor({ celebration, item }: { readonly celebration: Celebration; readonly item: GiftItem }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const { save, update, saved, clear } = useSaveGift(celebration.id, item);
  const { before, draft, setDraft, reset } = useDraft(item, partnerDraftOf);
  const product = useGiftCatalogProduct(client, item.productListingId, locale);
  const patch = partnerPatch(before, draft, item.version);
  const tooLong = draft.note.trim().length > NOTE_MAX;
  useUnsavedChangesGuard(patch !== null);
  const change = (part: Partial<PartnerDraft>): void => { clear(); setDraft((current) => ({ ...current, ...part })); };
  const note = useRef<TextInput>(null);
  const [tried, setTried] = useState(false);
  const submit = (): void => {
    setTried(tooLong);
    if (tooLong) { clear(); note.current?.focus(); return; }
    save(patch, reset);
  };
  useScreenHeader({ actions: <SaveAction busy={update.isPending} disabled={!patch} onPress={submit} />, status: saveOutcome(saved, update.error, tried && tooLong ? t("gifts.host.free.own.noteTooLong", { max: NOTE_MAX }) : null) });
  return (
    <View style={{ gap: spacing[5] }}>
      <Text style={styles.muted}>{t("gifts.host.free.item.fromPartner")}</Text>
      {(product.data?.variants.length ?? 0) > 0 && product.data ? <VersionChoice product={product.data} value={draft.variantCode} onChange={(variantCode) => change({ variantCode })} disabled={update.isPending} /> : null}
      {product.isError && item.variantCode ? <Text style={styles.muted}>{t("gifts.host.free.item.versionsFailed")}</Text> : null}
      <QuantityStepper value={draft.quantity} min={Math.max(1, reservedUnits(item))} onChange={(quantity) => change({ quantity })} disabled={update.isPending} />
      <GroupSwitch value={draft.group} inUse={isHeld(item)} onChange={(group) => change({ group })} disabled={update.isPending} />
      <Field inputRef={note} label={t("gifts.host.free.own.note")} help={t("gifts.host.free.own.noteHelp")} value={draft.note} onChange={(note) => change({ note })} multiline editable={!update.isPending} {...(tooLong ? { error: t("gifts.host.free.own.noteTooLong", { max: NOTE_MAX }) } : {})} testID="own-note" />
    </View>
  );
}

function GiftDetail({ celebration, giftId, onNavigate }: { readonly celebration: Celebration; readonly giftId: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const list = useGiftList(client, celebration.id);
  const [removing, setRemoving] = useState<GiftItem | null>(null);
  const [moving, setMoving] = useState(false);
  const [removed, setRemoved] = useState(false);
  const item = list.data?.items.find((entry) => entry.id === giftId);
  const photos = useOwnGiftPhotos(celebration.id, [item?.photoAssetId]);
  const back = (): void => onNavigate(withCelebration(HOST_ROUTES.gifts, celebration.id));
  // The form is gone before the screen goes back: what was typed about a removed gift is not «sin guardar».
  useEffect(() => { if (removed) back(); }, [removed]);
  // The phone's copy leaves out what this form edits (the note, the link, the photo): it opens only on what the server says.
  const onCopy = isSavedCopy(useQueryClient(), giftListKey(celebration.id));
  if (list.isPending || removed || (onCopy && list.isFetching && !list.isError)) return <Loading kind="form" />;
  if (onCopy && !loadFailed(list)) return <ConnectionNeeded error={list.error} onRetry={() => { void list.refetch(); }} />;
  if (list.isError && !list.data && !isGiftListMissing(list.error)) return <RetryNotice error={list.error} onRetry={() => { void list.refetch(); }} />;
  if (!item || !list.data) {
    return <EmptyState illustration="noGifts" title={t("gifts.host.free.item.gone")} body={t("gifts.host.free.item.goneBody")} action={<ActionButton icon="back" label={t("gifts.host.free.item.back")} onPress={back} testID="gift-gone-back" />} />;
  }
  const price = effectivePrice(item);
  const editable = item.status !== "REJECTED";
  return (
    <View style={{ gap: spacing[6], maxWidth: 720 }} testID="gift-detail">
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[4] }}>
        <GiftThumbnail item={item} own={item.photoAssetId ? photos.get(item.photoAssetId) : undefined} size={88} />
        <View style={{ flex: 1, minWidth: 0, gap: spacing[1] }}>
          <Text accessibilityRole="header" aria-level={2} style={styles.subtitle} testID="gift-title">{item.title}</Text>
          <Text style={{ color: price ? palette.text : palette.textMuted, fontSize: 18, lineHeight: 24, fontFamily: fonts.display, fontVariant: ["tabular-nums"] }} testID="gift-price">{price ? formatBs(price.amountMinor, locale, price.currency) : t("gifts.host.free.item.noPrice")}</Text>
          <Text style={styles.muted}>{t(`gifts.host.status.${item.availability === "UNAVAILABLE" ? "UNAVAILABLE" : item.status}`)}</Text>
        </View>
      </View>
      {/* Moving and removing come before the form: the host finds them without scrolling through it. */}
      <View style={styles.row}>
        {!isGiftUnavailable(item) && list.data.items.filter((entry) => !isGiftUnavailable(entry)).length > 1 ? <ActionButton icon={moving ? "close" : "rows"} variant="secondary" label={t(moving ? "gifts.host.free.item.moveDone" : "gifts.host.free.item.move")} onPress={() => setMoving((open) => !open)} testID="gift-move" /> : null}
        <ActionButton icon="trash" variant="danger" label={t("gifts.host.free.item.removeShort")} accessibilityLabel={t("gifts.host.free.item.remove")} onPress={() => setRemoving(item)} testID="gift-remove" />
      </View>
      {moving ? <GiftOrder celebrationId={celebration.id} list={list.data} giftId={item.id} /> : null}
      {/* The key keeps one draft per gift; a refreshed list never replaces what the host is typing. */}
      {editable ? (item.source === "CATALOGED" ? <PartnerGiftEditor key={item.id} celebration={celebration} item={item} /> : <OwnGiftEditor key={item.id} celebration={celebration} item={item} photoUrl={item.photoAssetId ? photos.get(item.photoAssetId) : undefined} />) : null}
      <RemoveGiftDialog celebrationId={celebration.id} target={removing} onClose={() => setRemoving(null)} onRemoved={(gone) => { setRemoving(null); leaveGiftNotice(celebration.id, gone.title); setRemoved(true); }} />
    </View>
  );
}

/** /regalos/{id} · one gift of the host's list (D-11): edit it, move it and take it off. */
export function GiftDetailScreen({ giftId, ...props }: ScreenProps & { readonly giftId: string | undefined }): ReactNode {
  const t = useT();
  return (
    <CelebrationScreen {...props} back={{ label: t("gifts.host.free.item.backLabel"), accessibilityLabel: t("gifts.host.free.item.back"), onPress: () => props.onNavigate(withCelebration(HOST_ROUTES.gifts, props.celebrationId)) }} current="gifts" editable title={t("gifts.host.free.item.title")}>
      {({ celebration }) => <GiftDetail celebration={celebration} giftId={giftId ?? ""} onNavigate={props.onNavigate} />}
    </CelebrationScreen>
  );
}
