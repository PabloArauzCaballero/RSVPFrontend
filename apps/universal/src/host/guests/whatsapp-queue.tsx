import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Text, View, type View as ViewType } from "react-native";
import { spacing, typography } from "@rsvp/design-tokens";
import { TEMPLATE_MAX_CHARS, isMessageLocale, validateTemplateText, type MessageLocale } from "@rsvp/forms/whatsapp";
import { formatCelebrationDate } from "@rsvp/i18n";
import {
  advance, batchExpired, createQueue, isTransientPreviewProblem, isWhatsappLimitReached, isWhatsappNotPublished, markCurrent, newIdempotencyKey, queueCounts, refreshQueue, useCelebration,
  useHostMessageTemplates, useMarkWhatsappOpened, useRequestWhatsappLinks, useWhatsappPreview, whatsappLinkPhone, whatsappLinkText, whatsappPreviewProblem,
  type Celebration, type HostMessageCase, type HostMessageTemplateList, type WhatsappChoice, type WhatsappGuestStatus, type WhatsappLinkItem, type WhatsappLinksBatch, type WhatsappQueue, type WhatsappSkipReason
} from "@rsvp/query-hooks";
import { useTheme } from "@rsvp/ui";
import { subscribeReturn } from "../../guest/purchase-prompt";
import { MessagePicker, type PickerSelection, type ServerFlow } from "../../messages/message-picker";
import { hostMessageValues } from "../../messages/host-values";
import type { MessageChoice } from "../../messages/model";
import { moveFocus } from "../../platform/move-focus";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { siteOrigin } from "../../platform/site-origin";
import { reserveWhatsapp, type PendingWhatsapp, type WhatsappOpenResult } from "../../platform/whatsapp";
import { SheetButton, WhatsappFallbackContent, WhatsappSheet } from "../../platform/whatsapp-fallback";
import { useStyles } from "../ui";

/**
 * W6 (plan WhatsApp 04-12 §2.1 b, §2.6, §2.7): the host writes to guests from their own WhatsApp.
 *
 * - `GuestWhatsappPicker`: one guest (detail and list row). The `MessagePicker` of W1 in its server flow: the text the guest receives is the
 *   one guest-rsvp confirms (`…/whatsapp/preview`), and the link with the guest's number and personal link comes from `…/whatsapp/links`.
 * - `WhatsappQueueSheet`: the pending guests one at a time (never a mass send: WhatsApp links cannot). «Abrir WhatsApp para {nombre}», and when
 *   the host comes back (AppState `active`; `visibilitychange`/`pageshow` on the web) the send is reported `…/opened` and the next person's
 *   «Abrir WhatsApp para {nombre}» has the focus: one tap per person (AN-7). «Saltar a {nombre}» and «Terminar» stay at hand.
 * - `WhatsappStatusLine`: «Abierto en WhatsApp el …» in the celebration's time zone. Never «Enviado» (PF-2).
 *
 * Privacy (PF-1): links, numbers and texts live only in this component's state and leave it when the sheet closes. Nothing is logged,
 * reported or persisted; the batch is never put in a query cache.
 */

/** The host's language, or es-BO: the names and texts of DOne's templates exist in the three. */
function readerLocale(locale: string): MessageLocale { return isMessageLocale(locale) ? locale : "es-BO"; }

const firstText = (texts: Readonly<Partial<Record<string, string>>>, locale: MessageLocale): string => texts[locale] ?? Object.values(texts).find((text): text is string => typeof text === "string") ?? "";

