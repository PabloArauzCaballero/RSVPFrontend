import { Chip, PressFeedback, SwitchRow, fonts, useColors } from "@rsvp/ui";
import { useQueryClient } from "@tanstack/react-query";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { createBodyKeys, effectivePrice, isGiftListMissing, isGiftUnavailable, isSavedCopy, giftListKey, loadFailed, isProductGone, unavailableReasonOf, isReservationNotActive, newIdempotencyKey, useApproveExternalGift, useCancelGiftReservation, useAddGiftBatch, useGiftList, useHostReservations, useRejectExternalGift, useGiftPhotos, useGiftSettings, useUpdateGiftSettings, type GiftItem, type GiftReservation } from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { CelebrationScreen, useScreenHeader, type ScreenProps } from "../gate";
import { HOST_ROUTES, giftDetailPath, withCelebration } from "../routes";
import { GiftErrorNotice } from "./gift-errors";
import { ClosurePanel } from "./closure-panel";
import { ReplacementsPanel, ReplacementsToggle, type SwapMutation } from "./replacements-panel";
import { ActionButton, ConfirmDialog, EmptyState, ErrorNotice, Loading, Notice, useCompact, useStyles } from "../ui";
import { Row, RowList } from "./offer-row";
import { RetryNotice } from "../guests/parts";
import { useSingleFlightGate } from "../../platform/single-flight";
import { useStableActions } from "../../platform/use-stable-actions";
import { WindowedRows } from "../../platform/windowed-rows";
import { BalanceCard } from "./balance-card";
import { DeliveryCard } from "./delivery-card";
import { useRemovedGift } from "./gift-notice";
import { GiftThumbnail, useOwnGiftPhotos } from "./gift-photo";
import { formatBs } from "./money";
import { RemoveGiftDialog } from "./remove-gift";

/** The usual height of a row, for the stretches of a long list that are not drawn yet. */
const ROW_HEIGHT = 96;
type ChipTone = "yes" | "maybe" | "wait" | "no";
type ShownStatus = GiftItem["status"] | "UNAVAILABLE";
const STATUS_TONE: Readonly<Record<ShownStatus, ChipTone>> = { AVAILABLE: "wait", PROPOSED: "maybe", PENDING_REVIEW: "maybe", COMMITTED: "yes", REJECTED: "no", UNAVAILABLE: "no" };
/** R7 · the chip says «No disponible» from `availability` (gift-list 1.14.0), never from `status`, which keeps the value the gift had. */
const shownStatus = (item: GiftItem): ShownStatus => (isGiftUnavailable(item) ? "UNAVAILABLE" : item.status);

function requesterName(reservation: GiftReservation | undefined): string | undefined {
  return reservation?.requesterHidden ? undefined : reservation?.guestDisplayName?.trim();
}

/** R7 · the celebration facts the replacements read needs and what the screen does with the outcome of the panel. */
interface SwapContext { readonly celebrationId: string; readonly eventType: string; readonly content: Readonly<Record<string, unknown>>; readonly onSwapped: (oldTitle: string, newTitle: string) => void; readonly onStore: () => void; readonly onGone: () => void; readonly add: SwapMutation; readonly owner: string | null; readonly onOwner: (itemId: string) => void }

/** What the rows ask of the screen. The same functions for the life of the screen (`useStableActions`), so a row is drawn again only when its gift changes. */
interface RowActions {
  readonly approve: (id: string) => void;
  readonly reject: (item: GiftItem) => void;
  /** D-3 · the committed reservation that holds the gift, which the host can release. */
  readonly release: (item: GiftItem, reservation: GiftReservation) => void;
  /** D-11 · opens the gift: edit, remove and order it. */
  readonly open: (id: string) => void;
  /** While the gift is «No disponible»: the shortcut to take it off the list without opening it. */
  readonly remove: (item: GiftItem) => void;
}

