import { useEffect, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { Button, Chip, Stagger, useColors } from "@rsvp/ui";
import { ApiError } from "@rsvp/api-client";
import { formatCelebrationDate, timeZoneName } from "@rsvp/i18n";
import { useAvailability, useDecideBooking, useProviderBookings, useSetAvailability, type Blackout, type Provider } from "@rsvp/query-hooks";
import type { Translate } from "@rsvp/i18n";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { ActionButton, ConfirmDialog, DateInput, EmptyState, Field, TimeInput, OverflowMenu, PageIntro, Notice, Section, ToggleChip, useStyles } from "../host/ui";
import { PortalErrorNotice as ErrorNotice } from "./errors";
import { TIME, blackoutProblem, validCapacity } from "./agenda-rules";
import { PortalScreen, usePortalHeader } from "./frame";
import { useSingleMutation } from "../platform/single-flight";
import { RowsSkeleton } from "./parts";


/** A calendar day (YYYY-MM-DD, no zone) as people read it: «lunes, 30 de noviembre de 2026». */
const dayLabel = (day: string, locale: string): string => new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));

/** A blocked day or span as people read it (V73): «24 dic 2026» or «Del 24 dic 2026 al 31 dic 2026», never «2026-12-24 → 2026-12-31». */
const shortDay = (day: string, locale: string): string => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
export function blackoutLabel(item: Blackout, locale: string, t: Translate): string {
  const span = item.end && item.end !== item.start ? t("portal.agenda.blackoutRange", { from: shortDay(item.start, locale), to: shortDay(item.end, locale) }) : shortDay(item.start, locale);
  return item.reason ? `${span} · ${item.reason}` : span;
}

