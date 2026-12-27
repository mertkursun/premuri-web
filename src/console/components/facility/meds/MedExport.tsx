import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { defaultSeparator, toCsv, type CsvCell } from "../../../lib/csv";
import { downloadCsv } from "../../../lib/download";
import { BOOK_CSV_COLUMNS, bookCsvRows, MAR_CSV_COLUMNS, marCsvRows, noteRow, shortId, type BookCsvHead } from "../../../lib/facility/medCsv";
import { localDay } from "../../../lib/format";
import type { BookEntry, ControlledCount, Mar } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";

/**
 * Downloads what the page holds as CSV. Nothing is asked from the server: the read that filled the page already wrote
 * its audit row, and the contract has no export log for these records (CARE-HOME-API §11.10). The file name carries
 * the short internal id and the dates, never a name.
 */
function ExportButton({ isDisabled, onExport }: { isDisabled: boolean; onExport: () => void }) {
  const { t } = useTranslation("console");
  return (
    <Button variant="outline" size="sm" className="pc-noprint" disabled={isDisabled} onClick={onExport}>
      <Download size={16} aria-hidden="true" />
      {t("facility.meds.csv.download")}
    </Button>
  );
}

/** Header, lines and the closing lines; the separator follows the language (`;` for Turkish spreadsheets, `,` for English). */
function useCsvFile() {
  const { t, i18n } = useTranslation("console");
  return (name: string, header: readonly string[], rows: readonly CsvCell[][], notes: readonly string[]) => {
    const closing = [...notes, t("facility.meds.notice")].map((text) => noteRow(text, header.length));
    downloadCsv(`premuri-${name}.csv`, toCsv(header, [...rows, ...closing], defaultSeparator(i18n.language)));
  };
}

/** The resident's medication record as loaded: slots of every day, as-needed doses, doses outside a round, records taken back, conflicts. */
export function MarExportButton({ mar }: { mar: Mar | undefined }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const save = useCsvFile();
  const person = (name: string | null) => name ?? t("facility.meds.unknownPerson");
  const onExport = () => {
    if (!mar) return;
    const rows = marCsvRows(mar, {
      kind: (kind) => t(`facility.meds.csv.kind.${kind}`),
      state: (state) => t(`facility.meds.mar.state.${state}`),
      reason: (code) => t(`facility.meds.reason.${code}`, { defaultValue: code }),
      person,
      witness: (status) => t(`facility.meds.witness.${status}`),
      voidOf: (what, kind) => `${t(`facility.meds.mar.voidWhat.${what}`)} · ${t(`facility.meds.mar.voidKind.${kind}`)}`,
      resolution: (resolution) => (resolution ? t(`facility.meds.mar.resolution.${resolution}`) : t("facility.meds.mar.lists.unresolved")),
      dateTime: format.dateTime,
      yes: t("facility.meds.csv.yes"),
      no: t("facility.meds.csv.no"),
      system: t("facility.meds.mar.lists.system"),
      prompted: t("facility.meds.mar.prompted"),
      fromQueue: t("facility.meds.mar.fromQueue"),
      overLimit: t("facility.meds.mar.lists.overLimit"),
      conflicts: (count) => t("facility.meds.mar.conflictCount", { count }),
      followup: (text, at) => (text ? t("facility.meds.csv.followup", { text, at }) : t("facility.meds.csv.followupDone", { at })),
    });
    const header = MAR_CSV_COLUMNS.map((id) => t(`facility.meds.csv.mar.${id}`));
    save(`${t("facility.meds.csv.marFile")}-${shortId(mar.orgPatientId)}-${mar.from}-${mar.to}`, header, rows, [t("facility.meds.mar.derivedNote")]);
  };
  return <ExportButton isDisabled={!mar} onExport={onExport} />;
}

interface BookExportProps { medicationId: string; head: BookCsvHead; entries: readonly BookEntry[]; counts: readonly ControlledCount[]; hasMore: boolean }

/** One medication's register as loaded on the page; says so in the file when older lines were not loaded. */
export function BookExportButton({ medicationId, head, entries, counts, hasMore }: BookExportProps) {
  const { t } = useTranslation("console");
  const { format, timeZone } = useOrgScope();
  const save = useCsvFile();
  const onExport = () => {
    const rows = bookCsvRows(head, entries, counts, {
      section: (section) => t(`facility.meds.csv.section.${section}`),
      kind: (kind) => t(`facility.meds.book.kind.${kind}`),
      status: (status) => t(`facility.meds.countStatus.${status}`),
      person: (name) => name ?? t("facility.meds.unknownPerson"),
      dateTime: format.dateTime,
      yes: t("facility.meds.csv.yes"),
      no: t("facility.meds.csv.no"),
    });
    const header = BOOK_CSV_COLUMNS.map((id) => t(`facility.meds.csv.book.${id}`));
    save(`${t("facility.meds.csv.bookFile")}-${shortId(medicationId)}-${localDay(new Date(), timeZone)}`, header, rows, hasMore ? [t("facility.meds.csv.partial", { count: entries.length })] : []);
  };
  return <ExportButton isDisabled={entries.length === 0 && counts.length === 0} onExport={onExport} />;
}