/** The choices of a case: the account's own templates, then DOne's (the server's library), in `locale`. */
export function hostChoices(list: HostMessageTemplateList | undefined, messageCase: HostMessageCase, locale: MessageLocale): { readonly choices: readonly MessageChoice[]; readonly defaultRef: string | undefined } {
  if (!list) return { choices: [], defaultRef: undefined };
  const own = list.items.filter((template) => template.case === messageCase).map((template): MessageChoice => ({ ref: template.templateRef, source: "own", name: template.name, text: firstText(template.texts, locale) }));
  const library = list.library.filter((template) => template.case === messageCase).map((template): MessageChoice => ({ ref: template.templateRef, source: "done", name: firstText(template.name, locale), text: firstText(template.text, locale) }));
  return { choices: [...own, ...library], defaultRef: list.defaults[messageCase] ?? list.library.find((template) => template.case === messageCase && template.default)?.templateRef };
}

function useHostChoices(messageCase: HostMessageCase, locale: MessageLocale, enabled: boolean) {
  const list = useHostMessageTemplates(useApiClient(), enabled);
  const { choices, defaultRef } = useMemo(() => hostChoices(list.data, messageCase, locale), [list.data, messageCase, locale]);
  const state: "ready" | "loading" | "error" = list.isPending ? "loading" : list.isError ? "error" : "ready";
  return { choices, defaultRef, state, retry: () => { void list.refetch(); } };
}

const choiceOf = (selection: PickerSelection): WhatsappChoice => (selection.template !== null ? { text: selection.template } : { templateRef: selection.ref });
const intentOf = (selection: PickerSelection, audience: string): string => JSON.stringify([audience, selection.ref, selection.template]);

/**
 * A selection that settles: an edit is confirmed after the typing pauses, a change of template at once. `typing` is true from the first
 * key until the edit settles, so the text confirmed for the previous edit is never shown as the one that will be sent.
 */
function useSettledSelection(delayMs = 400): [PickerSelection | null, (selection: PickerSelection) => void, boolean] {
  const [settled, setSettled] = useState<PickerSelection | null>(null);
  const [typing, setTyping] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const update = useCallback((selection: PickerSelection) => {
    clearTimeout(timer.current);
    if (selection.template === null) { setTyping(false); setSettled(selection); return; }
    setTyping(true);
    timer.current = setTimeout(() => { setTyping(false); setSettled(selection); }, delayMs);
  }, [delayMs]);
  return [settled, update, typing];
}

/**
 * What the picker shows under the preview: «Comprobando…» while the edit is being typed or the server is asked, then its answer. A failure
 * says what happened (`whatsappPreviewProblem`): only a missing answer talks about the connection, and only a passing failure offers a retry.
 */
function confirmedOf(preview: { readonly isSuccess: boolean; readonly isError: boolean; readonly error?: unknown; readonly data?: { readonly text: string } | undefined; readonly refetch: () => unknown }, typing: boolean, t: ReturnType<typeof useT>): ServerFlow["confirmed"] {
  if (typing) return { status: "loading" };
  if (preview.isSuccess && preview.data) return { status: "ready", text: preview.data.text };
  if (!preview.isError) return { status: "loading" };
  const problem = whatsappPreviewProblem(preview.error);
  return { status: "error", message: t(`hostMessages.confirm.problems.${problem}`), onRetry: isTransientPreviewProblem(problem) ? () => { void preview.refetch(); } : undefined };
}

/** The public origin of the personal links, or null in a build that does not say it (the link then shows as «•••» alone). */
function linkOrigin(): string | null {
  try { return siteOrigin(); } catch { return null; }
}

/**
 * The real values of the celebration for the local preview (title, hosts, date and time in its zone, venue, deadline and the personal link
 * as `…/rsvp/•••`), read from the celebration the screen already loaded. Build 38 passed `{nombre}` alone.
 */
function useMessageValues(celebrationId: string, locale: MessageLocale, guestName: string | undefined) {
  const celebration = useCelebration<Celebration>(useApiClient(), celebrationId).data;
  return useMemo(() => hostMessageValues(celebration, locale, guestName, linkOrigin()), [celebration, locale, guestName]);
}