/** C29 · One gift with its cover, origin, price, reservation status and actions. */
const GiftRow = memo(function GiftRow({ item, first, currencyLocale, reservedBy, actions, approving, rejecting, locked, reservation, releasing, ownPhoto, photo, swap }: { readonly item: GiftItem; readonly first: boolean; readonly currencyLocale: ReturnType<typeof useLocale>; readonly reservedBy: string | undefined; readonly actions: RowActions; readonly approving: boolean; readonly rejecting: boolean; readonly locked: boolean; /** D-3 · present when the gift is held by a committed reservation the host can release. */ readonly reservation: GiftReservation | undefined; readonly releasing: boolean; readonly ownPhoto: string | undefined; /** AN-4 · the catalog's photo, read for the whole list at once. */ readonly photo: string | null | undefined; /** R7 · what the replacements panel of an unavailable gift needs from the screen. */ readonly swap: SwapContext | undefined }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  const t = useT();
  const { width } = useWindowDimensions();
  const narrow = width < 520;
  // At 200 % of zoom the words need the width more than the picture does (0 is a window not measured yet).
  const tight = width !== 0 && width < 240;
  const origin = item.source === "CATALOGED" ? t("gifts.host.list.fromPartner") : item.externalUrl ? t("gifts.host.list.external") : t("gifts.host.free.item.own");
  const amount = effectivePrice(item);
  const price = amount ? formatBs(amount.amountMinor, currencyLocale, amount.currency) : t("gifts.host.free.item.noPrice");
  const unavailable = isGiftUnavailable(item);
  const status = shownStatus(item);
  const reason = unavailable ? unavailableReasonOf(item) ?? "unknown" : null;
  // 1.21.0 · a gift somebody holds keeps its reservation when its product leaves: `availability` stays AVAILABLE, `productUnavailable` says it. Not the «No disponible» section: the reservation is alive.
  const soldOut = isProductGone(item) && !unavailable;
  const soldOutReason = soldOut ? unavailableReasonOf({ unavailableReason: item.productUnavailableReason }) : null;
  const [replacementsOpen, setReplacementsOpen] = useState(false);
  // After a swap the panel closes and its buttons leave: focus goes back to the control that opened it, not to the page.
  const toggleRef = useRef<View>(null);
  const refocus = useRef(false);
  useEffect(() => { if (!replacementsOpen && refocus.current) { refocus.current = false; (toggleRef.current as unknown as { focus?: () => void } | null)?.focus?.(); } }, [replacementsOpen]);
  return (
    <Row first={first} testID={`gift-${item.id}`}>
      <PressFeedback accessibilityRole="link" onPress={() => actions.open(item.id)} hoverTint testID={`open-gift-${item.id}`} style={{ borderRadius: radius.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[4] }}>
        {tight ? null : <GiftThumbnail item={item} own={ownPhoto} known={{ photo }} />}
        <View style={{ flex: 1, minWidth: 0, gap: spacing[1] }}>
          <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.muted} numberOfLines={1}>{origin}{narrow ? ` · ${price}` : ""}</Text>
          {(item.quantity ?? 1) > 1 ? <Text style={styles.muted} testID={`gift-quantity-${item.id}`}>{t("gifts.host.free.list.quantity", { count: item.quantity ?? 1 })}</Text> : null}
          {item.groupGiftEnabled ? <Text style={styles.muted} testID={`gift-group-${item.id}`}>{t("gifts.host.free.list.group")}</Text> : null}
          {reason ? <Text style={styles.body} testID={`gift-unavailable-reason-${item.id}`}>{t(`gifts.host.replacements.reason.${reason}`)}</Text> : null}
          {unavailable ? <Text style={styles.muted} testID={`gift-unavailable-${item.id}`}>{t("gifts.host.list.unavailableNote")}</Text> : null}
          {reservedBy ? <Text style={styles.muted} testID={`gift-by-${item.id}`}>{t("gifts.host.list.reservedBy", { name: reservedBy })}</Text> : null}
          {narrow ? <View testID={`gift-status-${item.id}`} style={{ alignSelf: "flex-start", paddingTop: spacing[1] }}><Chip tone={STATUS_TONE[status]}>{t(`gifts.host.status.${status}`)}</Chip></View> : null}
        </View>
        {narrow ? null : (
          <View style={{ alignItems: "flex-end", gap: spacing[2] }}>
            <Text style={{ color: amount ? palette.text : palette.textMuted, fontSize: 20, lineHeight: 24, fontWeight: "500", letterSpacing: -0.3, fontFamily: fonts.display, fontVariant: ["tabular-nums"] }}>{price}</Text>
            <View testID={`gift-status-${item.id}`}><Chip tone={STATUS_TONE[status]}>{t(`gifts.host.status.${status}`)}</Chip></View>
          </View>
        )}
        </View>
      </PressFeedback>
      {soldOut ? (
        <View testID={`gift-soldout-${item.id}`} style={{ paddingTop: spacing[1] }}>
          <Notice kind="info">
            <Text style={styles.itemTitle}>{t(soldOutReason === null || soldOutReason === "OUT_OF_STOCK" || soldOutReason === "VARIANT_OUT_OF_STOCK" ? "gifts.host.soldOut.title" : "gifts.host.soldOut.titleOther")}</Text>
            <Text style={styles.body} testID={`gift-soldout-reason-${item.id}`}>{t(`gifts.host.replacements.reason.${soldOutReason ?? "unknown"}`)}</Text>
            <Text style={styles.body}>{t("gifts.host.soldOut.body")}</Text>
          </Notice>
        </View>
      ) : null}
      {unavailable && swap ? (
        <View style={{ paddingLeft: narrow ? 0 : 48 + spacing[4], gap: spacing[2] }}>
          <ReplacementsToggle toggleRef={toggleRef} item={item} open={replacementsOpen} onToggle={() => setReplacementsOpen((open) => !open)} />
          {replacementsOpen ? <ReplacementsPanel item={item} {...swap} onSwapped={(oldTitle, newTitle) => { refocus.current = true; setReplacementsOpen(false); swap.onSwapped(oldTitle, newTitle); }} /> : null}
        </View>
      ) : null}
      {unavailable ? (
        <View style={[styles.row, { paddingLeft: narrow ? 0 : 48 + spacing[4], paddingTop: spacing[2] }]}>
          <ActionButton icon="close" variant="secondary" label={t("gifts.host.free.item.remove")} accessibilityLabel={`${t("gifts.host.free.item.remove")}: «${item.title}»`} disabled={locked} onPress={() => actions.remove(item)} testID={`remove-gift-${item.id}`} />
        </View>
      ) : null}
      {item.status === "PROPOSED" ? (
        <View style={[styles.row, { paddingLeft: narrow ? 0 : 48 + spacing[4], paddingTop: spacing[2] }]}>
          <ActionButton variant="secondary" label={approving ? t("gifts.host.approvingProposal") : t("gifts.host.approveProposal")} busy={approving} disabled={locked} onPress={() => actions.approve(item.id)} testID={`approve-proposal-${item.id}`} />
          <ActionButton icon="close" variant="secondary" label={rejecting ? t("gifts.host.rejectingProposal") : t("gifts.host.rejectProposal")} busy={rejecting} disabled={locked} onPress={() => actions.reject(item)} testID={`reject-proposal-${item.id}`} />
        </View>
      ) : null}
      {reservation ? (
        <View style={[styles.row, { paddingLeft: narrow ? 0 : 48 + spacing[4], paddingTop: spacing[2] }]}>
          <ActionButton icon="close" variant="secondary" label={t("gifts.host.release.action")} busy={releasing} disabled={locked} onPress={() => actions.release(item, reservation)} testID={`release-${item.id}`} />
        </View>
      ) : null}
    </Row>
  );
});

