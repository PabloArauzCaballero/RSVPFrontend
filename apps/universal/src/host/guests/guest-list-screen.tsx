import { useEffect, useState, type ReactNode } from "react";
import { Text, TextInput, View, useWindowDimensions } from "react-native";
import { chips, radius, spacing } from "@rsvp/design-tokens";
import { Avatar, Chip, Stagger, depth, useColors, useTheme } from "@rsvp/ui";
import { emailStatusByGuest, isEmailInvitationOff, useEmailInvitationStatus, useEmailResendCooldown, useGuestGroups, useGuestList, useGuestSummary, loadFailed, type EmailInvitationTarget, type GuestListFilters, type GuestListItem, type RsvpStatus } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../../platform/providers";
import { useUnreachable } from "../../offline/offline-context";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { guestDetailPath, HOST_ROUTES, withCelebration } from "../routes";
import { ActionButton, EmptyState, FilterSelect, Notice, OverflowMenu, useStyles } from "../ui";
import { FreshnessLine, GUEST_ROW_HEIGHT, GuestListSkeleton, GuestRow, RetryNotice, TextAction } from "./parts";
import { GUEST_SETTINGS_PATH } from "./settings-input";
import { lastPageOffset } from "./paging";
import { notYetListed } from "./recent-guests";
import { RowEmailFooter, SelectBox, SelectionBar, SendEmailSheet } from "./email-invites-ui";
import { GuestWhatsappPicker, WhatsappQueueSheet, WhatsappStatusLine, useSendProblemText, type SendProblem } from "./whatsapp-queue";


/** C19 · Guest list: server-side search, status filter and paging, so 500 guests stay as light as 5 (REQ-F16-01). */

export const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MAX = 200;
/** Below this width the two pickers stack (see the filters row). */
const NARROW_FILTERS = 480;
const FILTERS: readonly (RsvpStatus | "ALL")[] = ["ALL", "PENDING", "CONFIRMED", "DECLINED"];

function useDebounced<TValue>(value: TValue, delay: number): TValue {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setDebounced(value), delay); return () => clearTimeout(timer); }, [value, delay]);
  return debounced;
}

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

/** Mounted only once the list has answered, so the filter never competes with the list for the first request. */
function GroupFilter({ celebrationId, value, onChange, narrow }: { readonly narrow: boolean; readonly celebrationId: string; readonly value: string; readonly onChange: (value: string) => void }): ReactNode {
  const t = useT();
  const groups = useGuestGroups(useApiClient(), celebrationId);
  const items = groups.data?.items ?? [];
  if (items.length === 0 && value === "") return null;
  // Group names can be long: the picker is capped so the three controls keep one row on a wide screen.
  return <View style={narrow ? undefined : { maxWidth: 240, flexShrink: 1, minWidth: 0 }}><FilterSelect testID="group-filter" label={t("guests.list.groupFilter")} value={value} onChange={onChange} options={[{ value: "", label: t("guests.list.allGroups") }, ...items.map((item) => ({ value: item.id, label: item.name, count: item.memberCount }))]} /></View>;
}

