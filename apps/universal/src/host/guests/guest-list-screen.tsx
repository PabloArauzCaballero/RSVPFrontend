import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { limitText, whatsappLink } from "@rsvp/forms/whatsapp";
import { Avatar, Chip, depth, useColors, useTheme } from "@rsvp/ui";
import { arrangeGuests, emailStatusByGuest, findGuests, isEmailInvitationOff, useEmailInvitationStatus, useEmailResendCooldown, useGuestGroups, useWholeGuestList, loadFailed, type Celebration, type EmailInvitationStatus, type EmailInvitationTarget, type GuestListItem } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../../platform/providers";
import { useUnreachable } from "../../offline/offline-context";
import { CelebrationScreen, useScreenHeader, type ScreenProps } from "../gate";
import { guestDetailPath, HOST_ROUTES, withCelebration } from "../routes";
import { asText } from "../content-draft";
import { publicUrl } from "../device-preview";
import { moveFocus } from "../../platform/move-focus";
import { useKeyboardUp } from "../../platform/use-keyboard-up";
import { useStableActions } from "../../platform/use-stable-actions";
import { openWhatsapp, type WhatsappOpenResult } from "../../platform/whatsapp";
import { WhatsappFallback } from "../../platform/whatsapp-fallback";
import { WindowedRows } from "../../platform/windowed-rows";
import { ActionButton, EmptyState, Notice, OverflowMenu, useStyles } from "../ui";
import { FreshnessLine, GUEST_ROW_HEIGHT, GuestListSkeleton, GuestRow, RetryNotice, TextAction } from "./parts";
import { GuestSearch, StatusTotals, type StatusFilterValue } from "./guest-filters";
import { InviteSheet, type InviteChoice } from "./invite-sheet";
import { GUEST_SETTINGS_PATH } from "./settings-input";
import { notYetListed } from "./recent-guests";
import { RowEmailFooter, SelectBox, SelectionBar, SendEmailSheet } from "./email-invites-ui";
import { GuestWhatsappPicker, WhatsappQueueSheet, WhatsappStatusLine, useSendProblemText, type SendProblem } from "./whatsapp-queue";

/**
 * C19 · Guest list. AN-2: the whole list is read at once and ordered, searched and filtered here, so it answers to any part of a name and also
 * without internet. Only the rows near the screen are drawn, so 500 guests stay as light as 5 (REQ-F16-01).
 */

/** Below this width the row is a phone's (see `GuestRow`). */
const NARROW = 480;
/** The usual height of a row with its actions, for the stretches that are not drawn yet. */
const ROW_HEIGHT = 116;

/** The clock of the resend cooldowns: ticks every 15 s only while some guest is still waiting, so an idle list schedules nothing. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

interface RowActions { readonly open: (guestId: string) => void; readonly toggle: (guestId: string) => void; readonly chat: (guest: GuestListItem) => void; readonly email: (guestId: string) => void }
type Known = "pending" | "known" | "unknown";

/**
 * One guest. Memoized: a letter in the search box draws again only what changed. Under the name, the e-mail line (when that feature is on),
 * «Abierto en WhatsApp el …» once a chat was opened (W6-6), and the row's «WhatsApp» when the guest has a number (W6-2); a guest without one
 * has no WhatsApp action (the reason is in their detail).
 */
