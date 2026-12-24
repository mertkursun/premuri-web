/** CSV for spreadsheets: UTF-8 with a byte order mark, CRLF lines, quoted where needed (ENTERPRISE-PRD §4.1). */
export const CSV_SEPARATORS = [";", ","] as const;
export type CsvSeparator = (typeof CSV_SEPARATORS)[number];
export type CsvCell = string | number | null;

const BOM = "\uFEFF";
/** A cell that starts like this is run as a formula by spreadsheet programs (full-width forms included). */
const FORMULA_START = /^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/;

/** Text is never handed over as a formula: a leading apostrophe turns it back into text. Numbers stay numbers. */
function cellText(value: CsvCell): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  return FORMULA_START.test(value) ? `'${value}` : value;
}

function quote(text: string): string {
  return /[";,\r\n\t]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[], separator: CsvSeparator): string {
  const line = (cells: readonly CsvCell[]) => cells.map((cell) => quote(cellText(cell))).join(separator);
  return `${BOM}${[header, ...rows].map(line).join("\r\n")}\r\n`;
}

/** Spreadsheets in Turkish expect a semicolon, in English a comma. */
export const defaultSeparator = (locale: string): CsvSeparator => (locale === "en" ? "," : ";");
