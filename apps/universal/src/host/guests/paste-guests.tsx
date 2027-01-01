import { useMemo, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { radius, spacing } from "@rsvp/design-tokens";
import { dialCountry, parsePhone } from "@rsvp/forms";
import { hostGuestsApi, invalidation, useImportGuests, type CsvReport, type ImportKeys } from "@rsvp/query-hooks";
import { Enter, useColors } from "@rsvp/ui";
import { useApiClient, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { HOST_ROUTES, withCelebration } from "../routes";
import { ActionButton, Celebrate, Field, Notice, useStyles } from "../ui";
import { useScreenHeader } from "../gate";
import { csvLimitProblem, MAX_CSV_ROWS } from "./csv-limits";
import { reasonKey } from "./import-reasons";
import { FailureNotice, TextAction } from "./parts";
import { guestListCsv, looksLikeCsv, readGuestLine, readGuestList, repeatedGuests, savedSince, type PastedGuest, type Repeated, type SavedContact } from "./paste-list";

/**
 * AN-5 · «Pega tu lista». Two short moments: the text as the host already has it, and a review where every person is read back with
 * their number complete. Only what the review shows as ready is saved, through the same import as the CSV (one request, its own report).
 */

const SAVED_PAGE = 100;
const MAX_SAVED_PAGES = 50;
/** Rows drawn at once: a list of 1000 is reviewed by its totals and its problems, not by drawing 1000 rows. */
const MAX_READY = 50;
const MAX_FIXES = 20;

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
  /** People of this list that an earlier attempt saved although its answer was lost. */
  readonly recovered: number;
}
interface Outcome { readonly imported: number; readonly failed: readonly { readonly guest: PastedGuest; readonly reason: string }[]; readonly pending: readonly PastedGuest[] }

/** What the host typed, kept while they look at the CSV way in. */
export interface PasteDraft {
  readonly text: string;
  /**
   * PF-4 · a save whose answer was lost, with the list as it was before it (null: it could not be read). While it is here nobody knows
   * who got in, so nothing is sent until the list is read again.
   */
  readonly unconfirmed: { readonly before: readonly SavedContact[] | null } | null;
}
export const EMPTY_PASTE: PasteDraft = { text: "", unconfirmed: null };

function outcomeOf(report: CsvReport, sent: readonly PastedGuest[], pending: readonly PastedGuest[]): Outcome {
  return {
    imported: report.importedCount, pending,
    failed: report.errors.flatMap((error) => { const guest = sent[error.line - 2]; return guest ? [{ guest, reason: error.reason }] : []; })
  };
}

export function PasteGuests({ celebrationId, keys, draft, onDraft, onNavigate, onCsv }: { readonly celebrationId: string; /** V4-d: a retry of the same list repeats its key, so the server saves it once. */ readonly keys: ImportKeys; readonly draft: PasteDraft; readonly onDraft: (change: Partial<PasteDraft>) => void; readonly onNavigate: (href: string) => void; readonly onCsv: () => void }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const run = useImportGuests(client, celebrationId);
  const flight = useSingleFlightGate();
  const [problem, setProblem] = useState("");
  const [checking, setChecking] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  /** The list could not be read after a lost answer: said in the review, and nothing was sent. */
  const [unverified, setUnverified] = useState(false);
  /** Repeated people the host wants anyway (a couple that shares a phone). */
  const [kept, setKept] = useState<ReadonlySet<number>>(new Set());
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  /** `settled`: the list already shows every change the server made. It is a projection, so right after a save it can still be behind. */
  const readSaved = async (): Promise<{ readonly people: readonly SavedContact[]; readonly settled: boolean } | null> => {
    try {
      const api = hostGuestsApi(client);
      const people: SavedContact[] = [];
      let settled = true;
      for (let page = 0; page < MAX_SAVED_PAGES; page += 1) {
        const result = await api.list(celebrationId, { limit: SAVED_PAGE, offset: people.length });
        people.push(...result.items);
        settled = settled && result.freshness.pendingEvents === 0 && !result.freshness.stale;
        if (result.items.length === 0 || people.length >= result.total) return { people, settled };
      }
      return null;
    } catch { return null; }
  };
  const check = async (): Promise<void> => {
    const guests = readGuestList(draft.text);
    if (guests.length === 0) { setProblem(t("guests.paste.empty")); return; }
    if (looksLikeCsv(draft.text)) { setProblem(t("guests.paste.isCsv")); return; }
    if (guests.length > MAX_CSV_ROWS || csvLimitProblem(draft.text) === "fileTooBig") { setProblem(t("guests.paste.tooMany")); return; }
    if (!flight.begin()) return;
    setProblem(""); setChecking(true);
    try {
      const list = await readSaved();
      if (draft.unconfirmed && list?.settled) {
        const { before } = draft.unconfirmed;
        const entered = savedSince(guests, before ?? [], list.people);
        // Whoever got in with the lost answer is now in sight as repeated: from here it is a list like any other, and adding them again on
        // purpose is a new import. While nobody is in sight the server may still be saving them, so it is looked at again before sending.
        if (entered.size > 0) keys.reset();
        if (entered.size > 0 || !before) onDraft({ unconfirmed: null });
      }
      setUnverified(draft.unconfirmed !== null && !list?.settled);
      setKept(new Set()); setReview({ guests, saved: list?.people ?? null, recovered: 0 });
    } finally { setChecking(false); flight.end(); }
  };
  const save = async (): Promise<void> => {
    if (!review || !flight.begin()) return;
    let current = review;
    let wanted = kept;
    try {
      if (draft.unconfirmed) {
        setChecking(true);
        const list = await readSaved();
        setChecking(false);
        if (!list?.settled) { setUnverified(true); return; }
        const { before } = draft.unconfirmed;
        const entered = savedSince(readyOf(current, wanted), before ?? [], list.people);
        if (entered.size > 0) keys.reset();
        // «Agregar igual» was said about the person seen in the review, not about the one who has just been saved.
        wanted = new Set([...wanted].filter((line) => !entered.has(line)));
        // Without the earlier reading they may have been there before, so they show as repeated and are not announced as new.
        current = { ...current, saved: list.people, recovered: current.recovered + (before ? entered.size : 0) };
        run.reset(); onDraft({ unconfirmed: null }); setUnverified(false); setKept(wanted); setReview(current);
      }
      const sent = readyOf(current, wanted);
      const pending = current.guests.filter((guest) => guest.problem !== null);
      if (sent.length === 0) {
        if (current.recovered === 0) return;
        for (const queryKey of invalidation.guestsChanged(celebrationId)) void queryClient.invalidateQueries({ queryKey });
        finish({ imported: current.recovered, failed: [], pending });
        return;
      }
      onDraft({ unconfirmed: { before: current.saved } });
      const csv = guestListCsv(sent);
      const report = await run.mutateAsync({ csv, idempotencyKey: keys.keyFor(csv) });
      const result = outcomeOf(report, sent, pending);
      finish({ ...result, imported: result.imported + current.recovered });
    } catch { /* `run.error` is shown in the review, with everything still there */ } finally { setChecking(false); flight.end(); }
  };
  const finish = (result: Outcome): void => { keys.reset(); onDraft(EMPTY_PASTE); setOutcome(result); };
  const restart = (guests: readonly PastedGuest[]): void => { run.reset(); setOutcome(null); setReview(null); onDraft({ text: asText(guests) }); };

  if (outcome) return <PasteOutcome outcome={outcome} onList={() => onNavigate(withCelebration(HOST_ROUTES.guests, celebrationId))} onRestart={restart} />;
  if (review) {
    return <PasteReview review={review} kept={kept} busy={run.isPending || checking} error={run.error} unverified={unverified}
      onKeep={(line) => setKept((current) => new Set([...current, line]))}
      onFix={(line, raw) => setReview({ ...review, guests: review.guests.map((guest) => (guest.line === line ? readGuestLine(raw, line) : guest)) })}
      onEdit={() => { run.reset(); onDraft({ text: asText(review.guests) }); setReview(null); }}
      onSave={() => { void save(); }} />;
  }
  return <PasteEntry text={draft.text} problem={problem} busy={checking} onText={(text) => { onDraft({ text }); setProblem(""); }} onReview={() => { void check(); }} onCsv={onCsv} />;
}

const asText = (guests: readonly PastedGuest[]): string => guests.map((guest) => guest.raw).join("\n");

/** Who would be saved right now: clear lines, without the repeated ones the host did not ask for. */
function readyOf(review: Review, kept: ReadonlySet<number>): readonly PastedGuest[] {
  const repeated = repeatedGuests(review.guests, review.saved ?? []);
  return review.guests.filter((guest) => guest.problem === null && (!repeated.has(guest.line) || kept.has(guest.line)));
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

function PasteReview({ review, kept, busy, error, unverified, onKeep, onFix, onEdit, onSave }: {
  readonly review: Review; readonly kept: ReadonlySet<number>; readonly busy: boolean; readonly error: unknown; readonly unverified: boolean;
  readonly onKeep: (line: number) => void; readonly onFix: (line: number, raw: string) => void; readonly onEdit: () => void; readonly onSave: () => void;
}): ReactNode {
  const styles = useStyles();
  const t = useT();
  const [all, setAll] = useState(false);
  const repeated = useMemo(() => repeatedGuests(review.guests, review.saved ?? []), [review]);
  const fixes = review.guests.filter((guest) => guest.problem !== null);
  const left = review.guests.filter((guest) => guest.problem === null && repeated.has(guest.line) && !kept.has(guest.line));
  const ready = readyOf(review, kept);
  const count = ready.length;
  const shown = all ? ready : ready.slice(0, MAX_READY);
  const why = (item: Repeated | undefined): string => (!item ? "" : item.kind === "list" ? t("guests.paste.repeatedLine", { line: item.line }) : t("guests.paste.repeatedSaved", { name: item.name }));
  // Why nothing was saved is said next to the button that was pressed: whoever reviewed down to the last row would never see it at the top.
  // That button is the way to try again; only when it has nobody to save does the notice bring its own.
  const failure = unverified
    ? <Notice kind="error" testID="paste-unverified"><Text style={styles.body}>{t("guests.paste.unverified")}</Text>{count === 0 ? <ActionButton icon="refresh" variant="secondary" label={t("guests.list.retry")} busy={busy} onPress={onSave} testID="paste-verify" /> : null}</Notice>
    : error ? <View testID="paste-failed"><FailureNotice createdIn="pasted" error={error} {...(count === 0 ? { onRetry: onSave } : {})} /></View> : null;
  useScreenHeader({ status: failure, actions: <ActionButton icon="check" label={busy ? t("guests.paste.saving") : count ? t("guests.paste.save", { count }) : t("guests.paste.saveNone")} busy={busy} disabled={count === 0} onPress={onSave} testID="save-list" /> });
  return (
    <View style={{ gap: spacing[4], maxWidth: 720 }} testID="paste-review">
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" style={styles.subtitle}>{t("guests.paste.reviewTitle")}</Text>
        <Text testID="paste-counts" accessibilityLiveRegion="polite" style={styles.body}>{[t("guests.paste.ready", { count: ready.length }), ...(fixes.length ? [t("guests.paste.toFix", { count: fixes.length })] : []), ...(left.length ? [t("guests.paste.repeated", { count: left.length })] : [])].join(" · ")}</Text>
        <TextAction label={t("guests.paste.edit")} disabled={busy} onPress={onEdit} testID="edit-list" />
      </View>
      {review.saved === null && !unverified ? <Notice testID="paste-unchecked"><Text style={styles.body}>{t("guests.paste.unchecked")}</Text></Notice> : null}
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