const ListedGuest = memo(function ListedGuest({ guest, divider, place, of, timeZone, actions, emailOff, emailRow, known, cooldownSeconds, now, selecting, selected }: {
  readonly guest: GuestListItem; readonly divider: boolean; readonly place: number; readonly of: number; readonly timeZone: string; readonly actions: RowActions;
  readonly emailOff: boolean; readonly emailRow: EmailInvitationStatus | undefined; readonly known: Known; readonly cooldownSeconds: number | null; readonly now: number;
  readonly selecting: boolean; readonly selected: boolean;
}): ReactNode {
  const t = useT();
  const palette = useColors();
  const { guestId, name, email, phone } = guest;
  const whatsapp = phone && !selecting ? <TextAction label={t("whatsapp.word")} accessibilityLabel={t("hostMessages.queue.rowAction", { name })} onPress={() => actions.chat(guest)} testID={`whatsapp-row-${guestId}`} /> : null;
  const opened = guest.whatsappStatus ? <WhatsappStatusLine status={guest.whatsappStatus} timeZone={timeZone} testID={`whatsapp-status-${guestId}`} /> : null;
  const footer = emailOff
    ? whatsapp || opened ? <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing[3], rowGap: spacing[1], paddingBottom: spacing[1], position: "relative", zIndex: 1 }}>{opened}{whatsapp}</View> : undefined
    : <View>{opened}<RowEmailFooter guestId={guestId} name={name} hasEmail={Boolean(email)} row={emailRow} known={known} cooldownSeconds={cooldownSeconds} now={now} timeZone={timeZone} onSend={actions.email} beside={whatsapp} /></View>;
  return (
    <View role="listitem" aria-posinset={place} aria-setsize={of} style={divider ? { borderTopWidth: 1, borderTopColor: palette.border } : undefined}>
      <GuestRow name={name} status={guest.status} hint={!selecting ? t("guests.list.openHint") : email ? t("guests.email.select.rowHint") : t("guests.email.select.rowNoEmailHint")}
        onPress={() => { if (!selecting) actions.open(guestId); else if (email) actions.toggle(guestId); }}
        detail={[email ?? phone, guest.allowedCompanions > 0 ? t("guests.list.companions", { count: guest.allowedCompanions }) : null].filter(Boolean).join(" · ")}
        {...(selecting && !emailOff ? { select: <SelectBox checked={selected} disabled={!email} label={email ? t("guests.email.select.row", { name }) : t("guests.email.select.noEmail", { name })} onPress={() => actions.toggle(guestId)} testID={`select-${guestId}`} /> } : {})}
        footer={footer} />
    </View>
  );
});

/** The title and the public link, or nothing in a build that does not know its public address (the way is then not offered). */
function generalMessage(celebration: Celebration): string {
  try { return limitText([asText(celebration.content["title"]), publicUrl(celebration.slug)].filter(Boolean).join(" ")); } catch { return ""; }
}