/** One Idempotency-Key per intent (audience + template + edit), the same on every retry of it (PF-4). A new intent gets a new key. */
function useIntentKeys() {
  const keys = useRef(new Map<string, string>());
  return {
    keyFor: (intent: string): string => { const known = keys.current.get(intent); if (known) return known; const key = newIdempotencyKey(); keys.current.set(intent, key); return key; },
    /** The links of an intent expired: the next request is a new intent (the server replays an old key with the same, expired, links). */
    renew: (intent: string): string => { const key = newIdempotencyKey(); keys.current.set(intent, key); return key; }
  };
}

/** Reports `…/opened` for the sends handed to WhatsApp, once the host is back in DOne. */
function useMarkOnReturn(celebrationId: string, onReturn?: () => void) {
  const marked = useMarkWhatsappOpened(useApiClient(), celebrationId);
  const pending = useRef<string[]>([]);
  const mark = marked.mutate;
  const back = useRef(onReturn);
  back.current = onReturn;
  const flush = useCallback(() => { for (const sendId of pending.current.splice(0)) mark(sendId); }, [mark]);
  useEffect(() => subscribeReturn(() => { flush(); back.current?.(); }), [flush]);
  // Closing the sheet after WhatsApp opened also proves the host is back (a desktop browser may never hide the tab).
  return { expect: (sendId: string) => { pending.current.push(sendId); }, flush };
}

export type SendProblem = "notPublished" | "limit" | "generic" | { readonly reason: WhatsappSkipReason; readonly name: string };

export function sendProblemOf(error: unknown): SendProblem {
  if (isWhatsappNotPublished(error)) return "notPublished";
  if (isWhatsappLimitReached(error)) return "limit";
  return "generic";
}

/** The words of a problem preparing a link. */
export function useSendProblemText(): (problem: SendProblem) => string {
  const t = useT();
  return (problem) => (typeof problem === "string" ? t(`hostMessages.errors.${problem}`) : t("hostMessages.errors.leftOut", { name: problem.name, reason: t(`hostMessages.reasons.${problem.reason}`) }));
}

export interface WhatsappGuest { readonly guestId: string; readonly name: string; readonly locale: string | null }

/**
 * One guest: choose the message, read the exact text guest-rsvp confirms, open WhatsApp with the guest's chat and personal link (W6-1, and
 * the row action of W6-2). `onProblem` gets what kept the link from being prepared (not published, a limit, a reason of the guest).
 */