/**
 * One compact tile: the number first, its name under it. Three of them share a row even on a 360 px phone, so the list starts higher.
 * Four do not: on a phone they go two by two, so a word like «Disponibles» is never split in the middle (M2).
 */
function Tally({ label, value, testID, half }: { readonly label: string; readonly value: number; readonly testID: string; readonly half: boolean }): ReactNode {
  const palette = useColors();
  return (
    <View testID={testID} accessible accessibilityLabel={`${label}: ${value}`} style={{ flexGrow: 1, flexShrink: 1, flexBasis: half ? "40%" : 0, minWidth: 0, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, paddingVertical: spacing[3], paddingHorizontal: spacing[3], gap: spacing[1] }}>
      <Text numberOfLines={1} style={{ color: palette.text, fontSize: 26, lineHeight: 30, fontWeight: "500", letterSpacing: -0.6, fontFamily: fonts.display, fontVariant: ["tabular-nums"] }}>{value}</Text>
      <Text numberOfLines={2} style={{ color: palette.textMuted, fontSize: 12, lineHeight: 16, fontWeight: "500", fontFamily: fonts.sans }}>{label}</Text>
    </View>
  );
}

/** The list at a glance: how many gifts can still be given, and how many are open, taken or waiting for the host. The unavailable ones are not in these totals (R1): they have their own section. */
function GiftFigures({ items }: { readonly items: readonly GiftItem[] }): ReactNode {
  const t = useT();
  const live = items.filter((item) => item.status !== "REJECTED");
  const available = live.filter((item) => item.status === "AVAILABLE" && !isGiftUnavailable(item)).length;
  const reserved = live.filter((item) => item.status === "COMMITTED").length;
  const review = live.filter((item) => item.status === "PROPOSED" || item.status === "PENDING_REVIEW").length;
  const half = useCompact() && review > 0;
  return (
    <View testID="gift-figures" style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[3] }}>
      <Tally half={half} testID="gift-count" label={t("gifts.host.figures.gifts")} value={live.length} />
      <Tally half={half} testID="gift-available" label={t("gifts.host.figures.available")} value={available} />
      <Tally half={half} testID="gift-reserved" label={t("gifts.host.figures.reserved")} value={reserved} />
      {review > 0 ? <Tally half={half} testID="gift-review" label={t("gifts.host.figures.review")} value={review} /> : null}
    </View>
  );
}