function ListBody({ celebration, onNavigate }: { readonly celebration: Celebration; readonly onNavigate: (href: string) => void }): ReactNode {
  const { id: celebrationId, timeZone } = celebration;
  const styles = useStyles();
  const palette = useColors();
  const { scheme } = useTheme();
  const t = useT();
  const client = useApiClient();
  const narrow = useWindowDimensions().width < NARROW;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilterValue>("ALL");
  const [group, setGroup] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  /** The phone's keyboard is up for the search: the bar would ride on top of it and cover the very people found. */
  const typing = useKeyboardUp() && searchFocused;
  /** Rows only make their entrance on arrival, never under the fingers of who is filtering. */
  const [still, setStill] = useState(false);
  // The letter shows at once; the list follows when the phone has a moment.
  const term = useDeferredValue(search.trim());
  const list = useWholeGuestList(client, celebrationId);
  // Asked with the list, not after it (AN-13).
  const groups = useGuestGroups(client, celebrationId);
  const data = list.data;
  const failed = loadFailed(list);
  const arranged = useMemo(() => arrangeGuests(data?.items ?? []), [data?.items]);
  const shown = useMemo(() => findGuests(arranged, { search: term, ...(status === "ALL" ? {} : { status }), groupId: group }), [arranged, term, status, group]);
  // Counted from the very rows on screen, so a total never contradicts its list, with or without internet.
  const counts = useMemo(() => {
    const all = { ALL: arranged.length, PENDING: 0, CONFIRMED: 0, DECLINED: 0 };
    for (const { guest } of arranged) all[guest.status] += 1;
    return all;
  }, [arranged]);
  const go = (path: string) => () => onNavigate(withCelebration(path, celebrationId));
  const filtered = status !== "ALL" || term !== "" || group !== "";
  // The box of the group filter is narrow on a phone and most groups start with «Familia…»: the line under the totals says the whole name.
  const groupName = group === "" ? undefined : groups.data?.items.find((item) => item.id === group)?.name;
  // Nobody found: a search is only blamed when something was typed.
  const nobody = term !== "" ? t("guests.list.emptyFiltered") : groupName === undefined ? t("guests.report.emptyFiltered") : t(status === "ALL" ? "guests.list.emptyGroup" : "guests.list.emptyGroupReply", { group: groupName });
  const clear = (): void => { setSearch(""); setStatus("ALL"); setGroup(""); };

  // Invitation by e-mail: the sheet (null = closed; target null = choosing who), the one-by-one selection, and the state of every send.
  const [sheet, setSheet] = useState<{ readonly target: EmailInvitationTarget | null } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [sentNote, setSentNote] = useState<number | null>(null);
  const emailStatus = useEmailInvitationStatus(client, celebrationId);
  const statusPage = emailStatus.data;
  const statusByGuest = useMemo(() => emailStatusByGuest(statusPage?.rows), [statusPage?.rows]);
  // «Sin enviar» is only said of someone the server listed as NONE (or, with the whole status read, someone it never listed). Otherwise it is unknown.
  // The e-mail invitation is OFF on this deployment (503 DependencyUnavailable, or 404 on an older backend): the list is then exactly the one without the feature.
  const off = emailStatus.isError && isEmailInvitationOff(emailStatus.error);
  // With DOne out of reach the frame already says it, once: neither a red box nor a line under each guest repeats it.
  const unreachable = useUnreachable();
  const emailReady = !off && !emailStatus.isPending;
  const knownFor = (guestId: string): Known => (statusByGuest.has(guestId) || statusPage?.complete ? "known" : emailStatus.isPending || unreachable ? "pending" : "unknown");
  const cooldownSeconds = useEmailResendCooldown(celebrationId);
  const waiting = cooldownSeconds !== null && (statusPage?.rows ?? []).some((row) => row.lastSentAt !== null && Date.parse(row.lastSentAt) + cooldownSeconds * 1000 > Date.now());
  const now = useNow(waiting);
  const review = (guestIds: readonly string[]): void => { setSentNote(null); setSheet({ target: { audience: "SELECTED", guestIds } }); };
  // W6-2 · WhatsApp: the queue of the pending guests (invite or remind) and the row action for one guest.
  const [queue, setQueue] = useState<"HOST_INVITATION" | "HOST_REMINDER" | null>(null);
  const [rowChat, setRowChat] = useState<GuestListItem | null>(null);
  const [chatProblem, setChatProblem] = useState<SendProblem | null>(null);
  const problemText = useSendProblemText();
  const toPublish = (): void => onNavigate(withCelebration(HOST_ROUTES.publish, celebrationId));
  const actions = useStableActions<RowActions>({
    open: (guestId) => onNavigate(withCelebration(guestDetailPath(guestId), celebrationId)),
    toggle: (guestId) => setSelected((current) => { const next = new Set(current); if (next.has(guestId)) next.delete(guestId); else next.add(guestId); return next; }),
    chat: (guest) => { setChatProblem(null); setRowChat(guest); },
    email: (guestId) => review([guestId])
  });

  // A guest created a moment ago shows up "appearing" until the read model lists it (a few seconds): nothing seems lost.
  const [tick, setTick] = useState(0);
  const refetch = list.refetch;
  const appearing = data && !failed && !filtered ? notYetListed(celebrationId, data.items, Date.now()) : [];
  useEffect(() => {
    if (appearing.length === 0) return undefined;
    const timer = setTimeout(() => { void refetch(); setTick((n) => n + 1); }, 4000);
    return () => clearTimeout(timer);
  }, [appearing.length, tick, refetch]);
  const empty = Boolean(data) && !failed && counts.ALL === 0 && appearing.length === 0;

  // AN-1 · every way to invite, behind one button of the bar.
  const [inviting, setInviting] = useState(false);
  // The sheet that opened the next one is gone when that one closes: the focus goes back to where it all started, not to the page.
  const inviteButton = useRef<View>(null);
  const backToInvite = (): void => { setTimeout(() => moveFocus(inviteButton.current), 0); };
  const [general, setGeneral] = useState<WhatsappOpenResult | null>(null);
  const published = celebration.status === "PUBLISHED";
  const generalText = published ? generalMessage(celebration) : "";
  // One link for a whole group: no number (the host picks the chat) and nobody's name in it. Opening is never «sent» (PF-2).
  const shareGeneral = async (): Promise<void> => {
    const result = await openWhatsapp(whatsappLink({ phone: null, text: generalText }), { phoneE164: null, text: generalText });
    setGeneral(result.outcome === "failed" ? result : null);
  };
  const choices: readonly InviteChoice[] = [
    ...(counts.PENDING > 0 ? [
      { key: "invite", icon: "share", title: t("hostMessages.queue.invite"), hint: t("guests.invite.queueHint"), testID: "whatsapp-queue-invite", onPress: () => setQueue("HOST_INVITATION") },
      { key: "remind", icon: "clock", title: t("hostMessages.queue.remind"), hint: t("guests.invite.remindHint"), testID: "whatsapp-queue-remind", onPress: () => setQueue("HOST_REMINDER") }
    ] : []),
    ...(emailReady ? [{ key: "email", icon: "invitation", title: t("guests.email.action"), hint: t("guests.invite.emailHint"), testID: "send-email", onPress: () => { setSentNote(null); setSheet({ target: null }); } }] : []),
    ...(published && !generalText ? [] : [{ key: "general", icon: "guests", title: t("guests.invite.general"), hint: t(published ? "guests.invite.generalHint" : "guests.invite.generalDraft"), testID: "invite-general", onPress: published ? () => { void shareGeneral(); } : toPublish }]),
    // W6-3 · the host's WhatsApp messages, next to the actions that use them.
    { key: "messages", icon: "text", title: t("hostMessages.messages.entry"), hint: t("guests.invite.messagesHint"), testID: "guest-messages", onPress: go(HOST_ROUTES.guestMessages) }
  ];
  useScreenHeader({
    // Choosing one by one: the count and its two ways out stay in the bar, however far down the list the person is.
    status: selecting && !off ? <SelectionBar count={selected.size} onReview={() => review([...selected])} onCancel={() => { setSelecting(false); setSelected(new Set()); }} />
      : chatProblem ? (
        <Notice kind="error">
          <Text accessibilityRole="alert" style={styles.body} testID="row-whatsapp-problem">{problemText(chatProblem)}</Text>
          <View style={styles.row}>
            {chatProblem === "notPublished" ? <ActionButton icon="arrow" variant="secondary" label={t("hostMessages.errors.goPublish")} onPress={toPublish} testID="row-whatsapp-publish" /> : null}
            <TextAction label={t("common.close")} onPress={() => setChatProblem(null)} testID="row-whatsapp-problem-close" />
          </View>
        </Notice>
      ) : null,
    actions: (selecting && !off) || typing ? null : (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
        {empty || !data ? null : <View style={{ flexShrink: 0 }}><ActionButton icon="share" variant="secondary" label={t("guests.invite.action")} onPress={() => setInviting(true)} testID="invite" buttonRef={inviteButton} /></View>}
        <View style={{ flexGrow: 1 }}><ActionButton icon="plus" label={t("guests.list.add")} onPress={go(HOST_ROUTES.guestNew)} testID="add-guest" /></View>
      </View>
    )
  });
  return (
    <View style={{ gap: spacing[3] }}>
      {empty || !data ? null : (
        <>
          <GuestSearch groups={groups.data?.items ?? []} search={search} onSearch={(value) => { setStill(true); setSearch(value); }} onFocusChange={setSearchFocused} group={group} onGroup={(value) => { setStill(true); setGroup(value); }} />
          <StatusTotals counts={counts} value={status} onChange={(value) => { setStill(true); setStatus(value); }} />
        </>
      )}
      {!off && sentNote !== null ? <Notice kind="success"><Text testID="sent-note" accessibilityLiveRegion="polite" style={styles.body}>{t("guests.email.sent", { count: sentNote })}</Text></Notice> : null}
      {!off && statusPage && !statusPage.complete ? <Notice><Text testID="status-truncated" style={styles.body}>{t("guests.email.statusTruncated")}</Text></Notice> : null}
      {emailStatus.isError && !off && !emailStatus.data && !unreachable ? <Notice kind="error"><Text style={styles.body}>{t("guests.email.statusError")}</Text><ActionButton icon="refresh" variant="secondary" label={t("guests.email.statusRetry")} onPress={() => { void emailStatus.refetch(); }} testID="email-status-retry" /></Notice> : null}
      {list.isPending ? <GuestListSkeleton /> : null}
      {failed ? <RetryNotice error={list.error} onRetry={() => { void list.refetch(); }} /> : null}
      {data && !failed ? (
        <View style={{ gap: spacing[3] }}>
          {/* Always in the tree, so a screen reader hears how many were found; out of the flow while there is nothing to say, so it takes no room. */}
          <View role="status" accessibilityLiveRegion="polite" style={filtered ? { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: spacing[4] } : { position: "absolute" }}>
            {filtered ? <Text style={[styles.muted, { flexShrink: 1 }]} testID="found-count">{groupName === undefined ? t("guests.list.found", { count: shown.length, total: counts.ALL }) : t("guests.list.foundInGroup", { count: shown.length, group: groupName })}</Text> : null}
            {filtered ? <TextAction label={t("guests.list.clear")} onPress={clear} testID="clear-filters" /> : null}
          </View>
          {empty ? <EmptyState illustration="guestsEmpty" title={t("guests.list.emptyTitle")} body={t("guests.list.empty")} action={<ActionButton icon="plus" variant="secondary" label={t("guests.list.import")} onPress={go(HOST_ROUTES.guestImport)} testID="empty-import" />} />
            : shown.length === 0 && appearing.length === 0 ? <EmptyState illustration="emptySearch" title={t("guests.list.emptyFilteredTitle")} body={nobody} /> : (
            <View role="list" style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, overflow: "hidden", ...depth(scheme) }}>
              {appearing.map((guest) => (
                <View key={`new-${guest.at}-${guest.name}`} role="listitem" testID="appearing-guest" style={{ flexDirection: "row", alignItems: "center", gap: narrow ? spacing[3] : spacing[4], minHeight: GUEST_ROW_HEIGHT, paddingVertical: spacing[4], paddingHorizontal: narrow ? spacing[4] : spacing[6], borderBottomWidth: 1, borderBottomColor: palette.border }}>
                  {/* Same inset and avatar as a listed row (`GuestRow`), so nothing shifts when the real row replaces this one. */}
                  <Avatar name={guest.name} size={narrow ? 40 : 44} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={styles.itemTitle} numberOfLines={2}>{guest.name}</Text>
                    <Text style={styles.muted} numberOfLines={1}>{guest.email ?? guest.phone ?? ""}</Text>
                  </View>
                  <Chip tone="wait">{t("guests.list.appearing")}</Chip>
                </View>
              ))}
              <WindowedRows items={shown} keyOf={(guest) => guest.guestId} rowHeight={ROW_HEIGHT} still={still} renderRow={(guest, index) => (
                <ListedGuest key={guest.guestId} guest={guest} divider={index > 0} place={index + 1} of={shown.length} timeZone={timeZone} actions={actions}
                  emailOff={off} emailRow={statusByGuest.get(guest.guestId)} known={knownFor(guest.guestId)} cooldownSeconds={cooldownSeconds} now={now} selecting={selecting} selected={selected.has(guest.guestId)} />
              )} />
            </View>
          )}
          <FreshnessLine freshness={data.freshness} timeZone={timeZone} onRefresh={() => { void list.refetch(); void emailStatus.refetch(); }} />
        </View>
      ) : null}
      {inviting ? <InviteSheet choices={choices} onClose={() => setInviting(false)} /> : null}
      <WhatsappFallback visible={general !== null} onClose={() => setGeneral(null)} outcome="failed" text={generalText} phoneE164={null} onRetry={() => { void shareGeneral(); }} testID="invite-general-fallback" />
      {queue ? <WhatsappQueueSheet celebrationId={celebrationId} messageCase={queue} visible onClose={() => { setQueue(null); backToInvite(); void list.refetch(); }} onPublish={toPublish} /> : null}
      {rowChat ? <GuestWhatsappPicker celebrationId={celebrationId} guest={{ guestId: rowChat.guestId, name: rowChat.name, locale: rowChat.locale }} messageCase={rowChat.status === "PENDING" && rowChat.whatsappStatus ? "HOST_REMINDER" : "HOST_INVITATION"} visible onClose={() => setRowChat(null)} onProblem={setChatProblem} /> : null}
      {sheet && !off ? (
        <SendEmailSheet celebrationId={celebrationId} target={sheet.target} onClose={() => { if (!sheet.target?.guestIds) backToInvite(); setSheet(null); }} onPublish={() => { setSheet(null); onNavigate(withCelebration(HOST_ROUTES.publish, celebrationId)); }}
          onChoose={(choice) => { if (choice === "oneByOne") { setSheet(null); setSelecting(true); setSelected(new Set()); } else setSheet({ target: choice }); }}
          onSent={(queued) => { setSentNote(queued); setSelecting(false); setSelected(new Set()); }} />
      ) : null}
    </View>
  );
}

export function GuestListScreen(props: ScreenProps): ReactNode {
  const t = useT();
  const go = (path: string, celebrationId: string) => () => props.onNavigate(withCelebration(path, celebrationId));
  return (
    <CelebrationScreen {...props} savedCopy current="guests" art="hostGuests" title={t("guests.list.title")}
      menu={({ celebration }) => (
        <OverflowMenu label={t("guests.more")} testID="guests-more" items={[
          { key: "import", label: t("guests.list.import"), onPress: go(HOST_ROUTES.guestImport, celebration.id) },
          { key: "groups", label: t("guests.list.groups"), onPress: go(HOST_ROUTES.guestGroups, celebration.id) },
          { key: "settings", label: t("guests.list.settings"), testID: "guest-settings", onPress: go(GUEST_SETTINGS_PATH, celebration.id) }
        ]} />
      )}>
      {({ celebration }) => <ListBody celebration={celebration} onNavigate={props.onNavigate} />}
    </CelebrationScreen>
  );
}
