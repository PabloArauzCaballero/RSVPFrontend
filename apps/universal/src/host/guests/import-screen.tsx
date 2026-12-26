import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { spacing } from "@rsvp/design-tokens";
import { Enter, fonts } from "@rsvp/ui";
import { createImportKeys, sessionImportKeys, useImportGuests, type CsvReport, type ImportKeys } from "@rsvp/query-hooks";
import { canPickTextFile, pickTextFile } from "../../platform/files";
import { useApiClient, useT } from "../../platform/providers";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { HOST_ROUTES, withCelebration } from "../routes";
import { ActionButton, Celebrate, Field, ScreenActions, useStyles } from "../ui";
import { FailureNotice, TextAction, useGuestsBack } from "./parts";
import { useSingleFlightGate } from "../../platform/single-flight";
import { csvLimitProblem, MAX_CSV_BYTES } from "./csv-limits";
import { completeCsvPhones, csvEmailProblems, type CsvEmailProblem } from "./csv-emails";
import { EMPTY_PASTE, PasteGuests, type PasteDraft } from "./paste-guests";
import { useUnsavedChangesGuard } from "../leave-guard";
import { copyText } from "../../platform/clipboard";
import { isImportField, reasonKey } from "./import-reasons";

/** C21 · bringing many guests at once: «Pega tu lista» (AN-5, `paste-guests.tsx`) and, for who already has the file, the CSV import. Valid rows go in, invalid rows come back with their line number and reason (REQ-F16-03). */

export { MAX_CSV_BYTES };
const MAX_LISTED_BAD = 20;

export function ImportReport({ report }: { readonly report: CsvReport }): ReactNode {
  const styles = useStyles();
  const t = useT();
  return (
    <Enter from="down"><View style={{ gap: spacing[4] }}>
      <Text testID="import-summary" accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.subtitle}>{t("guests.import.summary", { imported: t("guests.import.importedCount", { count: report.importedCount }), failed: t("guests.import.failedCount", { count: report.failedCount }), total: t("guests.import.totalCount", { count: report.totalRows }) })}</Text>
      {report.errors.length === 0 ? <Celebrate title={t("guests.import.celebrateTitle")} body={t("guests.import.celebrateBody")} /> : (
        <View style={{ gap: spacing[2] }}>
          <Text accessibilityRole="header" style={styles.label}>{t("guests.import.errorsTitle")}</Text>
          {report.errors.map((error) => (
            <View key={`${error.line}-${error.field}-${error.reason}`} testID={`import-error-${error.line}`} accessible style={[styles.notice, styles.noticeError]}>
              <Text style={styles.label}>{t("guests.import.line", { line: error.line })} · {t("guests.import.field", { field: isImportField(error.field) ? t(`guests.import.fields.${error.field}`) : error.field })}</Text>
              <Text style={styles.body}>{t(`guests.import.reasons.${reasonKey(error.reason)}`)}</Text>
            </View>
          ))}
        </View>
      )}
    </View></Enter>
  );
}

/** The import of the CSV in course. It belongs to the screen and not to `CsvBody`: looking at «Pega tu lista» meanwhile must not lose how it ended. */
interface CsvRun { readonly run: ReturnType<typeof useImportGuests>; readonly flight: ReturnType<typeof useSingleFlightGate>; readonly keys: ImportKeys }
function useCsvRun(celebrationId: string): CsvRun {
  const queryClient = useQueryClient();
  const run = useImportGuests(useApiClient(), celebrationId);
  const flight = useSingleFlightGate();
  const keys = useMemo(() => sessionImportKeys(queryClient, celebrationId), [queryClient, celebrationId]);
  return { run, flight, keys };
}

