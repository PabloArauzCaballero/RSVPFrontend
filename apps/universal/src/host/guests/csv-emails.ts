import { guestEmailProblem } from "@rsvp/forms";

/** One CSV record with the line it starts on (1 = header). A newline inside quotes belongs to the same record; blank lines are skipped. */
export interface CsvRecord { readonly line: number; readonly cells: readonly string[] }

export function parseCsvRecords(csv: string): CsvRecord[] {
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let startLine = 1;
  let touched = false;
  const endRecord = (): void => {
    if (touched || cells.length > 0) { cells.push(cell); if (cells.some((value) => value.trim() !== "")) records.push({ line: startLine, cells }); }
    cells = []; cell = ""; touched = false;
  };
  const text = csv.replace(/^\uFEFF/, "");
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') { if (text[index + 1] === '"') { cell += '"'; index += 1; } else inQuotes = false; }
      else { if (char === "\n") line += 1; cell += char; }
      continue;
    }
    if (char === '"') { inQuotes = true; touched = true; continue; }
    if (char === ",") { cells.push(cell); cell = ""; touched = true; continue; }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      endRecord();
      line += 1; startLine = line;
      continue;
    }
    cell += char; touched = true;
  }
  endRecord();
  return records;
}

export interface CsvEmailProblem { readonly line: number; readonly reason: "email" | "tooLong" }

/**
 * Rows whose e-mail the server would refuse, found before sending with the same rule as the add form (`guestEmailProblem`).
 * The server still decides: this only saves the person a round trip. No `email` column (a phone-only list) means nothing to check.
 */
export function csvEmailProblems(csv: string): CsvEmailProblem[] {
  const [header, ...rows] = parseCsvRecords(csv);
  const column = header?.cells.findIndex((name) => name.trim().toLowerCase() === "email") ?? -1;
  if (!header || column < 0) return [];
  return rows.flatMap((row) => { const reason = guestEmailProblem(row.cells[column] ?? ""); return reason ? [{ line: row.line, reason }] : []; });
}