export function GuestWhatsappPicker({ celebrationId, guest, messageCase, visible, onClose, onProblem }: {
  readonly celebrationId: string; readonly guest: WhatsappGuest; readonly messageCase: HostMessageCase; readonly visible: boolean; readonly onClose: () => void; readonly onProblem: (problem: SendProblem | null) => void;
}): ReactNode {
  const t = useT();
  const client = useApiClient();
  const appLocale = useLocale();
  const locale = readerLocale(guest.locale ?? appLocale);
  const { choices, defaultRef, state, retry } = useHostChoices(messageCase, locale, visible);
  const [settled, settle, typing] = useSettledSelection();
  const preview = useWhatsappPreview(client, celebrationId, visible && settled ? { messageCase, choice: choiceOf(settled), guestId: guest.guestId } : null);
  const links = useRequestWhatsappLinks(client, celebrationId);
  const keys = useIntentKeys();
  const marker = useMarkOnReturn(celebrationId);
  const values = useMessageValues(celebrationId, locale, guest.name);

  // Called inside the tap: the chat is reserved before the request, so a browser that blocks it is a "failed", never an «Abierto» (PF-2).
  const open = async (selection: PickerSelection): Promise<WhatsappOpenResult> => {
    const chat = reserveWhatsapp();
    onProblem(null);
    const intent = intentOf(selection, guest.guestId);
    const request = (idempotencyKey: string) => links.mutateAsync({ messageCase, choice: choiceOf(selection), audience: "SELECTED", guestIds: [guest.guestId], idempotencyKey });
    try {
      let batch: WhatsappLinksBatch = await request(keys.keyFor(intent));
      if (batchExpired(batch, Date.now())) batch = await request(keys.renew(intent));
      const item = batch.items.find((entry) => entry.guestId === guest.guestId);
      if (!item?.whatsappUrl || !item.sendId) {
        chat.cancel();
        onProblem(item?.reason ? { reason: item.reason, name: guest.name } : "generic");
        return { outcome: "failed", text: preview.data?.text ?? "", phoneE164: null };
      }
      const result = await chat.open(item.whatsappUrl, { phoneE164: whatsappLinkPhone(item.whatsappUrl), text: whatsappLinkText(item.whatsappUrl) });
      if (result.outcome === "opened") marker.expect(item.sendId);
      return result;
    } catch (error) {
      chat.cancel();
      onProblem(sendProblemOf(error));
      return { outcome: "failed", text: preview.data?.text ?? "", phoneE164: null };
    }
  };

  const server: ServerFlow = {
    onSelection: settle,
    confirmed: confirmedOf(preview, typing, t),
    open,
    editProblem: (template) => templateProblem(t, messageCase, template),
    labels: { checking: t("hostMessages.confirm.checking"), confirmed: t("hostMessages.confirm.confirmed"), failed: t("hostMessages.confirm.failed"), retry: t("hostMessages.confirm.retry") }
  };
  return (
    <MessagePicker visible={visible} onClose={() => { marker.flush(); links.reset(); onClose(); }} messageCase={messageCase} choices={choices} defaultRef={defaultRef} values={values}
      phoneE164={null} recipientName={guest.name} editable state={state} onRetryLoad={retry} server={server} testID="guest-whatsapp-picker" />
  );
}

/** An edited template for this send (§2.2): 1 to 600 characters and only the case's variables; the host may write contact details. */
export function templateProblem(t: ReturnType<typeof useT>, messageCase: HostMessageCase, template: string): string | undefined {
  const checked = validateTemplateText(messageCase, "es-BO", template);
  if (checked.ok) return undefined;
  if (checked.code === "UNKNOWN_TEMPLATE_VARIABLE") return t("hostMessages.messages.unknownVariable", { variable: checked.variable, allowed: checked.allowed.join(" ") });
  return template.trim() === "" ? t("whatsapp.picker.empty") : t("hostMessages.messages.tooLong", { max: TEMPLATE_MAX_CHARS, count: template.length });
}

/** «Abierto en WhatsApp el …», in the celebration's time zone (W6-6). Nothing at all when no chat was opened: never «Sin enviar». */
export function WhatsappStatusLine({ status, timeZone, testID }: { readonly status: WhatsappGuestStatus | undefined; readonly timeZone: string; readonly testID?: string }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const { styles } = useTheme();
  if (!status) return null;
  const date = formatCelebrationDate(status.openedAt, { locale, timeZone });
  return <Text style={[styles.body, { fontSize: typography.fontSize.sm }]} testID={testID}>{t("hostMessages.status.openedCase", { case: t(`hostMessages.cases.${status.lastCase}`), date })}</Text>;
}

type QueueStep = { readonly kind: "choose" } | { readonly kind: "queue"; readonly queue: WhatsappQueue; readonly last?: WhatsappOpenResult | undefined; readonly back: boolean } | { readonly kind: "problem"; readonly problem: SendProblem };

/**
 * W6-2 · «Invitar a los pendientes por WhatsApp» / «Recordar a los pendientes»: one request of links for the PENDING audience, then one chat at a
 * time. The batch lives here only; closing the sheet drops it.
 */
