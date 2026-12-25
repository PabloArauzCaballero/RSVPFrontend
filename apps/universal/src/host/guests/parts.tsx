import { useBackOnline } from "../../offline/offline-context";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { radius, spacing } from "@rsvp/design-tokens";
import { Avatar, Chip, PressFeedback, SkeletonList, fonts, useColors, type ChipTone } from "@rsvp/ui";
import { formatCelebrationDate } from "@rsvp/i18n";
import type { ProjectionFreshness, RsvpStatus } from "@rsvp/query-hooks";
import { useAccessibilityHint } from "../../platform/a11y-hint";
import { useLocale, useT } from "../../platform/providers";
import { HOST_ROUTES, withCelebration } from "../routes";
import { CreationInDoubt, creationInDoubt, type CreatedIn } from "../creation-notice";
import { ActionButton, ErrorNotice, Notice, useStyles, type ScreenBack } from "../ui";
import { classifyFailure } from "./failure";

const MIN_TOUCH = 44;
const fontFamily = fonts.sans;

/** The way back from a screen under «Quién viene» (form, import, groups, settings, a guest's detail): the standard control above the title. */
export function useGuestsBack(celebrationId: string | undefined, onNavigate: (href: string) => void): ScreenBack {
  const t = useT();
  return { label: t("host.tabs.guests"), accessibilityLabel: t("guests.form.back"), onPress: () => onNavigate(withCelebration(HOST_ROUTES.guests, celebrationId)) };
}

/** A quiet action: ink text, underlined, 44 px tall. For the third and fourth actions of a screen so the primary one stays alone. */
export function TextAction({ label, onPress, testID, disabled = false, accessibilityLabel }: { readonly label: string; readonly onPress: () => void; readonly testID?: string; readonly disabled?: boolean; /** The name a screen reader says, when the visible word alone does not say what it acts on. */ readonly accessibilityLabel?: string }): ReactNode {
  const palette = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} aria-disabled={disabled} disabled={disabled} onPress={onPress} {...(testID ? { testID } : {})}
      style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 0, opacity: disabled ? 0.5 : 1 }}>
      <Text style={{ color: palette.primary, fontWeight: "600", fontSize: 15, textDecorationLine: "underline", fontFamily }}>{label}</Text>
    </Pressable>
  );
}

/**
 * Progressive disclosure ("Más opciones"): what most people never need stays closed. The children mount only when opened,
 * so a closed block makes no requests. The button reports `aria-expanded`.
 */
export function MoreOptions({ label, testID, children }: { readonly label: string; readonly testID?: string; readonly children: ReactNode }): ReactNode {
  const palette = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: spacing[3] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} aria-expanded={open} onPress={() => setOpen((current) => !current)} {...(testID ? { testID } : {})}
        style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[2], alignSelf: "flex-start", paddingHorizontal: spacing[1] }}>
        <Text style={{ color: palette.primary, fontWeight: "600", fontSize: 15, fontFamily }}>{label}</Text>
        <View style={{ width: 8, height: 8, marginTop: open ? 3 : -3, borderRightWidth: 2, borderBottomWidth: 2, borderColor: palette.primary, transform: [{ rotate: open ? "225deg" : "45deg" }] }} />
      </Pressable>
      {open ? <View style={{ gap: spacing[4] }}>{children}</View> : null}
    </View>
  );
}

/**
 * The backend answers a rejected value in English ("Provide name (1–200 characters)") with the offending `field`.
 * The text shown is ours, chosen by that field; the server's sentence is never put on screen.
 */
export function validationMessage(error: ApiError, t: ReturnType<typeof useT>): string {
  const field = (error.problem as { readonly field?: unknown } | undefined)?.field;
  const known = typeof field === "string" && VALIDATION_FIELDS.includes(field) ? field : null;
  return known ? t(`guests.errors.invalidField.${known}`) : t("guests.errors.invalid");
}
const VALIDATION_FIELDS: readonly string[] = ["name", "email", "phone", "contact", "allowedCompanions", "groupId", "locale", "retentionDays", "csv"];

