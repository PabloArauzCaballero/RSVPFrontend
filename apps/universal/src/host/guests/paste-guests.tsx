import { useMemo, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { dialCountry, parsePhone } from "@rsvp/forms";
import { hostGuestsApi, useImportGuests, type CsvReport } from "@rsvp/query-hooks";
import { Enter, useColors } from "@rsvp/ui";
import { useApiClient, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { useUnsavedChangesGuard } from "../leave-guard";
import { HOST_ROUTES, withCelebration } from "../routes";
import { ActionButton, Celebrate, Field, Notice, useStyles } from "../ui";
import { useScreenHeader } from "../gate";
import { csvLimitProblem, MAX_CSV_ROWS } from "./csv-limits";
import { reasonKey } from "./import-reasons";
import { FailureNotice, TextAction } from "./parts";
import { guestListCsv, looksLikeCsv, readGuestLine, readGuestList, repeatedGuests, type PastedGuest, type Repeated } from "./paste-list";

/**
 * AN-5 · «Pega tu lista». Two short moments: the text as the host already has it, and a review where every person is read back with
 * their number complete. Only what the review shows as ready is saved, through the same import as the CSV (one request, its own report).
 */

const SAVED_PAGE = 100;
const MAX_SAVED_PAGES = 50;
/** Rows drawn at once: a list of 1000 is reviewed by its totals and its problems, not by drawing 1000 rows. */
const MAX_READY = 50;
const MAX_FIXES = 20;

type SavedContact = { readonly name: string; readonly phone: string | null; readonly email: string | null };

/** «+591 71234567»: the country is always in sight, because it may have been completed by us. */
function shownPhone(phone: string): string {
  const { country, local } = parsePhone(phone);
  const dial = dialCountry(country)?.dial;
  return dial ? `+${dial} ${local}` : phone;
}

interface Review {
  readonly guests: readonly PastedGuest[];
  /** Null when the current list could not be read: the review says so instead of promising there are no repeats. */
  readonly saved: readonly SavedContact[] | null;
}
interface Outcome { readonly imported: number; readonly failed: readonly { readonly guest: PastedGuest; readonly reason: string }[]; readonly pending: readonly PastedGuest[] }

function outcomeOf(report: CsvReport, sent: readonly PastedGuest[], pending: readonly PastedGuest[]): Outcome {
  return {
    imported: report.importedCount, pending,
    failed: report.errors.flatMap((error) => { const guest = sent[error.line - 2]; return guest ? [{ guest, reason: error.reason }] : []; })
  };
}

export function PasteGuests({ celebrationId, onNavigate, onCsv }: { readonly celebrationId: string; readonly onNavigate: (href: string) => void; readonly onCsv: () => void }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const run = useImportGuests(client, celebrationId);
  const flight = useSingleFlightGate();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const [checking, setChecking] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  /** Repeated people the host wants anyway (a couple that shares a phone). */
  const [kept, setKept] = useState<ReadonlySet<number>>(new Set());
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  useUnsavedChangesGuard(outcome === null && text.trim() !== "");

  const readSaved = async (): Promise<readonly SavedContact[] | null> => {
    try {
      const api = hostGuestsApi(client);
      const all: SavedContact[] = [];
      for (let page = 0; page < MAX_SAVED_PAGES; page += 1) {
        const result = await api.list(celebrationId, { limit: SAVED_PAGE, offset: all.length });
        all.push(...result.items);
        if (result.items.length === 0 || all.length >= result.total) return all;
      }
      return null;
    } catch { return null; }
  };
  const check = async (): Promise<void> => {
    const guests = readGuestList(text);
    if (guests.length === 0) { setProblem(t("guests.paste.empty")); return; }
    if (looksLikeCsv(text)) { setProblem(t("guests.paste.isCsv")); return; }
    if (guests.length > MAX_CSV_ROWS || csvLimitProblem(text) === "fileTooBig") { setProblem(t("guests.paste.tooMany")); return; }
    if (!flight.begin()) return;
    setProblem(""); setChecking(true);
    try { const saved = await readSaved(); setKept(new Set()); setReview({ guests, saved }); } finally { setChecking(false); flight.end(); }
  };
  const readyOf = (current: Review): readonly PastedGuest[] => {
    const repeated = repeatedGuests(current.guests, current.saved ?? []);
    return current.guests.filter((guest) => guest.problem === null && (!repeated.has(guest.line) || kept.has(guest.line)));
  };
  const save = async (): Promise<void> => {
    if (!review || !flight.begin()) return;
    let current = review;
    try {
      // After a failed attempt nobody knows whether the server had already saved them: the list is read again so nobody goes in twice.
      if (run.isError) {
        setChecking(true);
        current = { guests: review.guests, saved: (await readSaved()) ?? review.saved };
        setChecking(false);
        setReview(current);
      }
      const sent = readyOf(current);
      if (sent.length === 0) { run.reset(); return; }
      const report = await run.mutateAsync(guestListCsv(sent));
      setOutcome(outcomeOf(report, sent, current.guests.filter((guest) => guest.problem !== null)));
    } catch { /* `run.error` is shown in the review, with everything still there */ } finally { setChecking(false); flight.end(); }
  };
  const restart = (guests: readonly PastedGuest[]): void => { run.reset(); setOutcome(null); setReview(null); setText(guests.map((guest) => guest.raw).join("\n")); };

  if (outcome) return <PasteOutcome outcome={outcome} onList={() => onNavigate(withCelebration(HOST_ROUTES.guests, celebrationId))} onRestart={restart} />;
  if (review) {
    return <PasteReview review={review} kept={kept} count={readyOf(review).length} busy={run.isPending || checking} error={run.error}
      onKeep={(line) => setKept((current) => new Set([...current, line]))}
      onFix={(line, raw) => setReview({ ...review, guests: review.guests.map((guest) => (guest.line === line ? readGuestLine(raw, line) : guest)) })}
      onEdit={() => { run.reset(); setText(review.guests.map((guest) => guest.raw).join("\n")); setReview(null); }}
      onSave={() => { void save(); }} />;
  }
  return <PasteEntry text={text} problem={problem} busy={checking} onText={(value) => { setText(value); setProblem(""); }} onReview={() => { void check(); }} onCsv={onCsv} />;
}

/** Each moment publishes its one action with `useScreenHeader`: the parts of the moment that leaves are withdrawn before the next one's arrive. */
function PasteEntry({ text, problem, busy, onText, onReview, onCsv }: { readonly text: string; readonly problem: string; readonly busy: boolean; readonly onText: (value: string) => void; readonly onReview: () => void; readonly onCsv: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  useScreenHeader({ actions: <ActionButton icon="arrow" label={busy ? t("guests.paste.checking") : t("guests.paste.review")} busy={busy} onPress={onReview} testID="review-list" /> });
  return (
    <View style={{ gap: spacing[4] }}>
      <View style={[styles.card, { maxWidth: 720 }]}>
        <Field label={t("guests.paste.label")} help={t("guests.paste.help")} placeholder={t("guests.paste.placeholder")} multiline value={text} onChange={onText} error={problem || undefined} testID="paste-input" />
      </View>
      <TextAction label={t("guests.paste.useCsv")} onPress={onCsv} testID="use-csv" />
    </View>
  );
}

function PasteReview({ review, kept, count, busy, error, onKeep, onFix, onEdit, onSave }: {
  readonly review: Review; readonly kept: ReadonlySet<number>; readonly count: number; readonly busy: boolean; readonly error: unknown;
  readonly onKeep: (line: number) => void; readonly onFix: (line: number, raw: string) => void; readonly onEdit: () => void; readonly onSave: () => void;
}): ReactNode {
  const styles = useStyles();
  const t = useT();
  const [all, setAll] = useState(false);
  const repeated = useMemo(() => repeatedGuests(review.guests, review.saved ?? []), [review]);
  const fixes = review.guests.filter((guest) => guest.problem !== null);
  const left = review.guests.filter((guest) => guest.problem === null && repeated.has(guest.line) && !kept.has(guest.line));
  const ready = review.guests.filter((guest) => guest.problem === null && (!repeated.has(guest.line) || kept.has(guest.line)));
  const shown = all ? ready : ready.slice(0, MAX_READY);
  const why = (item: Repeated | undefined): string => (!item ? "" : item.kind === "list" ? t("guests.paste.repeatedLine", { line: item.line }) : t("guests.paste.repeatedSaved", { name: item.name }));
  useScreenHeader({ actions: <ActionButton icon="check" label={busy ? t("guests.paste.saving") : count ? t("guests.paste.save", { count }) : t("guests.paste.saveNone")} busy={busy} disabled={count === 0} onPress={onSave} testID="save-list" /> });
  return (
    <View style={{ gap: spacing[4], maxWidth: 720 }} testID="paste-review">
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" style={styles.subtitle}>{t("guests.paste.reviewTitle")}</Text>
        <Text testID="paste-counts" accessibilityLiveRegion="polite" style={styles.body}>{[t("guests.paste.ready", { count: ready.length }), ...(fixes.length ? [t("guests.paste.toFix", { count: fixes.length })] : []), ...(left.length ? [t("guests.paste.repeated", { count: left.length })] : [])].join(" · ")}</Text>
        <TextAction label={t("guests.paste.edit")} disabled={busy} onPress={onEdit} testID="edit-list" />
      </View>
      <FailureNotice error={error} onRetry={onSave} />
      {review.saved === null ? <Notice testID="paste-unchecked"><Text style={styles.body}>{t("guests.paste.unchecked")}</Text></Notice> : null}
      {fixes.length ? (
        <View style={{ gap: spacing[3] }}>
          <Text accessibilityRole="header" style={styles.label}>{t("guests.paste.fixTitle")}</Text>
          <Text style={styles.muted}>{t("guests.paste.fixBody")}</Text>
          {fixes.slice(0, MAX_FIXES).map((guest) => <FixRow key={guest.line} guest={guest} onFix={onFix} />)}
          {fixes.length > MAX_FIXES ? <Text style={styles.muted}>{t("guests.paste.fixMore", { count: fixes.length - MAX_FIXES })}</Text> : null}
        </View>
      ) : null}
      {left.length ? (
        <View style={{ gap: spacing[3] }}>
          <Text accessibilityRole="header" style={styles.label}>{t("guests.paste.repeatedTitle")}</Text>
          <Rows guests={left.slice(0, MAX_READY)} note={(guest) => why(repeated.get(guest.line))} action={(guest) => <TextAction label={t("guests.paste.keep")} accessibilityLabel={t("guests.paste.keepFor", { name: guest.name })} onPress={() => onKeep(guest.line)} testID={`keep-${guest.line}`} />} />
          {left.length > MAX_READY ? <Text style={styles.muted}>{t("guests.paste.more", { count: left.length - MAX_READY })}</Text> : null}
        </View>
      ) : null}
      {ready.length ? (
        <View style={{ gap: spacing[3] }}>
          <Text accessibilityRole="header" style={styles.label}>{t("guests.paste.readyTitle")}</Text>
          <Rows guests={shown} testID="paste-ready" />
          {ready.length > shown.length ? <TextAction label={t("guests.paste.showAll", { count: ready.length })} onPress={() => setAll(true)} testID="show-all" /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** A line that is not clear yet, corrected in place. It is read again on leaving the field, never on each key (V2). */
function FixRow({ guest, onFix }: { readonly guest: PastedGuest; readonly onFix: (line: number, raw: string) => void }): ReactNode {
  const t = useT();
  const [raw, setRaw] = useState(guest.raw);
  return <Field label={t("guests.import.line", { line: guest.line })} value={raw} onChange={setRaw} onBlur={() => { if (raw !== guest.raw) onFix(guest.line, raw); }} onSubmit={() => { if (raw !== guest.raw) onFix(guest.line, raw); }} error={t(`guests.paste.problems.${guest.problem ?? "contact"}`)} testID={`fix-${guest.line}`} />;
}

function Rows({ guests, note, action, testID }: { readonly guests: readonly PastedGuest[]; readonly note?: (guest: PastedGuest) => string; readonly action?: (guest: PastedGuest) => ReactNode; readonly testID?: string }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  return (
    <View role="list" {...(testID ? { testID } : {})} style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, overflow: "hidden" }}>
      {guests.map((guest, index) => (
        <View key={guest.line} role="listitem" style={[{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing[4], paddingVertical: spacing[3], paddingHorizontal: spacing[4] }, index > 0 ? { borderTopWidth: 1, borderTopColor: palette.border } : null]}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 }}>
            <Text style={styles.itemTitle}>{guest.name}</Text>
            <Text style={[styles.muted, { fontVariant: ["tabular-nums"] }]}>{[guest.phone ? shownPhone(guest.phone) : "", guest.email].filter(Boolean).join(" · ")}</Text>
            {note ? <Text style={styles.muted}>{note(guest)}</Text> : null}
          </View>
          {action?.(guest)}
        </View>
      ))}
    </View>
  );
}

function PasteOutcome({ outcome, onList, onRestart }: { readonly outcome: Outcome; readonly onList: () => void; readonly onRestart: (guests: readonly PastedGuest[]) => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const unsaved = [...outcome.failed.map((item) => item.guest), ...outcome.pending];
  useScreenHeader({ actions: <ActionButton icon="arrow" label={t("guests.import.viewList")} onPress={onList} testID="view-guests" /> });
  return (
    <View style={{ gap: spacing[4], maxWidth: 720 }}>
      <Enter from="down">
        {outcome.imported > 0
          ? <View accessibilityLiveRegion="polite" testID="paste-saved"><Celebrate title={t("guests.paste.saved", { count: outcome.imported })} body={t("guests.import.celebrateBody")} /></View>
          : <Notice kind="error"><Text testID="paste-none-saved" style={styles.body}>{t("guests.paste.noneSaved")}</Text></Notice>}
      </Enter>
      {unsaved.length ? (
        <View style={{ gap: spacing[2] }} testID="paste-unsaved">
          <Text accessibilityRole="header" style={styles.label}>{t("guests.paste.unsaved", { count: unsaved.length })}</Text>
          {outcome.failed.slice(0, MAX_FIXES).map(({ guest, reason }) => <Text key={guest.line} style={styles.body}>{`${guest.name}: ${t(`guests.import.reasons.${reasonKey(reason)}`)}`}</Text>)}
          <View style={styles.row}><ActionButton icon="edit" variant="secondary" label={t("guests.paste.fixUnsaved")} onPress={() => onRestart(unsaved)} testID="fix-unsaved" /></View>
        </View>
      ) : <TextAction label={t("guests.paste.again")} onPress={() => onRestart([])} testID="paste-again" />}
    </View>
  );
}