export function WhatsappQueueSheet({ celebrationId, messageCase, visible, onClose, onPublish }: {
  readonly celebrationId: string; readonly messageCase: "HOST_INVITATION" | "HOST_REMINDER"; readonly visible: boolean; readonly onClose: () => void; readonly onPublish: () => void;
}): ReactNode {
  const t = useT();
  const client = useApiClient();
  const locale = readerLocale(useLocale());
  const { choices, defaultRef, state, retry } = useHostChoices(messageCase, locale, visible);
  const [settled, settle, typing] = useSettledSelection();
  const preview = useWhatsappPreview(client, celebrationId, visible && settled ? { messageCase, choice: choiceOf(settled) } : null);
  const links = useRequestWhatsappLinks(client, celebrationId);
  const keys = useIntentKeys();
  const [step, setStep] = useState<QueueStep>({ kind: "choose" });
  const selectionRef = useRef<PickerSelection | null>(null);
  const nextButton = useRef<ViewType>(null);
  const problemText = useSendProblemText();
  const { palette, styles } = useTheme();
  const markOpened = useMarkWhatsappOpened(client, celebrationId).mutate;
  // The whole queue shares one text: no guest's name, the rest of the celebration's values as for one guest.
  const values = useMessageValues(celebrationId, locale, undefined);

  // Back from WhatsApp: the chat that was handed over is reported «opened», and the focus goes to the next person's button (§2.10).
  useEffect(() => {
    if (!visible) return undefined;
    return subscribeReturn(() => setStep((current) => {
      if (current.kind !== "queue" || current.last?.outcome !== "opened" || current.back) return current;
      const sendId = current.queue.entries[current.queue.current]?.item.sendId;
      if (sendId) markOpened(sendId);
      return { ...current, back: true };
    }));
  }, [visible, markOpened]);
  const back = step.kind === "queue" && step.back;
  useEffect(() => { if (back) moveFocus(nextButton.current); }, [back]);

  /** The next person's button or «Terminar» after an opened chat also proves the host is back, when no return event came (a desktop tab that never hid). */
  const reportIfOpened = (current: QueueStep): void => {
    if (current.kind !== "queue" || current.back || current.last?.outcome !== "opened") return;
    const sendId = current.queue.entries[current.queue.current]?.item.sendId;
    if (sendId) markOpened(sendId);
  };
  /** One chat at a time: a second tap before WhatsApp takes the link would open the same person's chat again. */
  const opening = useRef(false);
  const openOnce = async (queue: WhatsappQueue): Promise<void> => {
    if (opening.current) return;
    opening.current = true;
    try { await openCurrent(queue, reserveWhatsapp()); } finally { opening.current = false; }
  };
  /** AN-7 · from the person just written to, straight to the next one's chat, in the same tap (the browser only lets a tab open inside it). */
  const openNext = (): void => {
    if (step.kind !== "queue" || opening.current) return;
    reportIfOpened(step);
    const queue = advance(step.queue, false);
    setStep({ kind: "queue", queue, back: false });
    if (queue.current >= 0) void openOnce(queue);
  };
  /** «Saltar a {nombre}» right after an opened chat: the next person is left without a chat and the one after is offered. */
  const skipNext = (): void => {
    if (step.kind !== "queue" || opening.current) return;
    reportIfOpened(step);
    setStep({ kind: "queue", queue: advance(advance(step.queue, false), true), back: false });
  };
  const skipCurrent = (): void => { if (step.kind === "queue" && !opening.current) setStep({ kind: "queue", queue: advance(step.queue, true), back: false }); };
  const close = (): void => { links.reset(); setStep({ kind: "choose" }); selectionRef.current = null; onClose(); };

  const request = async (selection: PickerSelection, renew: boolean): Promise<WhatsappLinksBatch> => {
    const intent = intentOf(selection, "PENDING");
    return links.mutateAsync({ messageCase, choice: choiceOf(selection), audience: "PENDING", idempotencyKey: renew ? keys.renew(intent) : keys.keyFor(intent) });
  };

  /** «Abrir WhatsApp para {nombre}»: `chat` is the reservation made in the tap that started it (PF-2: see `reserveWhatsapp`). */
  const openCurrent = async (queue: WhatsappQueue, chat: PendingWhatsapp): Promise<WhatsappOpenResult | undefined> => {
    let current = queue;
    const selection = selectionRef.current;
    if (selection && batchExpired({ expiresAt: current.entries[current.current]?.item.expiresAt ?? null }, Date.now())) {
      try { current = refreshQueue(current, await request(selection, true)); } catch (error) { chat.cancel(); setStep({ kind: "problem", problem: sendProblemOf(error) }); return undefined; }
    }
    const item = current.entries[current.current]?.item;
    if (!item?.whatsappUrl) { chat.cancel(); return undefined; }
    const result = await chat.open(item.whatsappUrl, { phoneE164: whatsappLinkPhone(item.whatsappUrl), text: whatsappLinkText(item.whatsappUrl) });
    setStep({ kind: "queue", queue: markCurrent(current, result.outcome), last: result, back: false });
    return result;
  };

  // The picker's «Abrir WhatsApp» starts the queue: the links of every pending guest, then the first chat.
  const start = async (selection: PickerSelection): Promise<WhatsappOpenResult> => {
    const chat = reserveWhatsapp();
    selectionRef.current = selection;
    try {
      const queue = createQueue(await request(selection, false));
      setStep({ kind: "queue", queue, back: false });
      if (queue.current < 0) chat.cancel();
      const result = queue.current >= 0 ? await openCurrent(queue, chat) : undefined;
      return result ?? { outcome: "failed", text: "", phoneE164: null };
    } catch (error) {
      chat.cancel();
      setStep({ kind: "problem", problem: sendProblemOf(error) });
      return { outcome: "failed", text: "", phoneE164: null };
    }
  };

  const server: ServerFlow = {
    onSelection: settle,
    confirmed: confirmedOf(preview, typing, t),
    open: start,
    editProblem: (template) => templateProblem(t, messageCase, template),
    labels: { checking: t("hostMessages.confirm.checking"), confirmed: t("hostMessages.confirm.confirmed"), failed: t("hostMessages.confirm.failed"), retry: t("hostMessages.confirm.retry") }
  };

  const title = messageCase === "HOST_INVITATION" ? t("hostMessages.queue.titleInvite") : t("hostMessages.queue.titleRemind");
  if (step.kind === "choose") {
    return <MessagePicker visible={visible} onClose={close} messageCase={messageCase} choices={choices} defaultRef={defaultRef} values={values} phoneE164={null} editable state={state} onRetryLoad={retry} server={server} testID="whatsapp-queue-picker" />;
  }
  return (
    <WhatsappSheet visible={visible} title={title} closeLabel={t("hostMessages.queue.finish")} onClose={() => { reportIfOpened(step); close(); }} testID="whatsapp-queue">
      {step.kind === "problem" ? (
        <View style={{ gap: spacing[3] }}>
          <Text accessibilityRole="alert" style={[styles.body, { color: palette.danger }]} testID="whatsapp-queue-problem">{problemText(step.problem)}</Text>
          {step.problem === "notPublished" ? <SheetButton icon="arrow" label={t("hostMessages.errors.goPublish")} onPress={() => { close(); onPublish(); }} testID="whatsapp-queue-publish" /> : null}
          {step.problem === "generic" && selectionRef.current ? <SheetButton variant="secondary" icon="refresh" label={t("hostMessages.errors.retry")} onPress={() => { const selection = selectionRef.current; if (selection) void start(selection); }} testID="whatsapp-queue-retry" /> : null}
        </View>
      ) : (
        <QueueBody queue={step.queue} last={step.last} nextButton={nextButton}
          onOpen={() => { void openOnce(step.queue); }} onNext={openNext} onSkip={step.queue.entries[step.queue.current]?.state === "opened" ? skipNext : skipCurrent}
          onFinish={() => { reportIfOpened(step); close(); }} />
      )}
    </WhatsappSheet>
  );
}