/**
 * Error with the way out: 429 says how long to wait, a down service or no network says so and offers the retry,
 * and the other statuses (401/403/404/409/422) keep the system notice. The state is never lost: the retry re-asks.
 */
export function FailureNotice({ error, onRetry, onReload, texts, createdIn }: { /** The form creates something: after a lost answer it may exist already, so there is no «Reintentar» either, unless the screen looks first (`pasted`). */ readonly createdIn?: CreatedIn; readonly error: unknown; readonly onRetry?: () => void; readonly onReload?: () => void; /** Replaces the wording of the two network failures where «lo que escribiste» does not fit (a send has nothing typed). */ readonly texts?: { readonly offline?: string; readonly unavailable?: string } }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const back = useBackOnline(error);
  if (!error) return null;
  const doubt = createdIn ? creationInDoubt(error) : null;
  if (createdIn && doubt) return <CreationInDoubt error={error} state={doubt} createdIn={createdIn} {...(createdIn === "pasted" && onRetry ? { onRetry } : {})} />;
  // Not where the caller words the failure itself: a read, or a send with nothing typed.
  if (back && !texts) return <Notice><Text style={styles.body}>{t("host.errors.backTyped")}</Text></Notice>;
  const failure = classifyFailure(error);
  if (failure.kind === "api" && error instanceof ApiError && (error.status === 400 || error.status === 422)) return <Notice kind="error"><Text style={styles.body}>{validationMessage(error, t)}</Text></Notice>;
  if (failure.kind === "api") return <ErrorNotice error={error} onReload={onReload ?? onRetry} />;
  const text = failure.kind === "rateLimited" ? (failure.waitSeconds ? t("guests.errors.rateLimitedWait", { seconds: failure.waitSeconds }) : t("guests.errors.rateLimited")) : failure.kind === "unavailable" ? texts?.unavailable ?? t("guests.errors.unavailable") : texts?.offline ?? t("guests.errors.offline");
  return <Notice kind="error"><Text style={styles.body}>{text}</Text>{onRetry ? <ActionButton icon="refresh" variant="secondary" label={t("guests.list.retry")} onPress={onRetry} /> : null}</Notice>;
}

/** A failed read: the notice plus an explicit retry (the notice itself already offers one for network and rate-limit failures). */
export function RetryNotice({ error, onRetry, onReload }: { readonly error: unknown; readonly onRetry: () => void; readonly onReload?: () => void }): ReactNode {
  const t = useT();
  const own = classifyFailure(error).kind !== "api";
  // It is a read: nothing was typed, so it does not promise to keep it.
  const texts = { offline: t("host.errors.networkLoad"), unavailable: t("host.errors.serverLoad") };
  return <View style={{ gap: spacing[2] }}><FailureNotice error={error} texts={texts} onRetry={onRetry} {...(onReload ? { onReload } : {})} />{own ? null : <ActionButton icon="refresh" variant="secondary" label={t("guests.list.retry")} onPress={onRetry} />}</View>;
}

/**
 * Eventual consistency, said out loud (REQ-F17-04): when the read model was last updated and, if events are
 * still waiting to be applied, that the numbers may lag. Times are shown in the celebration zone.
 */