/** REQ-F23-06 · who may see who reserved. Guests default to not seeing the name; the host sees it unless they turn it off. */
function RequesterVisibility({ celebrationId, settings }: { readonly celebrationId: string; readonly settings: ReturnType<typeof useGiftSettings> }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const update = useUpdateGiftSettings(client, celebrationId);
  if (settings.isPending) return <Loading kind="field" />;
  if (loadFailed(settings) || !settings.data) return <RetryNotice error={settings.error} onRetry={() => { void settings.refetch(); }} />;
  const current = settings.data;
  const rows = [
    { key: "showRequesterToHost" as const, label: t("gifts.host.visibility.host"), help: t("gifts.host.visibility.hostHelp") },
    { key: "showRequesterToGuests" as const, label: t("gifts.host.visibility.guests"), help: t("gifts.host.visibility.guestsHelp") }
  ];
  return (
    <View style={{ gap: spacing[3], maxWidth: 720 }}>
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("gifts.host.visibility.title")}</Text>
      <Text style={styles.body}>{t("gifts.host.visibility.intro")}</Text>
      {rows.map((row) => (
        <SwitchRow key={row.key} label={row.label} hint={row.help} value={current[row.key]} disabled={update.isPending} testID={`visibility-${row.key}`}
          onChange={() => update.mutate({ showRequesterToHost: current.showRequesterToHost, showRequesterToGuests: current.showRequesterToGuests, [row.key]: !current[row.key] }, { onSuccess: () => { void settings.refetch(); } })} />
      ))}
      {update.isSuccess ? <Notice kind="success">{t("gifts.host.visibility.saved")}</Notice> : null}
      {update.isError ? update.error instanceof TypeError ? <Notice kind="error">{t("host.errors.networkUnchanged")}</Notice> : <ErrorNotice typed={false} error={update.error} /> : null}
    </View>
  );
}

