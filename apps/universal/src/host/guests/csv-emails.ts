import { guestEmailProblem } from "@rsvp/forms";
import { completeGuestPhone } from "./guest-phone";

/** One CSV record with the line it starts on (1 = header). A newline inside quotes belongs to the same record; blank lines are skipped. */
export interface CsvRecord { readonly line: number; readonly cells: readonly string[] }

export function parseCsvRecords(csv: string): CsvRecord[] {
  return scanCsv(csv).map(({ line, cells }) => ({ line, cells: cells.map((cell) => cell.value) }));
}

/** A cell with where it sits in the text (quotes included), so one value can be rewritten and every other byte stays as the person wrote it. */
export interface CsvCell { readonly value: string; readonly start: number; readonly end: number }

export function scanCsv(text: string): { readonly line: number; readonly cells: readonly CsvCell[] }[] {
  const records: { line: number; cells: CsvCell[] }[] = [];
  let cells: CsvCell[] = [];
  let cell = "";
  let start = text.startsWith("\uFEFF") ? 1 : 0;
  let inQuotes = false;
  let line = 1;
  let startLine = 1;
  let touched = false;
  const endRecord = (end: number): void => {
    if (touched || cells.length > 0) { cells.push({ value: cell, start, end }); if (cells.some(({ value }) => value.trim() !== "")) records.push({ line: startLine, cells }); }
    cells = []; cell = ""; touched = false;
  };
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') { if (text[index + 1] === '"') { cell += '"'; index += 1; } else inQuotes = false; }
      else { if (char === "\n") line += 1; cell += char; }
      continue;
    }
    if (char === '"') { inQuotes = true; touched = true; continue; }
    if (char === ",") { cells.push({ value: cell, start, end: index }); cell = ""; start = index + 1; touched = true; continue; }
    if (char === "\n" || char === "\r") {
      endRecord(index);
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      line += 1; startLine = line; start = index + 1;
      continue;
    }
    cell += char; touched = true;
  }
  endRecord(text.length);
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

/**
 * V4-b · a spreadsheet with `77377232` is a list of Bolivian numbers, but the server only takes E.164 and refused it row by row. The phone
 * column is completed with the same rule as «Pega tu lista» (`completeGuestPhone`). A value that is not a clear number travels as it came,
 * so the server refuses it and the report names its line.
 */
export function completeCsvPhones(csv: string): string {
  const [header, ...rows] = scanCsv(csv);
  const column = header?.cells.findIndex((name) => name.value.trim().toLowerCase() === "phone") ?? -1;
  if (column < 0) return csv;
  let out = "";
  let from = 0;
  for (const row of rows) {
    const cell = row.cells[column];
    if (!cell || !cell.value.trim()) continue;
    const phone = completeGuestPhone(cell.value);
    if (!phone) continue;
    out += csv.slice(from, cell.start) + phone;
    from = cell.end;
  }
  return out + csv.slice(from);
}
