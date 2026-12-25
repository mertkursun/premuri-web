import { Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { toCsv, type CsvSeparator } from "../../lib/csv";
import { downloadCsv } from "../../lib/download";
import { hoursOf } from "../../lib/loadModel";
import { logExport } from "../../services/exportAudit";
import type { OrgResult } from "../../services/orgSession";
import type { LoadRow } from "../../types/load";
import { Button } from "../ui/Button";
import { CsvDialog } from "../ui/CsvDialog";

interface LoadExportProps {
  /** The rows of the table as shown: same filter, same order. */
  rows: readonly LoadRow[];
  nameOf: (row: LoadRow) => string;
  from: string;
  to: string;
}

/** "CSV indir" of the staff load table: the columns of the table, in its words. The audit row comes first; without it nothing is downloaded. */
export function LoadExport({ rows, nameOf, from, to }: LoadExportProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [isOpen, setIsOpen] = useState(false);
  const hours = (minutes: number | null): string => (minutes === null ? t("load.none") : t("load.hours", { value: format.number(hoursOf(minutes)) }));
  const levelOf = (row: LoadRow): string => {
    if (row.isUnavailable) return row.absence ? t("load.unavailableRange", { from: format.day(row.absence.startsOn), to: format.day(row.absence.endsOn) }) : t("load.unavailable");
    const reasons = row.levelReasons.map((reason) => t(`load.reason.${reason}`)).join(", ");
    return reasons ? `${t(`load.level.${row.level}`)} (${reasons})` : t(`load.level.${row.level}`);
  };
  const exportCsv = async (separator: CsvSeparator): Promise<OrgResult<true>> => {
    const logged = await logExport(orgId, "staff_load", rows.length);
    if (!logged.ok) return logged;
    const header = (["name", "level", "patients", "shift", "night", "weekend", "visits", "doses", "alerts", "rest"] as const).map((id) => t(`load.col.${id}`));
    const lines = rows.map((row) => [
      nameOf(row),
      levelOf(row),
      row.assignedGroups,
      hours(row.shiftMinutes),
      hours(row.nightMinutes),
      hours(row.weekendMinutes),
      t("load.visits", { done: format.number(row.visitsCompleted), missed: format.number(row.visitsMissed) }),
      row.doseRecords,
      row.openAlerts,
      row.shortestRestHours === null ? t("load.none") : t("load.hours", { value: format.number(row.shortestRestHours) }),
    ]);
    downloadCsv(`premuri-${t("load.csv.file")}-${from}-${to}.csv`, toCsv(header, lines, separator));
    return logged;
  };
  return (
    <>
      <Button className="pc-push-end" variant="outline" disabled={rows.length === 0} onClick={() => setIsOpen(true)}>
        <Download size={16} aria-hidden="true" />
        {t("csv.open")}
      </Button>
      {isOpen ? <CsvDialog title={t("load.csv.title")} summary={t("load.csv.summary", { count: rows.length })} onExport={exportCsv} onClose={() => setIsOpen(false)} /> : null}
    </>
  );
}