function GiftsBody({ celebrationId, editable, eventType, content, onNavigate }: { /** False once the celebration is archived: the list is only read. */ readonly editable: boolean; readonly celebrationId: string; readonly eventType: string; readonly content: Readonly<Record<string, unknown>>; readonly onNavigate: (href: string) => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const list = useGiftList(client, celebrationId);
  // The count of reservations waiting is a hint, not the screen: if it cannot be read the list still works.
  const reservations = useHostReservations(client, celebrationId, "PENDING_REVIEW");
  // D-3 · committed reservations, so a reserved gift can be released (the pending ones are decided in Reservas).
  const committed = useHostReservations(client, celebrationId, "COMMITTED");
  const settings = useGiftSettings(client, celebrationId);
  const release = useCancelGiftReservation(client, celebrationId);
  const [releaseTarget, setReleaseTarget] = useState<{ readonly item: GiftItem; readonly reservation: GiftReservation } | null>(null);
  const [released, setReleased] = useState<GiftItem | null>(null);
  const [swapped, setSwapped] = useState<{ readonly oldTitle: string; readonly newTitle: string } | null>(null);
  const releaseKeys = useRef(new Map<string, string>());
  // The swap mutation lives here: its Idempotency-Key per body survives closing and reopening a panel.
  const [swapKeys] = useState(() => createBodyKeys(newIdempotencyKey));
  const swapBatch = useAddGiftBatch(client, celebrationId, swapKeys);
  const [swapOwner, setSwapOwner] = useState<string | null>(null);
  const approve = useApproveExternalGift(client, celebrationId);
  const reject = useRejectExternalGift(client, celebrationId);
  const [rejectTarget, setRejectTarget] = useState<GiftItem | null>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  // A gift that is «No disponible» leaves the list when the host says so (the replacement does not remove it by itself); any other from its detail.
  const [removeTarget, setRemoveTarget] = useState<GiftItem | null>(null);
  // Also what the detail of a gift leaves here after removing it.
  const [removed, setRemoved] = useRemovedGift(celebrationId);
  const photos = useGiftPhotos(client, (list.data?.items ?? []).map((item) => (item.source === "CATALOGED" ? item.productListingId : null)), locale);
  const ownPhotos = useOwnGiftPhotos(celebrationId, (list.data?.items ?? []).map((item) => item.photoAssetId));
  const locked = approve.isPending || reject.isPending || release.isPending;
  const flight = useSingleFlightGate();
  const go = (path: string) => () => onNavigate(withCelebration(path, celebrationId));
  const actions = useStableActions<RowActions & Pick<SwapContext, "onSwapped" | "onStore" | "onGone">>({
    approve: (id) => { setRejected(null); reject.reset(); if (flight.begin()) approve.mutate(id, { onSettled: flight.end }); },
    reject: (target) => { setRejected(null); approve.reset(); reject.reset(); setRejectTarget(target); },
    release: (item, reservation) => { setReleased(null); release.reset(); setReleaseTarget({ item, reservation }); },
    open: (id) => onNavigate(withCelebration(giftDetailPath(id), celebrationId)),
    remove: (item) => { setRemoved(null); setRemoveTarget(item); },
    onSwapped: (oldTitle, newTitle) => setSwapped({ oldTitle, newTitle }),
    onStore: () => onNavigate(withCelebration(HOST_ROUTES.giftCatalog, celebrationId)),
    onGone: () => { void list.refetch(); }
  });
  const swap: SwapContext = { add: swapBatch, owner: swapOwner, onOwner: setSwapOwner, celebrationId, eventType, content, onSwapped: actions.onSwapped, onStore: actions.onStore, onGone: actions.onGone };
  // «Agregar regalo» is the screen's one action, always in the same place; the people waiting are a message, not a second primary.
  useScreenHeader({ actions: <ActionButton icon="plus" label={t("gifts.host.list.add")} onPress={go(HOST_ROUTES.giftCatalog)} testID="go-add" /> });
  if (list.isPending) return <Loading kind="gifts" />;
  // A celebration that never had a gift gets 404 GIFT_LIST_NOT_FOUND: that is the empty list, not a failure.
  const noListYet = isGiftListMissing(list.error);
  if (loadFailed(list) && !noListYet) return <RetryNotice error={list.error} onRetry={() => { void list.refetch(); }} />;
  // The order of the server, which is the host's own (D-11).
  const all = list.data?.items ?? [];
  // The phone's copy leaves the delivery notes out: a form over it would show them empty and could save them so.
  const onCopy = isSavedCopy(queryClient, giftListKey(celebrationId));
  const items = all.filter((item) => !isGiftUnavailable(item));
  const unavailable = all.filter(isGiftUnavailable);
  // The pending count comes from the reservations endpoint, not from these rows: a reservation waiting on a gift that became unavailable still counts, because the host still has to answer it.
  const waiting = reservations.data?.items.filter((entry) => entry.status === "PENDING_REVIEW").length ?? 0;
  // Releasing does not make an unavailable gift available: what the dialog and the notice promise follows the gift as the list reads it now.
  const releaseUnavailable = (target: GiftItem): boolean => isGiftUnavailable(all.find((item) => item.id === target.id) ?? target);
  const showRequesterNames = settings.data?.showRequesterToHost !== false;
  const committedByGift = new Map<string, GiftReservation[]>();
  for (const reservation of committed.data?.items ?? []) {
    if (reservation.status !== "COMMITTED") continue;
    const forGift = committedByGift.get(reservation.itemId);
    if (forGift) forGift.push(reservation);
    else committedByGift.set(reservation.itemId, [reservation]);
  }
  const releaseName = releaseTarget && showRequesterNames
    ? requesterName(committedByGift.get(releaseTarget.item.id)?.find((reservation) => reservation.id === releaseTarget.reservation.id))
    : undefined;
  const renderRow = (item: GiftItem, index: number): ReactNode => {
    const itemReservations = committedByGift.get(item.id) ?? [];
    const releaseReservation = item.status === "COMMITTED" ? itemReservations.at(-1) : undefined;
    const reservedBy = showRequesterNames && !itemReservations.some((reservation) => reservation.requesterHidden)
      ? itemReservations.map(requesterName).filter(Boolean).join(", ") || item.reservedByName?.trim()
      : undefined;

    return (
      <GiftRow key={item.id} first={index === 0} item={item} currencyLocale={locale} reservedBy={reservedBy} actions={actions} ownPhoto={item.photoAssetId ? ownPhotos.get(item.photoAssetId) : undefined} photo={photos.get(item.productListingId ?? "")}
        approving={approve.isPending && approve.variables === item.id} rejecting={reject.isPending && reject.variables === item.id} locked={locked}
        reservation={releaseReservation} releasing={release.isPending && release.variables?.reservationId === releaseReservation?.id && releaseReservation !== undefined}
        swap={isGiftUnavailable(item) ? swap : undefined}
      />
    );
  };
  return (
    <View style={{ gap: spacing[4] }}>
      {waiting > 0 ? (
        <Notice kind="info">
          <Text style={styles.itemTitle}>{t("gifts.host.list.pending", { count: waiting })}</Text>
          <Text style={styles.body}>{t("gifts.host.list.pendingBody")}</Text>
          <View style={styles.row}><ActionButton icon="arrow" variant="secondary" label={t("gifts.host.list.pendingAction")} onPress={go(HOST_ROUTES.giftInbox)} testID="go-inbox" /></View>
        </Notice>
      ) : null}
      <GiftErrorNotice error={approve.error} onReload={() => { void list.refetch(); }} />
      <GiftErrorNotice error={reject.error} onReload={() => { void list.refetch(); }} />
      {rejected ? <Notice kind="success">{t("gifts.host.proposalRejected", { title: rejected })}</Notice> : null}
      {swapped ? <Notice kind="success"><Text style={styles.body} testID="gift-swapped">{t("gifts.host.replacements.done", { old: swapped.oldTitle, new: swapped.newTitle })}</Text></Notice> : null}
      {removed ? <Notice kind="success"><Text style={styles.body} testID="gift-removed">{t("gifts.host.free.item.removed", { title: removed })}</Text></Notice> : null}
      {released ? <Notice kind="success">{t(releaseUnavailable(released) ? "gifts.host.release.doneUnavailable" : "gifts.host.release.done", { title: released.title })}</Notice> : null}
      {release.isError && !releaseTarget ? <GiftErrorNotice error={release.error} onReload={() => { void list.refetch(); }} /> : null}
      {all.length === 0 ? (
        <>
          <EmptyState illustration="noGifts" title={t("gifts.host.list.emptyTitle")} body={t("gifts.host.list.emptyBody")} />
          {list.data ? <View style={styles.card}><ClosurePanel celebrationId={celebrationId} closed={list.data.closed === true} /></View> : null}
          <View style={styles.card}><RequesterVisibility celebrationId={celebrationId} settings={settings} /></View>
        </>
      ) : (
        <>
          <GiftFigures items={items} />
          {editable ? <Text style={styles.muted}>{t("gifts.host.free.list.open")}</Text> : null}
          {items.length > 0 ? (
            <View testID="gift-list">
              <RowList>
                <WindowedRows items={items} renderRow={renderRow} keyOf={(item) => item.id} rowHeight={ROW_HEIGHT} />
              </RowList>
            </View>
          ) : null}
          {unavailable.length > 0 ? (
            <View testID="gift-unavailable-section" role="region" aria-labelledby="gift-unavailable-title" style={{ gap: spacing[3] }}>
              <Text nativeID="gift-unavailable-title" accessibilityRole="header" aria-level={2} style={styles.subtitle} testID="gift-unavailable">{t("gifts.host.unavailable.title", { count: unavailable.length })}</Text>
              <Text style={styles.body}>{t("gifts.host.unavailable.body")}</Text>
              <RowList>{unavailable.map(renderRow)}</RowList>
            </View>
          ) : null}
          <BalanceCard celebrationId={celebrationId} items={items} onSeeCheap={() => onNavigate(`${withCelebration(HOST_ROUTES.giftCatalog, celebrationId)}&precio=b1`)} />
          {editable && list.data && !onCopy ? <DeliveryCard celebrationId={celebrationId} saved={list.data.deliveryNotes ?? ""} /> : null}
          {/* Same width as the list above (the text inside keeps its 720 px measure), so the right edge does not step in on a wide screen. */}
          {list.data ? <View testID="gift-closure-card" style={styles.card}><ClosurePanel celebrationId={celebrationId} closed={list.data.closed === true} /></View> : null}
          <View style={styles.card}><RequesterVisibility celebrationId={celebrationId} settings={settings} /></View>
        </>
      )}
      <ConfirmDialog visible={rejectTarget !== null} danger title={t("gifts.host.rejectConfirm.title")} body={rejectTarget ? t("gifts.host.rejectConfirm.body", { title: rejectTarget.title }) : ""} confirmLabel={t("gifts.host.rejectProposal")}
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => { const target = rejectTarget; setRejectTarget(null); if (target && flight.begin()) reject.mutate(target.id, { onSuccess: () => setRejected(target.title), onSettled: flight.end }); }} />
      <RemoveGiftDialog celebrationId={celebrationId} target={removeTarget} onClose={() => setRemoveTarget(null)} onRemoved={(gone) => { setRemoveTarget(null); setRemoved(gone.title); }} />
      <ConfirmDialog visible={releaseTarget !== null} danger busy={release.isPending} title={t("gifts.host.release.confirmTitle")} body={releaseTarget ? t(releaseUnavailable(releaseTarget.item) ? "gifts.host.release.confirmBodyUnavailable" : "gifts.host.release.confirmBody", { title: releaseTarget.item.title }) : ""}
        confirmLabel={t("gifts.host.release.confirm")} cancelLabel={t("gifts.host.release.keep")} confirmTestID="release-confirm" cancelTestID="release-keep"
        onCancel={() => { setReleaseTarget(null); release.reset(); }}
        onConfirm={() => {
          const target = releaseTarget;
          if (!target || !flight.begin()) return;
          let key = releaseKeys.current.get(target.reservation.id);
          if (!key) { key = newIdempotencyKey(); releaseKeys.current.set(target.reservation.id, key); }
          release.mutate({ reservationId: target.reservation.id, idempotencyKey: key }, {
            onSuccess: () => { setReleaseTarget(null); setReleased(target.item); },
            // A reservation somebody already ended is not a failure to keep on screen: close and show the refreshed list.
            onError: (error) => { if (isReservationNotActive(error)) setReleaseTarget(null); },
            onSettled: flight.end
          });
        }}>
        {releaseName ? <Text style={styles.body}>{t("gifts.host.list.reservedBy", { name: releaseName })}</Text> : null}
        {release.isError && releaseTarget ? <GiftErrorNotice error={release.error} /> : null}
      </ConfirmDialog>
    </View>
  );
}

export function GiftsScreen(props: ScreenProps): ReactNode {
  const t = useT();
  return <CelebrationScreen {...props} savedCopy current="gifts" art="hostGifts" title={t("gifts.host.title")} intro={t("gifts.host.intro")}>{({ celebration }) => <GiftsBody celebrationId={celebration.id} editable={celebration.status !== "ARCHIVED"} eventType={celebration.eventTypeCode} content={celebration.content} onNavigate={props.onNavigate} />}</CelebrationScreen>;
}