export function FreshnessLine({ freshness, timeZone, now = Date.now(), onRefresh }: { readonly freshness: ProjectionFreshness; readonly timeZone: string; readonly now?: number; readonly onRefresh?: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const lagSeconds = freshness.oldestPendingAt ? Math.max(0, Math.round((now - Date.parse(freshness.oldestPendingAt)) / 1000)) : 0;
  return (
    <View style={{ gap: spacing[2] }} accessibilityLiveRegion="polite" testID="freshness">
      <Text style={styles.muted}>{freshness.updatedAt ? t("guests.fresh.updated", { date: formatCelebrationDate(freshness.updatedAt, { locale, timeZone }) }) : t("guests.fresh.never")}</Text>
      {/* V58 · numbers that catch up a few seconds late are normal, not a failure: an information notice, never the red error one. */}
      {freshness.stale || freshness.pendingEvents > 0 ? <Notice>{freshness.stale ? t("guests.fresh.stale", { seconds: lagSeconds }) : t("guests.fresh.lag", { count: freshness.pendingEvents })}</Notice> : null}
      {onRefresh ? <View style={{ alignSelf: "flex-start" }}><ActionButton icon="refresh" variant="secondary" label={t("guests.fresh.refresh")} onPress={onRefresh} testID="freshness-refresh" /></View> : null}
    </View>
  );
}

const STATUS_TONE: Readonly<Record<RsvpStatus, ChipTone>> = { CONFIRMED: "yes", DECLINED: "no", PENDING: "wait" };

/** The word always accompanies the colour: status is never colour alone. */
export function StatusBadge({ status }: { readonly status: RsvpStatus }): ReactNode {
  const t = useT();
  return <Chip tone={STATUS_TONE[status]}>{t(`guests.status.${status}`)}</Chip>;
}

export const REQUIRED_ISSUES = ["companions", "tooLong", "required", "email", "contact", "phone"] as const;
/** Zod issue codes from @rsvp/forms → translated field errors. */
export function formErrors(issues: readonly { path: (string | number)[]; message: string }[], t: ReturnType<typeof useT>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = String(issue.path[0]);
    if (!(field in errors)) errors[field] = t(`guests.form.errors.${(REQUIRED_ISSUES as readonly string[]).includes(issue.message) ? issue.message : "required"}`);
  }
  return errors;
}

