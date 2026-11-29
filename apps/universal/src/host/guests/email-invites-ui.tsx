import { useEffect, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { chips, radius, spacing } from "@rsvp/design-tokens";
import { NavIcon, OverlayEnter, overlayAnimation, useColors, useTheme } from "@rsvp/ui";
import { formatCelebrationDate } from "@rsvp/i18n";
import {
  isEmailLimitReached, isEmailNotPublished, isEmailVerificationRequired, newIdempotencyKey, resendWaitMs, useEmailInvitationPreview, useSendEmailInvitations,
  type EmailDeliveryStatus, type EmailInvitationPreview, type EmailInvitationStatus, type EmailInvitationTarget
} from "@rsvp/query-hooks";
import { useAuth } from "../../auth/auth-context";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { ActionButton, Notice, useStyles } from "../ui";
import { EMAIL_STATUS_VIEW, rowAction, waitParts } from "./email-invites";
import { ApiError } from "@rsvp/api-client";
import { FailureNotice, TextAction } from "./parts";

const MIN_TOUCH = 44;
/** The summary lists this many recipients; the rest are counted («y 120 más») so 500 guests never mean 500 rows in the sheet. */
export const SUMMARY_RECIPIENT_CAP = 50;
/** From this width the sheet floats in the middle (all corners round); below it, it rises from the bottom edge like the other sheets. */
const WIDE = 720;

/** One delivery state: icon AND word (never colour alone). */
export function EmailStatusBadge({ status }: { readonly status: EmailDeliveryStatus }): ReactNode {
  const { scheme } = useTheme();
  const t = useT();
  const view = EMAIL_STATUS_VIEW[status];
  const tone: { bg: string; fg: string; dot: string; border?: string } = chips[scheme][view.tone];
  const label = t(`guests.email.status.${status}`);
  return (
    <View testID={`email-status-${status}`} accessible accessibilityLabel={t("guests.email.status.label", { status: label })} style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 24, paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.full, backgroundColor: tone.bg, borderWidth: tone.border ? 1 : 0, borderColor: tone.border }}>
      <NavIcon name={view.icon} size={14} color={tone.fg} />
      <Text style={{ color: tone.fg, fontSize: 12, lineHeight: 16, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

/** Wait left before a resend, in words («2 min»). */
export function useWaitLabel(): (ms: number) => string {
  const t = useT();
  return (ms) => { const { unit, count } = waitParts(ms); return t(`guests.email.wait.${unit}`, { count }); };
}

/**
 * The e-mail line of one guest row, under the name and outside the row's own press target (a button inside a button is invalid on web).
 * Shows the state (icon + word), when it was last sent in the celebration's zone, and the one action that makes sense, or WHY there is none.
 */
export function RowEmailFooter({ guestId, name, hasEmail, row, known, cooldownSeconds, now, timeZone, onSend }: {
  readonly guestId: string; readonly name: string; readonly hasEmail: boolean; readonly row: EmailInvitationStatus | undefined;
  /** `pending`: the status is still being read (nothing is claimed). `unknown`: it could not be read or this guest is beyond what was read. */
  readonly known: "pending" | "known" | "unknown"; readonly cooldownSeconds: number | null; readonly now: number; readonly timeZone: string; readonly onSend: (guestId: string) => void;
}): ReactNode {
  const t = useT();
  const locale = useLocale();
  const styles = useStyles();
  const waitLabel = useWaitLabel();
  const wide = useWindowDimensions().width >= WIDE;
  if (known === "pending") return null;
  // Never «Sin enviar» for someone we do not know about: it could already have been sent.
  if (known === "unknown") return <View testID={`email-row-${guestId}`} style={{ paddingBottom: spacing[3] }}><Text testID={`email-unknown-${guestId}`} style={styles.muted}>{t("guests.email.row.unknown")}</Text></View>;
  const status = row?.status ?? "NONE";
  const action = rowAction(hasEmail, row, resendWaitMs(row, cooldownSeconds, now));
  const reason = action.kind === "blocked" ? t(`guests.email.why.${action.reason}`) : action.kind === "waiting" ? t("guests.email.why.wait", { time: waitLabel(action.waitMs) }) : null;
  const actionKey = action.kind === "send" || action.kind === "resend" || action.kind === "retry" ? action.kind : null;
  const actionNode = actionKey ? <RowAction wide={wide} label={t(`guests.email.row.${actionKey}`)} accessibilityLabel={t(`guests.email.row.${actionKey}To`, { name })} onPress={() => onSend(guestId)} testID={`email-${actionKey}-${guestId}`} /> : null;
  return (
    <View testID={`email-row-${guestId}`} style={{ gap: spacing[1], paddingBottom: spacing[2], position: "relative", zIndex: 1 }}>
      {/* Wide: the status on the left and its action on the right of ONE line (no empty band under it). Narrow: the action is a quiet text under the status. */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: spacing[3], rowGap: spacing[1] }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing[3], rowGap: spacing[1], flexShrink: 1, minWidth: 0 }}>
          {status !== "NONE" ? <EmailStatusBadge status={status} /> : null}
          {row?.lastSentAt ? <Text style={styles.muted}>{t("guests.email.row.lastSent", { date: formatCelebrationDate(row.lastSentAt, { locale, timeZone }) })}{row.sendCount > 1 ? ` · ${t("guests.email.row.sentTimes", { count: row.sendCount })}` : ""}</Text> : null}
          {action.kind === "blocked" && action.reason === "noEmail" ? <Text style={styles.muted}>{t("guests.email.row.noEmail")}</Text> : null}
        </View>
        {wide ? actionNode : null}
      </View>
      {wide ? null : actionNode}
      {reason && !(action.kind === "blocked" && action.reason === "noEmail") ? <Text testID={`email-why-${guestId}`} accessibilityLiveRegion="polite" style={styles.muted}>{reason}</Text> : null}
    </View>
  );
}

/** The action of a row. Wide screens have room for a real (outlined, 44 px) button with weight; a phone keeps a quiet underlined text so rows do not shout. */
function RowAction({ wide, label, accessibilityLabel, onPress, testID }: { readonly wide: boolean; readonly label: string; readonly accessibilityLabel: string; readonly onPress: () => void; readonly testID: string }): ReactNode {
  const palette = useColors();
  if (!wide) return <TextAction label={label} accessibilityLabel={accessibilityLabel} onPress={onPress} testID={testID} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} testID={testID}
      style={{ minHeight: MIN_TOUCH, justifyContent: "center", paddingHorizontal: spacing[4], borderRadius: radius.md, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: palette.surface }}>
      <Text style={{ color: palette.text, fontWeight: "600", fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

/** The checkbox of the one-by-one selection: a 44 px target with a check and a border, so «chosen» is not only a colour. */
export function SelectBox({ checked, disabled, label, onPress, testID }: { readonly checked: boolean; readonly disabled: boolean; readonly label: string; readonly onPress: () => void; readonly testID?: string }): ReactNode {
  const palette = useColors();
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={checked} aria-disabled={disabled} disabled={disabled} accessibilityLabel={label} onPress={onPress} {...(testID ? { testID } : {})}
      style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1 }}>
      <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: checked ? palette.primary : palette.fieldBorder, backgroundColor: checked ? palette.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
        {checked ? <NavIcon name="check" size={16} color={palette.onPrimary} /> : null}
      </View>
    </Pressable>
  );
}

