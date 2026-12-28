import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { IMPORT_NS } from "../../i18n/importNs";
import { issueText, type TextRef } from "../../lib/import/issueText";
import type { RowIssue } from "../../lib/import/types";
import type { OrgError } from "../../services/errors";

/** Texts of the list import. `tx` is its translator; the console's own words stay with `useTranslation("console")`. */
export function useImportText() {
  const { t: tx, i18n } = useTranslation(IMPORT_NS);
  const { t: shared } = useTranslation("console");
  const say = useCallback((ref: TextRef): string => tx(ref.keys, ref.values), [tx]);
  const reason = useCallback((issue: RowIssue): string => say(issueText(issue)), [say]);
  /** A refusal of a whole request; what the import has no words of its own for keeps the console's text. */
  const failure = useCallback((error: OrgError, values: Record<string, string | number> = {}): string => (i18n.exists(`request.${error.code}`, { ns: IMPORT_NS }) ? tx(`request.${error.code}`, values) : shared(error.messageKey)), [i18n, shared, tx]);
  const lang: "tr" | "en" = i18n.language.startsWith("tr") ? "tr" : "en";
  return { tx, say, reason, failure, lang };
}
export type ImportText = ReturnType<typeof useImportText>;
