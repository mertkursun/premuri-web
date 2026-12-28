import { Download, Printer } from "lucide-react";
import { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../../auth/orgContext";
import type { Named } from "../../hooks/useInspection";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { defaultSeparator, toCsv } from "../../lib/csv";
import { downloadCsv, fileSlug } from "../../lib/download";
import { csvRows, monthName, type InspectionRow, type InspectionSection } from "../../lib/inspection/model";
import { RULESET_VERSION } from "../../lib/inspection/rules";
import { printReport } from "../../lib/print";
import type { OrgError } from "../../services/errors";
import { logExport } from "../../services/exportAudit";
import { Button } from "../ui/Button";
import { OrgErrorNotice } from "../ui/states";

interface ActionsProps {
  sections: readonly InspectionSection[];
  month: string;
  paper: RefObject<HTMLElement | null>;
  scopeText: (row: InspectionRow) => string;
  nameOf: (type: "patient" | "member", id: string) => Named | null;
  /** The name lists are still on their way. */
  isNaming: boolean;
  /** Writes the printing time on the paper before the dialog opens. */
  onPrint: () => void;
}

/** Print and CSV. The download is written to the audit log first: no log, no file. */
export function InspectionActions({ sections, month, paper, scopeText, nameOf, isNaming, onPrint }: ActionsProps) {
  const { t, i18n } = useTranslation(AI_NS);
  const { orgId, format } = useOrgScope();
  const { selected } = useOrg();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<OrgError | null>(null);
  const download = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setError(null);
    const locale = i18n.language.startsWith("tr") ? "tr" : "en";
    const header = [t("inspection.csvType"), t("inspection.check"), t("inspection.status"), t("inspection.csvMissing"), t("inspection.csvTotal"), t("inspection.scope"), t("inspection.records")];
    const rows = csvRows(t, sections, scopeText, (type, id) => nameOf(type, id)?.name ?? null);
    const logged = await logExport(orgId, "inspection", rows.length);
    setIsBusy(false);
    if (!logged.ok) return setError(logged.error);
    const about = [
      [t("inspection.orgLine", { name: selected?.orgName ?? "" })],
      [t("inspection.monthLine", { month: monthName(month, locale) })],
      [t("inspection.printedLine", { time: format.dateTime(new Date().toISOString()) })],
    ];
    const text = toCsv([t("inspection.disclaimer", { version: RULESET_VERSION })], [...about, header, ...rows], defaultSeparator(locale));
    downloadCsv(`${t("inspection.csvFile")}-${fileSlug(selected?.orgName ?? "")}-${month}.csv`, text);
  };
  return (
    <>
      <div className="pc-actions pc-noprint">
        <Button variant="outline" disabled={sections.length === 0 || isNaming} onClick={() => {
          onPrint();
          printReport(paper.current);
        }}>
          <Printer size={16} aria-hidden="true" />{t("inspection.print")}
        </Button>
        <Button variant="outline" disabled={sections.length === 0 || isNaming} isLoading={isBusy} onClick={() => void download()}>
          <Download size={16} aria-hidden="true" />{t("inspection.csv")}
        </Button>
      </div>
      {error ? <OrgErrorNotice error={error} /> : null}
    </>
  );
}