function QueueBody({ queue, last, nextButton, onOpen, onNext, onSkip, onFinish }: {
  readonly queue: WhatsappQueue; readonly last: WhatsappOpenResult | undefined; readonly nextButton: React.RefObject<ViewType | null>;
  readonly onOpen: () => void; readonly onNext: () => void; readonly onSkip: () => void; readonly onFinish: () => void;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  const counts = queueCounts(queue);
  const current = queue.entries[queue.current];
  const following = queue.entries.slice(queue.current + 1).find((entry) => entry.state === "waiting");
  const handled = counts.opened + counts.skipped + counts.failed;
  const leftOut = <LeftOut items={queue.leftOut} />;
  if (queue.current < 0) {
    return (
      <View style={{ gap: spacing[4] }} testID="whatsapp-queue-done">
        <Text accessibilityRole="header" style={styles.body}>{counts.total === 0 ? t("hostMessages.queue.none") : t("hostMessages.queue.done", { opened: counts.opened, total: counts.total })}</Text>
        {leftOut}
        <SheetButton icon="check" label={t("hostMessages.queue.finish")} onPress={onFinish} testID="whatsapp-queue-finish" />
      </View>
    );
  }
  const name = current?.item.displayName ?? "";
  const opened = current?.state === "opened";
  return (
    <View style={{ gap: spacing[4] }}>
      <Text style={styles.body}>{t("hostMessages.queue.intro")}</Text>
      <Text style={[styles.label, { fontVariant: ["tabular-nums"] }]} testID="whatsapp-queue-progress">{t("hostMessages.queue.progress", { done: handled, total: counts.total })}</Text>
      <Text accessibilityRole="header" style={styles.subtitle} testID="whatsapp-queue-current">{t("hostMessages.queue.current", { name })}</Text>
      {last && current && current.state !== "waiting" ? (
        last.outcome === "opened"
          ? <Text accessibilityLiveRegion="polite" aria-live="polite" style={styles.body} testID="whatsapp-queue-opened">{t("hostMessages.queue.openedFor", { name })}</Text>
          : <WhatsappFallbackContent outcome="failed" text={last.text} phoneE164={last.phoneE164 ?? null} onRetry={onOpen} testID="whatsapp-queue-fallback" />
      ) : null}
      {opened ? null : <SheetButton icon="share" label={t("hostMessages.queue.openFor", { name })} hint={t("whatsapp.open.hint")} onPress={onOpen} testID="whatsapp-queue-open" />}
      {opened ? (
        following
          ? <SheetButton buttonRef={nextButton} icon="share" label={t("hostMessages.queue.openFor", { name: following.item.displayName })} hint={t("whatsapp.open.hint")} onPress={onNext} testID="whatsapp-queue-next" />
          : <SheetButton buttonRef={nextButton} icon="arrow" label={t("hostMessages.queue.summary")} onPress={onNext} testID="whatsapp-queue-next" />
      ) : null}
      {opened && !following ? null : <SheetButton variant="secondary" icon="arrow" label={opened && following ? t("hostMessages.queue.skipTo", { name: following.item.displayName }) : t("hostMessages.queue.skip")} onPress={onSkip} testID="whatsapp-queue-skip" />}
      {leftOut}
    </View>
  );
}

/** Who was left out and why: the reason is said in words, never only a code or a colour. */
function LeftOut({ items }: { readonly items: readonly WhatsappLinkItem[] }): ReactNode {
  const t = useT();
  const { styles } = useTheme();
  if (items.length === 0) return null;
  return (
    <View style={{ gap: spacing[2] }} testID="whatsapp-queue-left-out">
      <Text accessibilityRole="header" style={styles.label}>{t("hostMessages.queue.leftOutTitle", { count: items.length })}</Text>
      {items.map((item) => <Text key={item.guestId} style={styles.body}>{t("hostMessages.queue.leftOutItem", { name: item.displayName, reason: t(`hostMessages.reasons.${item.reason ?? "LIMIT"}`) })}</Text>)}
    </View>
  );
}