function CsvBody({ celebrationId, sending: { run, flight, keys }, csv, onCsvText: setCsv, onNavigate, onPaste }: { readonly celebrationId: string; readonly sending: CsvRun; readonly csv: string; readonly onCsvText: (csv: string) => void; readonly onNavigate: (href: string) => void; readonly onPaste: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const [problem, setProblem] = useState("");
  // E-mails the server would refuse, found before sending (same rule as the add form); the person fixes the file or imports the rest.
  const [badEmails, setBadEmails] = useState<readonly CsvEmailProblem[]>([]);
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  // V4-d · the key of a file is forgotten when its report is on screen, and only its own: until then, sending that file again must not add anybody.
  const shown = run.data ? run.variables.csv : null;
  useEffect(() => { if (shown !== null) keys.forget(shown); }, [keys, shown]);

  const choose = async (): Promise<void> => {
    let file: Awaited<ReturnType<typeof pickTextFile>>;
    try { file = await pickTextFile(MAX_CSV_BYTES); } catch { setProblem(t("guests.import.fileUnreadable")); return; }
    if (!file) return;
    if (file.text === null || file.size > MAX_CSV_BYTES) { setProblem(t("guests.import.fileTooBig")); return; }
    setProblem(""); setBadEmails([]); setCsv(file.text); setFileName(file.name);
  };
  const start = (): void => {
    if (!flight.begin()) return;
    setProblem(""); setBadEmails([]);
    const body = completeCsvPhones(csv);
    // V4-d · the same file sent again after a lost answer repeats its key, so the server saves it once.
    run.mutateAsync({ csv: body, idempotencyKey: keys.keyFor(body) }).catch(() => undefined /* `run.error` is shown */).finally(flight.end);
  };
  const submit = (): void => {
    if (!csv.trim()) { setProblem(t("guests.import.empty")); return; }
    const limit = csvLimitProblem(csv);
    if (limit) { setProblem(t(`guests.import.${limit}`)); return; }
    const bad = csvEmailProblems(csv);
    if (bad.length > 0) { setBadEmails(bad); return; }
    start();
  };
  const copyExample = async (): Promise<void> => { setCopied(await copyText(`${t("guests.import.header")}\r\n${t("guests.import.exampleRow")}`)); };
  return (
    <View style={{ gap: spacing[4] }}>
      {run.data ? (
        <>
          <ImportReport report={run.data} />
          <View style={styles.row}>
            <ActionButton icon="arrow" label={t("guests.import.viewList")} onPress={() => onNavigate(withCelebration(HOST_ROUTES.guests, celebrationId))} />
            <ActionButton icon="refresh" variant="secondary" label={t("guests.import.again")} onPress={() => { run.reset(); setCsv(""); setFileName(null); }} />
          </View>
        </>
      ) : (
        <>
        <TextAction label={t("guests.paste.usePaste")} onPress={onPaste} testID="use-paste" />
        <View style={[styles.card, { maxWidth: 720 }]}>
          {/* V46 · the file comes first, on the iPhone too (system file picker); pasting stays as the other way in. */}
          {canPickTextFile ? <ActionButton icon="plus" variant="secondary" label={t("guests.import.chooseFile")} onPress={() => { void choose(); }} testID="choose-csv-file" /> : null}
          {fileName ? <Text accessibilityLiveRegion="polite" testID="csv-file-name" style={styles.body}>{t("guests.import.fileChosen", { name: fileName })}</Text> : null}
          {/* The columns in the host's words. The technical first row the server reads travels in the copied template, never as text to decipher. */}
          <Text accessibilityRole="header" style={styles.label}>{t("guests.import.howTitle")}</Text>
          <Text style={styles.body}>{t("guests.import.columns")}</Text>
          <Text style={styles.muted}>{t("guests.import.headerNote")}</Text>
          <Text style={styles.muted}>{t("guests.import.example")}</Text>
          <Text selectable testID="csv-example" style={[styles.muted, { fontFamily: fonts.mono }]}>{t("guests.import.exampleRow").split(",").join(",\u200b")}</Text>
          <View style={styles.row}>
            <ActionButton icon="copy" variant="secondary" label={t("guests.import.copyExample")} onPress={() => { void copyExample(); }} testID="copy-csv-example" />
            {copied ? <Text accessibilityLiveRegion="polite" style={styles.muted}>{t("guests.import.exampleCopied")}</Text> : null}
          </View>
          <Field label={t("guests.import.csvLabel")} multiline mono value={csv} onChange={(value) => { setCsv(value); setFileName(null); setProblem(""); setBadEmails([]); }} error={problem || undefined} testID="csv-input" />
          {badEmails.length > 0 ? (
            <View testID="csv-email-check" accessibilityLiveRegion="polite" style={{ gap: spacing[2] }}>
              <Text accessibilityRole="header" style={styles.label}>{t("guests.import.checkTitle")}</Text>
              <Text style={styles.body}>{t("guests.import.checkBody")}</Text>
              {badEmails.slice(0, MAX_LISTED_BAD).map((item) => (
                <View key={item.line} testID={`csv-email-error-${item.line}`} accessible style={[styles.notice, styles.noticeError]}>
                  <Text style={styles.label}>{t("guests.import.line", { line: item.line })} · {t("guests.import.field", { field: t("guests.import.fields.email") })}</Text>
                  <Text style={styles.body}>{t(item.reason === "tooLong" ? "guests.form.errors.tooLong" : "guests.import.reasons.email")}</Text>
                </View>
              ))}
              {badEmails.length > MAX_LISTED_BAD ? <Text style={styles.muted}>{t("guests.email.summary.recipientsMore", { count: badEmails.length - MAX_LISTED_BAD })}</Text> : null}
              <View style={styles.row}>
                <ActionButton icon="arrow" label={t("guests.import.checkAnyway")} onPress={start} testID="import-anyway" />
                <ActionButton icon="close" variant="secondary" label={t("guests.import.checkFix")} onPress={() => setBadEmails([])} testID="import-fix" />
              </View>
            </View>
          ) : null}
        </View>
        </>
      )}
      {run.data ? null : (
        <ScreenActions label={t("common.actions")} status={run.error ? <FailureNotice createdIn="guests" error={run.error} /> : null}>
          <ActionButton label={run.isPending ? t("guests.import.running") : t("guests.import.run")} busy={run.isPending} onPress={submit} testID="run-import" />
        </ScreenActions>
      )}
    </View>
  );
}

function ImportBody(props: { readonly celebrationId: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const [way, setWay] = useState<"paste" | "csv">("paste");
  // What was typed in one way in stays while the host looks at the other, and leaving the screen asks before losing the pasted list.
  const [draft, setDraft] = useState<PasteDraft>(EMPTY_PASTE);
  const [csv, setCsv] = useState("");
  const sending = useCsvRun(props.celebrationId);
  // Its own keys: this way compares with the saved list, so it knows by itself when a lost answer is settled.
  const [pasteKeys] = useState(() => createImportKeys());
  useUnsavedChangesGuard(draft.text.trim() !== "");
  return way === "paste"
    ? <PasteGuests {...props} keys={pasteKeys} draft={draft} onDraft={(change) => setDraft((current) => ({ ...current, ...change }))} onCsv={() => setWay("csv")} />
    : <CsvBody {...props} sending={sending} csv={csv} onCsvText={setCsv} onPaste={() => setWay("paste")} />;
}

export function ImportGuestsScreen(props: ScreenProps): ReactNode {
  const t = useT();
  const back = useGuestsBack(props.celebrationId, props.onNavigate);
  return <CelebrationScreen {...props} back={back} current="guests" title={t("guests.import.title")} intro={t("guests.import.intro")}>{({ celebration }) => <ImportBody celebrationId={celebration.id} onNavigate={props.onNavigate} />}</CelebrationScreen>;
}