/** D9/D10 · Availability rules and blackouts (the public calendar is computed from them), and the date requests received. */
function Agenda({ provider }: { readonly provider: Provider }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const locale = useLocale();
  const client = useApiClient();
  const availability = useAvailability(client, provider.id);
  const save = useSetAvailability(client, provider.id);
  const saveOnce = useSingleMutation(save);
  const bookings = useProviderBookings(client, provider.id);
  const decide = useDecideBooking(client, provider.id);
  const decideOnce = useSingleMutation(decide);
  const [capacity, setCapacity] = useState("1");
  const [days, setDays] = useState<readonly number[]>([1, 2, 3, 4, 5]);
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("20:00");
  const [blackouts, setBlackouts] = useState<readonly Blackout[]>([]);
  const [newDate, setNewDate] = useState("");
  const [newEnd, setNewEnd] = useState("");
  const [newReason, setNewReason] = useState("");
  const [asking, setAsking] = useState<{ readonly id: string; readonly action: "reject" | "cancel" } | null>(null);
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [notice, setNotice] = useState<{ kind: "success" | "info"; text: string } | null>(null);

  const loaded = availability.data;
  useEffect(() => {
    if (!loaded) return;
    setCapacity(String(loaded.capacityPerDay));
    const rule = loaded.rules[0];
    if (rule) { setDays(rule.weekdays); setStart(rule.start); setEnd(rule.end); }
    setBlackouts(loaded.blackouts ?? []);
  }, [loaded]);

  const addBlackout = (): void => {
    const problem = blackoutProblem(newDate.trim(), newEnd, blackouts);
    if (problem) return setErrors([t(`portal.agenda.${problem}`)]);
    setErrors([]);
    setBlackouts((current) => [...current, { start: newDate.trim(), ...(newEnd.trim() ? { end: newEnd.trim() } : {}), ...(newReason.trim() ? { reason: newReason.trim() } : {}) }].sort((a, b) => a.start.localeCompare(b.start)));
    setNewDate(""); setNewEnd(""); setNewReason("");
  };
  const submit = (): void => {
    const found: string[] = [];
    const slots = Number(capacity);
    if (!validCapacity(capacity)) found.push(t("portal.agenda.capacityInvalid"));
    if (!TIME.test(start) || !TIME.test(end)) found.push(t("portal.agenda.timeInvalid"));
    else if (end <= start) found.push(t("portal.agenda.rangeInvalid"));
    setErrors(found);
    if (found.length) return;
    setNotice(null);
    saveOnce({ capacityPerDay: slots, rules: days.length ? [{ weekdays: [...days].sort(), start, end }] : [], blackouts }, { onSuccess: () => setNotice({ kind: "success", text: t("portal.agenda.saved") }) });
  };
  usePortalHeader({ label: save.isPending ? t("portal.agenda.saving") : t("portal.agenda.save"), busy: save.isPending, disabled: save.isPending, onPress: submit, testID: "agenda-save" });
  const resolve = (bookingId: string, action: "confirm" | "reject" | "cancel"): void => {
    setNotice(null);
    decideOnce({ bookingId, action }, {
      onSuccess: () => setNotice({ kind: "success", text: t("portal.agenda.decided") }),
      onError: (error) => { if (error instanceof ApiError && error.status === 409) setNotice({ kind: "info", text: t("portal.agenda.stale") }); }
    });
  };
  const conflict = decide.error instanceof ApiError && decide.error.status === 409;
  const weekdayLabels = t("portal.agenda.weekday", { returnObjects: true } as never) as unknown as readonly string[];
  const labelOf = (day: number): string => (Array.isArray(weekdayLabels) ? weekdayLabels[day] : undefined) ?? String(day);

  const shownBookings = bookings.data?.pages.flatMap((page) => page.items) ?? [];
  const pending = shownBookings.filter((booking) => booking.status === "REQUESTED").length;
  // With more pages still on the server the count is a lower bound, and the heading says so (PF-2).
  const pendingTitle = bookings.hasNextPage ? t("portal.agenda.bookingsPendingAtLeast", { count: pending }) : t("portal.agenda.bookingsPending", { count: pending });
  const listFailed = bookings.isError && !bookings.isFetchNextPageError;
  return (
    <View style={{ gap: spacing[8] }}>
      <PageIntro>{t("portal.agenda.intro", { zone: timeZoneName(provider.timeZone, locale) })}</PageIntro>
      {notice ? <Notice kind={notice.kind}>{notice.text}</Notice> : null}
      <View style={{ gap: spacing[1] }}><Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{pending > 0 ? pendingTitle : t("portal.agenda.bookings")}</Text>
        {bookings.isPending ? <RowsSkeleton count={2} minHeight={120} trailing /> : listFailed ? <ErrorNotice error={bookings.error} onReload={() => { void bookings.refetch(); }} /> : shownBookings.length === 0 ? <EmptyState illustration="freeAgenda" title={t("portal.agenda.bookingsEmptyTitle")} body={t("portal.agenda.bookingsEmpty")} /> : <Stagger>{[...shownBookings].sort((a, b) => Number(b.status === "REQUESTED") - Number(a.status === "REQUESTED")).map((booking) => {
          const busy = decide.isPending && decide.variables?.bookingId === booking.id ? decide.variables.action : null;
          return (
            <View key={booking.id} style={{ gap: spacing[2], paddingVertical: spacing[5], borderTopWidth: 1, borderTopColor: palette.border }} testID={`booking-${booking.id}`}>
              <View style={[styles.row, { justifyContent: "space-between", alignItems: "center", flexWrap: "nowrap" }]}>
                <Text style={[styles.subtitle, { flex: 1 }]}>{t("portal.agenda.date", { date: dayLabel(booking.date, locale) })}</Text>
                <Chip tone={booking.status === "CONFIRMED" ? "yes" : booking.status === "REQUESTED" ? "maybe" : "no"}>{t(`portal.agenda.status.${booking.status}`)}</Chip>
              </View>
              <Text style={styles.muted}>{t("portal.agenda.expires", { when: formatCelebrationDate(booking.expiresAt, { locale, timeZone: provider.timeZone }) })}</Text>
              {booking.status === "REQUESTED" || booking.status === "CONFIRMED" ? (
                <View style={[styles.row, { alignItems: "center" }]}>
                  {booking.status === "REQUESTED" ? <ActionButton icon="check" variant="secondary" label={t("portal.agenda.confirm")} busy={busy === "confirm"} disabled={busy !== null} onPress={() => resolve(booking.id, "confirm")} testID={`confirm-${booking.id}`} /> : null}
                  <OverflowMenu label={t("portal.agenda.rowMenu", { date: dayLabel(booking.date, locale) })} items={[booking.status === "REQUESTED" ? { key: "reject", label: t("portal.agenda.reject"), destructive: true, disabled: busy !== null, onPress: () => setAsking({ id: booking.id, action: "reject" }) } : { key: "cancel", label: t("portal.agenda.cancel"), destructive: true, disabled: busy !== null, onPress: () => setAsking({ id: booking.id, action: "cancel" }) }]} />
                </View>
              ) : null}
            </View>
          );
        })}</Stagger>}
        {bookings.isFetchNextPageError ? <ErrorNotice error={bookings.error} onRetry={() => { void bookings.fetchNextPage(); }} /> : null}
        {bookings.hasNextPage ? <ActionButton icon="arrow" variant="secondary" label={t("portal.agenda.bookingsMore")} busy={bookings.isFetchingNextPage} disabled={bookings.isFetchingNextPage} onPress={() => { void bookings.fetchNextPage(); }} testID="bookings-more" /> : null}
        {decide.isError && !conflict ? <ErrorNotice error={decide.error} onRetry={() => { if (decide.variables) decideOnce(decide.variables); }} /> : null}
      </View>
      {availability.isError && !(availability.error instanceof ApiError && availability.error.status === 404) ? <ErrorNotice error={availability.error} onReload={() => { void availability.refetch(); }} /> : null}
      <Section title={t("portal.agenda.scheduleTitle")}>
        <Field label={t("portal.agenda.capacity")} value={capacity} onChange={setCapacity} keyboardType="number-pad" testID="agenda-capacity" />
        <Text style={styles.label}>{t("portal.agenda.weekdays")}</Text>
        <View style={styles.row}>{[0, 1, 2, 3, 4, 5, 6].map((day) => <ToggleChip key={day} on={days.includes(day)} label={labelOf(day)} onPress={() => setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])} testID={`weekday-${day}`} />)}</View>
        <View style={[styles.row, { alignItems: "flex-start" }]}><View style={{ flexGrow: 1, flexBasis: 150 }}><TimeInput label={t("portal.agenda.start")} value={start} onChange={setStart} testID="agenda-start" /></View><View style={{ flexGrow: 1, flexBasis: 150 }}><TimeInput label={t("portal.agenda.end")} value={end} onChange={setEnd} testID="agenda-end" /></View></View>
        <Text accessibilityRole="header" aria-level={2} style={[styles.subtitle, { marginTop: spacing[6] }]}>{t("portal.agenda.blackouts")}</Text>
        {blackouts.map((item, index) => (
          <View key={`${item.start}-${index}`} style={styles.row} testID={`blackout-${item.start}`}><Text style={[styles.body, { flexShrink: 1 }]}>{blackoutLabel(item, locale, t)}</Text><Button variant="ghost" accessibilityLabel={t("portal.agenda.removeBlackout")} state="default" onPress={() => setBlackouts((current) => current.filter((_, position) => position !== index))} testID={`blackout-remove-${item.start}`}>{t("portal.agenda.removeBlackout")}</Button></View>
        ))}
        <View style={[styles.row, { alignItems: "flex-start" }]}><View style={{ flexGrow: 1, flexBasis: 160 }}><DateInput label={t("portal.agenda.blackoutDate")} value={newDate} onChange={setNewDate} testID="blackout-date" /></View><View style={{ flexGrow: 1, flexBasis: 160 }}><DateInput label={t("portal.agenda.blackoutEnd")} value={newEnd} onChange={setNewEnd} testID="blackout-end" /></View><Field label={t("portal.agenda.blackoutReason")} value={newReason} onChange={setNewReason} testID="blackout-reason" /></View>
        <ActionButton icon="plus" variant="secondary" label={t("portal.agenda.addBlackout")} onPress={addBlackout} testID="blackout-add" />
        {errors.length ? <Notice kind="error">{errors.map((message) => <Text key={message} style={styles.body}>{message}</Text>)}</Notice> : null}
        <ErrorNotice error={save.error} onRetry={submit} />
      </Section>
      <ConfirmDialog visible={asking !== null} danger title={asking ? t(`portal.agenda.${asking.action}Title`) : ""} body={asking ? t(`portal.agenda.${asking.action}Body`) : ""} confirmLabel={asking ? t(`portal.agenda.${asking.action}`) : ""} onCancel={() => setAsking(null)} onConfirm={() => { if (asking) resolve(asking.id, asking.action); setAsking(null); }} />
    </View>
  );
}

export function AgendaScreen(): ReactNode {
  const t = useT();
  return <PortalScreen title={t("portal.agenda.title")} current="agenda">{(provider) => <Agenda provider={provider} />}</PortalScreen>;
}