/** A compact picker for long option lists (many family groups): one 44 px trigger that names the current choice and opens a scrollable list. */
export function CompactPicker({ label, value, options, onChange, testID }: { readonly label: string; readonly value: string; readonly options: readonly { readonly value: string; readonly label: string }[]; readonly onChange: (value: string) => void; readonly testID?: string }): ReactNode {
  const palette = useColors();
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value)?.label ?? options[0]?.label ?? "";
  return (
    <View style={{ gap: spacing[2] }}>
      <Text style={{ color: palette.text, fontSize: 14, fontWeight: "600", fontFamily }}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current}`} aria-haspopup="listbox" aria-expanded={open} onPress={() => setOpen((state) => !state)} {...(testID ? { testID } : {})}
        style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing[3], paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, backgroundColor: palette.surface }}>
        <Text numberOfLines={2} style={{ flex: 1, color: palette.text, fontSize: 16, fontFamily }}>{current}</Text>
        <View style={{ width: 8, height: 8, marginTop: open ? 3 : -3, borderRightWidth: 2, borderBottomWidth: 2, borderColor: palette.primary, transform: [{ rotate: open ? "225deg" : "45deg" }] }} />
      </Pressable>
      {open ? (
        <View style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, backgroundColor: palette.surface, maxHeight: 264, overflow: "hidden" }}>
          <ScrollView accessibilityRole="radiogroup" accessibilityLabel={label}>
            {options.map((option) => (
              <Pressable key={option.value} accessibilityRole="radio" aria-checked={option.value === value} accessibilityLabel={option.label} onPress={() => { onChange(option.value); setOpen(false); }}
                style={{ minHeight: MIN_TOUCH, justifyContent: "center", paddingHorizontal: spacing[3], paddingVertical: spacing[2], backgroundColor: option.value === value ? palette.primaryMuted : palette.surface }}>
                <Text style={{ color: palette.text, fontSize: 16, fontWeight: option.value === value ? "600" : "400", fontFamily }}>{option.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** Placeholder with the shape of a guest row (avatar, two lines, status), so loading never moves the page. */
export function GuestListSkeleton({ count = 5 }: { readonly count?: number }): ReactNode {
  const t = useT();
  return <SkeletonList count={count} row={{ minHeight: GUEST_ROW_HEIGHT }} label={t("guests.loading")} />;
}

export const GUEST_ROW_HEIGHT = 84;

const NARROW = 480;

/**
 * One guest of a list: avatar, name, a line of detail and the answer. The whole row is one 68 px target with press feedback. On a phone the answer goes under the name, before the contact, so long names keep their width.
 * `select` (a checkbox) and `footer` (the e-mail line with its own buttons) sit OUTSIDE the press target: a button inside a button is invalid on web and unreliable for screen readers.
 * The row has NO `accessibilityLabel`: its name is its own visible text (name, detail, answer), so it always contains what is on screen
 * (WCAG 2.5.3 Label in Name, axe `label-content-name-mismatch`; W6-10) and voice control reaches it by the words shown. What a press
 * does (`hint`: open the guest, or pick them) is said after the name: `accessibilityHint` on iOS/Android, `aria-describedby` on the web.
 */
export function GuestRow({ name, detail, status, hint, onPress, extra, select, footer }: { readonly name: string; readonly detail?: string; readonly status: RsvpStatus; /** What a press does, without the name (it is already the row's name). */ readonly hint: string; readonly onPress: () => void; readonly extra?: ReactNode; readonly select?: ReactNode; readonly footer?: ReactNode }): ReactNode {
  const styles = useStyles();
  const described = useAccessibilityHint(hint);
  const narrow = useWindowDimensions().width < NARROW;
  // On a phone the row loses 8 px on each side and a footer sits right under the name, not after a full row of padding (M2).
  const inset = select ? spacing[2] : narrow ? spacing[4] : spacing[6];
  const avatar = narrow ? 40 : 44;
  const gap = narrow ? spacing[3] : spacing[4];
  const main = (
    <PressFeedback {...described.props} onPress={onPress} hoverTint>
      <View style={{ flexDirection: "row", alignItems: "center", gap, minHeight: footer ? undefined : GUEST_ROW_HEIGHT, paddingTop: narrow && footer ? spacing[3] : spacing[4], paddingBottom: footer ? (narrow ? 0 : spacing[1]) : spacing[4], paddingHorizontal: inset }}>
        <Avatar name={name} size={avatar} />
        <View style={{ flex: 1, minWidth: 0, gap: spacing[1] }}>
          <Text style={styles.itemTitle} numberOfLines={2}>{name}</Text>
          {/* AN-1 · on a phone the answer shares the line of the contact, so three people fit under the search instead of two. */}
          {narrow ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}><StatusBadge status={status} />{detail ? <Text style={[styles.muted, { flexShrink: 1, minWidth: 0 }]} numberOfLines={1}>{detail}</Text> : null}</View>
            : detail ? <Text style={styles.muted} numberOfLines={1}>{detail}</Text> : null}
          {extra}
        </View>
        {narrow ? null : <StatusBadge status={status} />}
      </View>
    </PressFeedback>
  );
  if (!select && !footer) return <>{main}{described.node}</>;
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: select ? spacing[3] : 0 }}>
        {select}
        <View style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>{main}</View>
      </View>
      {described.node}
      {footer ? <View style={{ paddingLeft: (select ? spacing[3] + MIN_TOUCH + spacing[2] : inset) + avatar + gap, paddingRight: narrow ? spacing[4] : spacing[6] }}>{footer}</View> : null}
    </View>
  );
}

/** The answer filter as 44 px chips that wrap onto a second line on a phone: nothing is ever cut off without a cue. */
export function StatusFilter({ label, options, value, onChange }: { readonly label: string; readonly options: readonly { readonly value: string; readonly label: string }[]; readonly value: string; readonly onChange: (value: string) => void }): ReactNode {
  const styles = useStyles();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
      {options.map((option) => (
        <Pressable key={option.value} accessibilityRole="radio" aria-checked={value === option.value} accessibilityLabel={option.label} onPress={() => onChange(option.value)} style={[styles.navItem, value === option.value && styles.navItemCurrent]}>
          <Text style={[styles.label, value === option.value && { fontWeight: "600" }]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Placeholder for a settings or detail block: a few text rows, no avatar. Replaces the spinner so the page keeps its height. */
export function BlockSkeleton({ count = 3 }: { readonly count?: number }): ReactNode {
  const t = useT();
  return <SkeletonList count={count} row={{ minHeight: 56, avatar: false, trailing: false }} label={t("guests.loading")} />;
}
