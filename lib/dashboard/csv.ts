/** Small RFC 4180 CSV reader for Google Forms exports (quotes, commas, CRLF, BOM). */

export class CsvParseError extends Error {
  readonly line?: number;

  constructor(detail: string, line?: number) {
    super(detail);
    this.name = "CsvParseError";
    this.line = line;
  }
}

export interface CsvRow {
  /** 1-based line in the source file where the record starts (header is line 1). */
  line: number;
  cells: string[];
}

export interface ParsedCsv {
  headers: string[];
  rows: CsvRow[];
}

export function parseCsv(input: string): ParsedCsv {
  const text = input.replace(/^\uFEFF/, "");
  if (text.trim() === "") throw new CsvParseError("The CSV file is empty.");

  const records: CsvRow[] = [];
  let cells: string[] = [];
  let field = "";
  let inQuotes = false;
  let fieldWasQuoted = false;
  let line = 1;
  let recordLine = 1;
  let i = 0;

  const pushField = () => {
    cells.push(field);
    field = "";
    fieldWasQuoted = false;
  };
  const pushRecord = () => {
    pushField();
    records.push({ line: recordLine, cells });
    cells = [];
  };

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      if (ch === "\r") {
        if (text[i + 1] === "\n") i += 1;
        field += "\n";
        line += 1;
        i += 1;
        continue;
      }
      if (ch === "\n") {
        field += "\n";
        line += 1;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }

    if (ch === '"' && field === "" && !fieldWasQuoted) {
      inQuotes = true;
      fieldWasQuoted = true;
      i += 1;
      continue;
    }
    if (ch === ",") {
      pushField();
      i += 1;
      continue;
    }
    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      pushRecord();
      line += 1;
      recordLine = line;
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }

  if (inQuotes) {
    throw new CsvParseError(`Unterminated quoted field (record starting on line ${recordLine}).`, recordLine);
  }
  if (field.length > 0 || cells.length > 0) pushRecord();

  const nonEmpty = records.filter((record) => record.cells.some((cell) => cell.trim() !== ""));
  if (nonEmpty.length === 0) throw new CsvParseError("The CSV has no header row.");

  const headers = nonEmpty[0].cells.map((header) => header.trim());
  const rows = nonEmpty.slice(1);
  for (const row of rows) {
    if (row.cells.length > headers.length) {
      throw new CsvParseError(
        `Line ${row.line} has ${row.cells.length} cells but the header only has ${headers.length}.`,
        row.line,
      );
    }
    while (row.cells.length < headers.length) row.cells.push("");
  }
  return { headers, rows };
}