/** The bar of the one-by-one mode: how many are chosen and the two ways out. Inline above the list, so it is in the reading order and never covers a row. */
export function SelectionBar({ count, onReview, onCancel }: { readonly count: number; readonly onReview: () => void; readonly onCancel: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  return (
    <View testID="selection-bar" accessibilityRole="toolbar" accessibilityLabel={t("guests.email.select.region")} style={[styles.notice, styles.noticeInfo]}>
      <Text accessibilityLiveRegion="polite" style={styles.label}>{count === 0 ? t("guests.email.select.none") : t("guests.email.select.count", { count })}</Text>
      <View style={styles.row}>
        <ActionButton icon="invitation" label={t("guests.email.select.review")} disabled={count === 0} onPress={onReview} testID="selection-review" />
        <ActionButton icon="close" variant="secondary" label={t("guests.email.select.cancel")} onPress={onCancel} testID="selection-cancel" />
      </View>
    </View>
  );
}

function Option({ title, hint, icon, onPress, testID }: { readonly title: string; readonly hint: string; readonly icon: string; readonly onPress: () => void; readonly testID: string }): ReactNode {
  const palette = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${hint}`} onPress={onPress} testID={testID}
      style={{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: spacing[4], paddingHorizontal: spacing[4], paddingVertical: spacing[3], borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, backgroundColor: palette.surface }}>
      <NavIcon name={icon} size={22} color={palette.text} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Text style={styles.itemTitle}>{title}</Text><Text style={styles.muted}>{hint}</Text></View>
    </Pressable>
  );
}

function SkippedReasons({ preview }: { readonly preview: EmailInvitationPreview }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const skipped = preview.total - preview.eligible;
  const reasons = (Object.keys(preview.skipped) as (keyof EmailInvitationPreview["skipped"])[]).filter((key) => preview.skipped[key] > 0);
  return (
    <View testID="summary-skipped" style={{ gap: spacing[1] }}>
      <Text accessibilityRole="header" style={styles.label}>{skipped > 0 ? t("guests.email.summary.skipped", { count: skipped }) : t("guests.email.summary.skippedNone")}</Text>
      {reasons.map((key) => <Text key={key} testID={`summary-skip-${key}`} style={styles.body}>{t(`guests.email.summary.reasons.${key}`, { count: preview.skipped[key] })}</Text>)}
    </View>
  );
}

function SummaryBody({ preview }: { readonly preview: EmailInvitationPreview }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const waitLabel = useWaitLabel();
  const shown = preview.recipients.slice(0, SUMMARY_RECIPIENT_CAP);
  const more = Math.max(0, preview.eligible - shown.length);
  return (
    <View style={{ gap: spacing[4] }}>
      <View accessibilityLiveRegion="polite">
        <Text testID="summary-count" accessibilityRole="header" style={styles.subtitle}>{preview.eligible > 0 ? t("guests.email.summary.willReceive", { count: preview.eligible }) : t("guests.email.summary.nobody")}</Text>
        {preview.eligible === 0 ? <Text style={styles.muted}>{t("guests.email.summary.nobodyHint")}</Text> : null}
      </View>
      <SkippedReasons preview={preview} />
      <View testID="summary-limits" style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" style={styles.label}>{t("guests.email.summary.limits")}</Text>
        <Text style={styles.body}>{t("guests.email.summary.limitsLine", { perDay: preview.limits.perDayRemaining, perCelebration: preview.limits.perCelebrationRemaining })}</Text>
        {preview.limits.resendCooldownSeconds > 0 ? <Text style={styles.muted}>{t("guests.email.summary.cooldown", { time: waitLabel(preview.limits.resendCooldownSeconds * 1000) })}</Text> : null}
      </View>
      {preview.eligible > 0 ? (
        <View style={{ gap: spacing[2] }}>
          <Text accessibilityRole="header" style={styles.label}>{t("guests.email.summary.recipients")}</Text>
          <View role="list" testID="summary-recipients" style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, overflow: "hidden" }}>
            {shown.map((person, index) => (
              <View key={person.guestId} role="listitem" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: spacing[3], paddingHorizontal: spacing[3], paddingVertical: spacing[2], minHeight: MIN_TOUCH, alignItems: "center", ...(index > 0 ? { borderTopWidth: 1, borderTopColor: palette.border } : {}) }}>
                <Text style={[styles.itemTitle, { flexShrink: 1 }]} numberOfLines={1}>{person.displayName}</Text>
                <Text style={styles.muted} numberOfLines={1}>{person.emailMasked}</Text>
              </View>
            ))}
          </View>
          {more > 0 ? <Text style={styles.muted}>{t("guests.email.summary.recipientsMore", { count: more })}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The sheet of the whole flow: choose who → SUMMARY (who receives, who is skipped and why, limits) → explicit confirmation → queued.
 * Decision 15: a host whose e-mail is not verified is stopped here (403 EMAIL_VERIFICATION_REQUIRED) and sent to verify, keeping the choice.
 * One idempotency key per opening of a summary, reused by every retry of that confirmation (PF-4).
 */
export function SendEmailSheet({ celebrationId, target, onChoose, onClose, onVerify, onPublish, onSent }: {
  readonly celebrationId: string; readonly target: EmailInvitationTarget | null;
  readonly onChoose: (choice: EmailInvitationTarget | "oneByOne") => void; readonly onClose: () => void; readonly onVerify: (target: EmailInvitationTarget) => void; readonly onPublish: () => void; readonly onSent: (queued: number) => void;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const { width, height } = useWindowDimensions();
  const centered = width >= WIDE;
  const preview = useEmailInvitationPreview(client, celebrationId, target);
  const send = useSendEmailInvitations(client, celebrationId);
  const waitLabel = useWaitLabel();
  const key = useRef(newIdempotencyKey());
  const targetKey = target ? `${target.audience}:${(target.guestIds ?? []).join(",")}` : "";
  useEffect(() => { key.current = newIdempotencyKey(); send.reset(); }, [targetKey]);
  const [done, setDone] = useState<number | null>(null);
  const auth = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  // Only SENDING asks for a verified e-mail (the access token's `email_verified`); the preview does not.
  const notVerified = isEmailVerificationRequired(preview.error) || isEmailVerificationRequired(send.error);
  const limited = isEmailLimitReached(send.error);
  const unpublished = isEmailNotPublished(send.error);
  const confirm = (): void => {
    if (!target || send.isPending) return;
    send.mutate({ target, idempotencyKey: key.current }, {
      onSuccess: (batch) => { setDone(batch.queued); onSent(batch.queued); },
      // 409 other than «not published» is the key reused for another request: the next confirmation is a new intent.
      onError: (error) => { if (error instanceof ApiError && error.status === 409 && !isEmailNotPublished(error)) key.current = newIdempotencyKey(); }
    });
  };
  /** Back from verifying: the old token still says `email_verified: false`, so the session is renewed BEFORE asking again. */
  const verified = async (): Promise<void> => {
    setRefreshing(true);
    await auth.refreshSession();
    setRefreshing(false);
    send.reset();
    void preview.refetch();
    confirm();
  };
  const limits = preview.data?.limits;
  const quotaText = limits ? `${t("guests.email.errors.limit", { perDay: limits.perDayRemaining, perCelebration: limits.perCelebrationRemaining })}${send.error instanceof ApiError && send.error.retryAfterSeconds ? ` ${t("guests.email.errors.limitWait", { time: waitLabel(send.error.retryAfterSeconds * 1000) })}` : ""}` : t("guests.email.errors.limitPlain");
  const title = done !== null ? t("guests.email.summary.title") : notVerified ? t("guests.email.gate.title") : target ? t("guests.email.summary.title") : t("guests.email.chooseTitle");
  const eligible = preview.data?.eligible ?? 0;
  return (
    <Modal visible transparent animationType={overlayAnimation("fade")} accessibilityLabel={title} onRequestClose={send.isPending ? () => undefined : onClose}>
      <View style={[styles.overlay, centered ? { justifyContent: "center" } : { justifyContent: "flex-end", padding: 0 }]}>
        <OverlayEnter from="down">
          <View accessibilityViewIsModal testID="send-email-sheet" style={{ width: "100%", maxWidth: 560, maxHeight: Math.round(height * 0.92), alignSelf: "center", backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, ...(centered ? { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg } : {}), padding: spacing[5], gap: spacing[4] }}>
            <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{title}</Text>
            <ScrollView tabIndex={0} accessibilityLabel={title} style={{ flexShrink: 1, minHeight: 0 }} contentContainerStyle={{ gap: spacing[4] }} keyboardShouldPersistTaps="handled">
              {done !== null ? (
                <Notice kind="success"><Text testID="send-done" accessibilityLiveRegion="polite" style={styles.body}>{t("guests.email.sent", { count: done })}</Text></Notice>
              ) : notVerified ? (
                <View testID="verify-gate" style={{ gap: spacing[3] }}>
                  <Text style={styles.body}>{t("guests.email.gate.body")}</Text>
                  <Text style={styles.muted}>{t("guests.email.gate.kept")}</Text>
                </View>
              ) : !target ? (
                <View style={{ gap: spacing[3] }}>
                  <Text style={styles.body}>{t("guests.email.chooseIntro")}</Text>
                  <Option testID="audience-all" icon="guests" title={t("guests.email.all")} hint={t("guests.email.allHint")} onPress={() => onChoose({ audience: "ALL" })} />
                  <Option testID="audience-pending" icon="clock" title={t("guests.email.pending")} hint={t("guests.email.pendingHint")} onPress={() => onChoose({ audience: "PENDING" })} />
                  <Option testID="audience-one" icon="check" title={t("guests.email.oneByOne")} hint={t("guests.email.oneByOneHint")} onPress={() => onChoose("oneByOne")} />
                </View>
              ) : preview.isPending ? (
                <Text testID="summary-loading" accessibilityLiveRegion="polite" style={styles.body}>{t("guests.email.summary.loading")}</Text>
              ) : preview.isError ? (
                <FailureNotice error={preview.error} onRetry={() => { void preview.refetch(); }} texts={{ offline: t("guests.email.errors.offline"), unavailable: t("guests.email.errors.unavailable") }} />
              ) : (
                <>
                  <SummaryBody preview={preview.data} />
                  {limited ? <Notice kind="error"><Text testID="send-limit" accessibilityLiveRegion="polite" style={styles.body}>{quotaText}</Text></Notice>
                    : unpublished ? <Notice kind="error"><Text testID="send-unpublished" accessibilityLiveRegion="polite" style={styles.body}>{t("guests.email.errors.notPublished")}</Text></Notice>
                    : <FailureNotice error={send.error} onRetry={confirm} texts={{ offline: t("guests.email.errors.offline"), unavailable: t("guests.email.errors.unavailable") }} />}
                </>
              )}
            </ScrollView>
            <View style={styles.row}>
              {done !== null ? <ActionButton icon="check" label={t("guests.email.close")} onPress={onClose} testID="send-close" />
                : notVerified ? (
                  <>
                    <ActionButton icon="invitation" label={t("guests.email.gate.action")} onPress={() => { if (target) onVerify(target); }} testID="verify-email" />
                    <ActionButton icon="refresh" variant="secondary" label={t("guests.email.gate.retry")} busy={refreshing || send.isPending} onPress={() => { void verified(); }} testID="verify-retry" />
                    <TextAction label={t("guests.email.gate.later")} onPress={onClose} testID="verify-later" />
                  </>
                ) : limited ? <ActionButton icon="close" variant="secondary" label={t("guests.email.close")} onPress={onClose} testID="send-close-limit" />
                : unpublished ? (
                  <>
                    <ActionButton icon="arrow" label={t("guests.email.errors.publish")} onPress={onPublish} testID="send-publish" />
                    <ActionButton icon="close" variant="secondary" label={t("guests.email.summary.cancel")} onPress={onClose} testID="send-cancel" />
                  </>
                ) : target && preview.data ? (
                  <>
                    <ActionButton icon="invitation" label={send.isPending ? t("guests.email.summary.sending") : t("guests.email.summary.confirm", { count: eligible })} busy={send.isPending} disabled={eligible === 0} onPress={confirm} testID="send-confirm" />
                    <ActionButton icon="close" variant="secondary" label={t("guests.email.summary.cancel")} disabled={send.isPending} onPress={onClose} testID="send-cancel" />
                  </>
                ) : <ActionButton icon="close" variant="secondary" label={target ? t("guests.email.summary.cancel") : t("guests.email.close")} onPress={onClose} testID="send-cancel" />}
            </View>
          </View>
        </OverlayEnter>
      </View>
    </Modal>
  );
}