/** The whole guest list in one line of figures (a dot repeats each word, never replaces it). Hidden until the summary has answered. */
function TotalsStrip({ total, confirmed, pending, declined }: { readonly total: number; readonly confirmed: number; readonly pending: number; readonly declined: number }): ReactNode {
  const { scheme } = useTheme();
  const t = useT();
  const styles = useStyles();
  const items: readonly { readonly key: string; readonly label: string; readonly value: number; readonly dot: string }[] = [
    { key: "yes", label: t("guests.status.CONFIRMED"), value: confirmed, dot: chips[scheme].yes.dot },
    { key: "wait", label: t("guests.status.PENDING"), value: pending, dot: chips[scheme].wait.dot },
    { key: "no", label: t("guests.status.DECLINED"), value: declined, dot: chips[scheme].no.dot }
  ];
  return (
    <View testID="guest-totals" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing[6], rowGap: spacing[2] }}>
      <Text style={[styles.label, { fontVariant: ["tabular-nums"] }]}>{t("guests.list.totalGuests", { count: total })}</Text>
      {items.map((item) => (
        <View key={item.key} accessible accessibilityLabel={`${item.label}: ${item.value}`} style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.dot }} />
          <Text style={[styles.muted, { fontVariant: ["tabular-nums"] }]}>{item.value} {item.label.toLowerCase()}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * W6-2 and W6-6 · under a guest: the e-mail line (when that feature is on), «Abierto en WhatsApp el …» once a chat was opened, and the row's
 * «WhatsApp» action when the guest has a number. A guest without a number has no WhatsApp action (the reason is in their detail).
 */
function RowFooter({ guest, timeZone, onWhatsapp, children }: { readonly guest: GuestListItem; readonly timeZone: string; readonly onWhatsapp: (() => void) | undefined; readonly children: ReactNode }): ReactNode {
  const t = useT();
  const hasStatus = Boolean(guest.whatsappStatus);
  const action = guest.phone && onWhatsapp ? <TextAction label={t("whatsapp.word")} accessibilityLabel={t("hostMessages.queue.rowAction", { name: guest.name })} onPress={onWhatsapp} testID={`whatsapp-row-${guest.guestId}`} /> : null;
  if (!children && !hasStatus && !action) return null;
  return (
    <View style={{ gap: spacing[1], paddingBottom: children ? 0 : spacing[2] }}>
      {children}
      {hasStatus || action ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing[3], rowGap: spacing[1], paddingBottom: spacing[2], position: "relative", zIndex: 1 }}>
          <WhatsappStatusLine status={guest.whatsappStatus} timeZone={timeZone} testID={`whatsapp-status-${guest.guestId}`} />
          {action}
        </View>
      ) : null}
    </View>
  );
}

