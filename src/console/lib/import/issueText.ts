import type { FileErrorCode, RowIssue } from "./types";

/**
 * Which text says what is wrong: a list for `t([...], values)`, the most telling one first. A code this console does not
 * know falls through to the general text.
 */
export interface TextRef { keys: string[]; values: Record<string, string | number> }
const RELATIVE_NAME = /^contact(\d)?_name$/;
const RELATION = /^(contact\d_)?relation$/;

function variantOf({ code, field, otherRow, hint }: RowIssue): string | null {
  if (hint) return hint;
  if (code === "NAME_TOO_LONG" && field !== null) return RELATIVE_NAME.test(field) ? "contact" : RELATION.test(field) ? "relation" : null;
  /* The structure's own "already there" carries no field. */
  if (code === "NAME_MATCH" && field === null) return "exists";
  if (code === "FACILITY_BED_OCCUPIED" || code === "NAME_MATCH") return otherRow === undefined ? null : "inFile";
  /* "Row 12 has the same number" needs the number of the row. */
  return code === "DUPLICATE_IN_FILE" && otherRow === undefined ? null : field;
}

export function issueText(issue: RowIssue): TextRef {
  const variant = variantOf(issue);
  return { keys: [...(variant ? [`rowVariants.${issue.code}.${variant}`] : []), `rowCodes.${issue.code}`, "rowCodes.UNKNOWN"], values: issue.otherRow === undefined ? {} : { row: issue.otherRow } };
}

const MB = 1024 * 1024;
/** `count` is a number of rows or columns, or the size of the file in bytes. */
export function fileErrorText(code: FileErrorCode, count: number | undefined, locale: string): TextRef {
  const format = (value: number, digits: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  if (code === "FILE_TOO_LARGE") return { keys: [`fileErrors.${code}`], values: { size: format((count ?? 0) / MB, 1) } };
  return { keys: [`fileErrors.${code}`], values: count === undefined ? {} : { count: format(count, 0) } };
}