function ListBody({ celebrationId, timeZone, onNavigate }: { readonly celebrationId: string; readonly timeZone: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  const { scheme } = useTheme();
  const t = useT();
  const client = useApiClient();
  const narrow = useWindowDimensions().width < NARROW_FILTERS;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<RsvpStatus | "ALL">("ALL");
  const [offset, setOffset] = useState(0);
  const [group, setGroup] = useState("");
  const term = useDebounced(search.trim(), SEARCH_DEBOUNCE_MS);
  const filters: GuestListFilters = { limit: PAGE_SIZE, offset, ...(status === "ALL" ? {} : { status }), ...(group ? { groupId: group } : {}), ...(term ? { search: term } : {}) };
  const list = useGuestList(client, celebrationId, filters);
  // The totals per answer come from the summary read model: the picker shows how many guests each choice would list.
  const summary = useGuestSummary(client, celebrationId).data;
  const counts: Readonly<Record<RsvpStatus | "ALL", number | undefined>> = { ALL: summary?.total, PENDING: summary?.pending, CONFIRMED: summary?.confirmed, DECLINED: summary?.declined };
  const go = (path: string) => () => onNavigate(withCelebration(path, celebrationId));
  const filtered = status !== "ALL" || term !== "" || group !== "";

  // Invitation by e-mail: the sheet (null = closed; target null = choosing who), the one-by-one selection, and the state of every send.
  const [sheet, setSheet] = useState<{ readonly target: EmailInvitationTarget | null } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [sentNote, setSentNote] = useState<number | null>(null);
  const emailStatus = useEmailInvitationStatus(client, celebrationId);
  const statusPage = emailStatus.data;
  const statusByGuest = emailStatusByGuest(statusPage?.rows);
  // «Sin enviar» is only said of someone the server listed as NONE (or, with the whole status read, someone it never listed). Otherwise it is unknown.
  // The e-mail invitation is OFF on this deployment (503 DependencyUnavailable, or 404 on an older backend): the list is then exactly the one without the feature.
  const off = emailStatus.isError && isEmailInvitationOff(emailStatus.error);
  // With DOne out of reach the frame already says it, once: neither a red box nor a line under each guest repeats it.
  const unreachable = useUnreachable();
  const emailReady = !off && !emailStatus.isPending;
  const knownFor = (guestId: string): "pending" | "known" | "unknown" => (statusByGuest.has(guestId) || statusPage?.complete ? "known" : emailStatus.isPending || unreachable ? "pending" : "unknown");
  const cooldownSeconds = useEmailResendCooldown(celebrationId);
  const waiting = cooldownSeconds !== null && (statusPage?.rows ?? []).some((row) => row.lastSentAt !== null && Date.parse(row.lastSentAt) + cooldownSeconds * 1000 > Date.now());
  const now = useNow(waiting);
  const toggle = (guestId: string): void => setSelected((current) => { const next = new Set(current); if (next.has(guestId)) next.delete(guestId); else next.add(guestId); return next; });
  const review = (guestIds: readonly string[]): void => { setSentNote(null); setSheet({ target: { audience: "SELECTED", guestIds } }); };
  // W6-2 · WhatsApp: the queue of the pending guests (invite or remind) and the row action for one guest.
  const [queue, setQueue] = useState<"HOST_INVITATION" | "HOST_REMINDER" | null>(null);
  const [rowChat, setRowChat] = useState<GuestListItem | null>(null);
  const [chatProblem, setChatProblem] = useState<SendProblem | null>(null);
  const problemText = useSendProblemText();
  const toPublish = (): void => onNavigate(withCelebration(HOST_ROUTES.publish, celebrationId));

  const data = list.data;
  const failed = loadFailed(list);
  // A page that no longer exists (guests erased from the last page) steps back to the last one instead of showing an empty list with no way out.
  useEffect(() => {
    if (list.data && !list.isFetching && list.data.items.length === 0 && offset > 0) setOffset(lastPageOffset(list.data.total, PAGE_SIZE));
  }, [list.data, list.isFetching, offset]);
  const paged = Math.max(0, (data?.total ?? 0) - PAGE_SIZE) !== 0 || offset !== 0;
  const from = data && data.total ? data.offset + 1 : 0;
  const to = data ? data.offset + data.items.length : 0;
  // A guest created a moment ago shows up "appearing" until the read model lists it (a few seconds): nothing seems lost.
  const [tick, setTick] = useState(0);
  const refetch = list.refetch;
  const appearing = data && !failed && offset === 0 && !filtered ? notYetListed(celebrationId, data.items, Date.now()) : [];
  useEffect(() => {
    if (appearing.length === 0) return undefined;
    const timer = setTimeout(() => { void refetch(); setTick((n) => n + 1); }, 4000);
    return () => clearTimeout(timer);
  }, [appearing.length, tick, refetch]);
  const empty = Boolean(data) && !failed && data?.total === 0 && !filtered && appearing.length === 0;
  return (
    <View style={{ gap: spacing[4] }}>
      {empty || !summary || summary.total === 0 ? null : <TotalsStrip total={summary.total} confirmed={summary.confirmed} pending={summary.pending} declined={summary.declined} />}
      {empty || !emailReady ? null : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3] }}>
          <ActionButton icon="invitation" variant="secondary" label={t("guests.email.action")} onPress={() => { setSentNote(null); setSheet({ target: null }); }} testID="send-email" />
        </View>
      )}
      {empty ? null : (
        // One wrapping row whose children are the buttons themselves: a row nested in a wrapping row takes the width of its content and
        // ran off a phone screen («Recordar a los pendientes» ended at 618 px on a 390 px screen). Each button is held to the row's width, so
        // a long label wraps inside it instead of passing the page's margin.
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3], width: "100%" }} testID="whatsapp-actions">
          {summary && summary.pending > 0 ? (
            <>
              <View style={{ maxWidth: "100%" }}><ActionButton icon="share" variant="secondary" label={t("hostMessages.queue.invite")} onPress={() => setQueue("HOST_INVITATION")} testID="whatsapp-queue-invite" /></View>
              <View style={{ maxWidth: "100%" }}><ActionButton icon="share" variant="secondary" label={t("hostMessages.queue.remind")} onPress={() => setQueue("HOST_REMINDER")} testID="whatsapp-queue-remind" /></View>
            </>
          ) : null}
          {/* W6-3 · the host's WhatsApp messages, next to the actions that use them. */}
          <TextAction label={t("hostMessages.messages.entry")} onPress={go(HOST_ROUTES.guestMessages)} testID="guest-messages" />
        </View>
      )}
      {chatProblem ? (
        <Notice kind="error">
          <Text accessibilityRole="alert" style={styles.body} testID="row-whatsapp-problem">{problemText(chatProblem)}</Text>
          {chatProblem === "notPublished" ? <ActionButton icon="arrow" variant="secondary" label={t("hostMessages.errors.goPublish")} onPress={toPublish} testID="row-whatsapp-publish" /> : null}
        </Notice>
      ) : null}
      {selecting && !off ? <SelectionBar count={selected.size} onReview={() => review([...selected])} onCancel={() => { setSelecting(false); setSelected(new Set()); }} /> : null}
      {!off && sentNote !== null ? <Notice kind="success"><Text testID="sent-note" accessibilityLiveRegion="polite" style={styles.body}>{t("guests.email.sent", { count: sentNote })}</Text></Notice> : null}
      {!off && statusPage && !statusPage.complete ? <Notice><Text testID="status-truncated" style={styles.body}>{t("guests.email.statusTruncated")}</Text></Notice> : null}
      {emailStatus.isError && !off && !emailStatus.data && !unreachable ? <Notice kind="error"><Text style={styles.body}>{t("guests.email.statusError")}</Text><ActionButton icon="refresh" variant="secondary" label={t("guests.email.statusRetry")} onPress={() => { void emailStatus.refetch(); }} testID="email-status-retry" /></Notice> : null}
      {empty ? null : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3] }}>
          <View style={{ flexGrow: 1, flexBasis: 240, minWidth: 0 }}>
            <TextInput accessibilityLabel={t("guests.list.search")} placeholder={t("guests.list.search")} placeholderTextColor={palette.textMuted} value={search} onChangeText={(value) => { setSearch(value); setOffset(0); }} autoCapitalize="none" returnKeyType="search" maxLength={SEARCH_MAX} style={styles.input} testID="guest-search" />
          </View>
          {/* A native picker is as wide as its longest option: side by side on a phone they cut «Todos los grupos», so there each filter takes the full width (M2). */}
          <View testID="guest-filters" style={narrow ? { flexBasis: "100%", gap: spacing[3] } : { flexDirection: "row", flexShrink: 1, maxWidth: "100%", minWidth: 0, gap: spacing[3] }}>
            <View style={narrow ? undefined : { flexShrink: 1, minWidth: 0 }}><FilterSelect testID="status-filter" label={t("guests.list.filterLabel")} value={status} onChange={(value) => { setStatus(value as RsvpStatus | "ALL"); setOffset(0); }} options={FILTERS.map((value) => ({ value, label: value === "ALL" ? t("guests.list.all") : t(`guests.status.${value}`), ...(counts[value] !== undefined ? { count: counts[value] } : {}) }))} /></View>
            {data ? <GroupFilter narrow={narrow} celebrationId={celebrationId} value={group} onChange={(value) => { setGroup(value); setOffset(0); }} /> : null}
          </View>
        </View>
      )}
      {list.isPending ? <GuestListSkeleton /> : null}
      {failed ? <RetryNotice error={list.error} onRetry={() => { void list.refetch(); }} /> : null}
      {/* A page that was never read has no way out without its pager: the previous one was. */}
      {failed && offset > 0 ? <View style={styles.row}><ActionButton icon="back" variant="secondary" label={t("guests.list.prev")} onPress={() => setOffset(Math.max(0, offset - PAGE_SIZE))} testID="failed-page-back" /></View> : null}
      {data && !failed ? (
        <View style={{ gap: spacing[3] }} accessibilityLiveRegion="polite">
          {empty ? <EmptyState illustration="guestsEmpty" title={t("guests.list.emptyTitle")} body={t("guests.list.empty")} action={<ActionButton icon="plus" variant="secondary" label={t("guests.list.import")} onPress={go(HOST_ROUTES.guestImport)} testID="empty-import" />} />
            : data.items.length === 0 && appearing.length === 0 ? <EmptyState illustration="emptySearch" title={t("guests.list.emptyFilteredTitle")} body={t("guests.list.emptyFiltered")} /> : (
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
              <Stagger>
                {data.items.map((guest, index) => (
                  <View key={guest.guestId} role="listitem" style={index > 0 || appearing.length > 0 ? { borderTopWidth: 1, borderTopColor: palette.border } : undefined}>
                    <GuestRow name={guest.name} status={guest.status} hint={!selecting ? t("guests.list.openHint") : guest.email ? t("guests.email.select.rowHint") : t("guests.email.select.rowNoEmailHint")}
                      onPress={() => { if (!selecting) onNavigate(withCelebration(guestDetailPath(guest.guestId), celebrationId)); else if (guest.email) toggle(guest.guestId); }}
                      detail={[guest.email ?? guest.phone, guest.allowedCompanions > 0 ? t("guests.list.companions", { count: guest.allowedCompanions }) : null].filter(Boolean).join(" · ")}
                      {...(selecting && !off ? { select: <SelectBox checked={selected.has(guest.guestId)} disabled={!guest.email} label={guest.email ? t("guests.email.select.row", { name: guest.name }) : t("guests.email.select.noEmail", { name: guest.name })} onPress={() => toggle(guest.guestId)} testID={`select-${guest.guestId}`} /> } : {})}
                      footer={off && !guest.whatsappStatus && (!guest.phone || selecting) ? undefined : <RowFooter guest={guest} timeZone={timeZone} onWhatsapp={selecting ? undefined : () => { setChatProblem(null); setRowChat(guest); }}>
                        {off ? null : <RowEmailFooter guestId={guest.guestId} name={guest.name} hasEmail={Boolean(guest.email)} row={statusByGuest.get(guest.guestId)} known={knownFor(guest.guestId)} cooldownSeconds={cooldownSeconds} now={now} timeZone={timeZone} onSend={(id) => review([id])} />}
                      </RowFooter>} />
                  </View>
                ))}
              </Stagger>
            </View>
          )}
          {paged ? (
            <View style={styles.row}>
              <ActionButton icon="back" variant="secondary" label={t("guests.list.prev")} disabled={data.offset === 0} onPress={() => setOffset(Math.max(0, offset - PAGE_SIZE))} />
              <Text style={styles.muted} testID="page-range">{t("guests.list.page", { from, to, total: data.total })}</Text>
              <ActionButton icon="arrow" variant="secondary" label={t("guests.list.next")} disabled={to >= data.total} onPress={() => setOffset(offset + PAGE_SIZE)} />
            </View>
          ) : null}
          <FreshnessLine freshness={data.freshness} timeZone={timeZone} onRefresh={() => { void list.refetch(); void emailStatus.refetch(); }} />
        </View>
      ) : null}
      {queue ? <WhatsappQueueSheet celebrationId={celebrationId} messageCase={queue} visible onClose={() => { setQueue(null); void list.refetch(); }} onPublish={toPublish} /> : null}
      {rowChat ? <GuestWhatsappPicker celebrationId={celebrationId} guest={{ guestId: rowChat.guestId, name: rowChat.name, locale: rowChat.locale }} messageCase={rowChat.status === "PENDING" && rowChat.whatsappStatus ? "HOST_REMINDER" : "HOST_INVITATION"} visible onClose={() => setRowChat(null)} onProblem={setChatProblem} /> : null}
      {sheet && !off ? (
        <SendEmailSheet celebrationId={celebrationId} target={sheet.target} onClose={() => setSheet(null)} onPublish={() => { setSheet(null); onNavigate(withCelebration(HOST_ROUTES.publish, celebrationId)); }}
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
    <CelebrationScreen {...props} savedCopy current="guests" art="hostGuests" title={t("guests.list.title")} intro={t("guests.list.intro")}
      actions={({ celebration }) => <ActionButton icon="plus" label={t("guests.list.add")} onPress={go(HOST_ROUTES.guestNew, celebration.id)} testID="add-guest" />}
      menu={({ celebration }) => (
        <OverflowMenu label={t("guests.more")} testID="guests-more" items={[
          { key: "import", label: t("guests.list.import"), onPress: go(HOST_ROUTES.guestImport, celebration.id) },
          { key: "groups", label: t("guests.list.groups"), onPress: go(HOST_ROUTES.guestGroups, celebration.id) },
          { key: "settings", label: t("guests.list.settings"), testID: "guest-settings", onPress: go(GUEST_SETTINGS_PATH, celebration.id) }
        ]} />
      )}>
      {({ celebration }) => <ListBody celebrationId={celebration.id} timeZone={celebration.timeZone} onNavigate={props.onNavigate} />}
    </CelebrationScreen>
  );
}
