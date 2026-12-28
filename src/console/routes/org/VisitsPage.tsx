import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/ui/Button";
import { CsvDialog } from "../../components/ui/CsvDialog";
import { RangeFilter } from "../../components/ui/RangeFilter";
import { SelectField } from "../../components/ui/SelectField";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { CorrectionDialog } from "../../components/visits/CorrectionDialog";
import { CorrectionHistory } from "../../components/visits/CorrectionHistory";
import { VisitTaskMarks } from "../../components/visits/VisitTaskMarks";
import { VisitTable } from "../../components/visits/VisitTable";
import { showFlash } from "../../hooks/flash";
import { usePatients } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useDayRange } from "../../hooks/useDayRange";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { toCsv, type CsvSeparator } from "../../lib/csv";
import { rangeSpan } from "../../lib/dateRange";
import { downloadCsv } from "../../lib/download";
import { localDay } from "../../lib/format";
import { filterVisits, hasMark, NO_VISIT_FILTER, toLocalInput, VISIT_MARKS, visitLength, type VisitFilter, type VisitMark } from "../../lib/visitsModel";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { logExport } from "../../services/exportAudit";
import { fetchVisits } from "../../services/visits";
import type { OrgVisit } from "../../types/org";

const MINUTE = 60_000;
type Open = { kind: "correct" | "history" | "tasks"; visit: OrgVisit } | { kind: "csv" } | null;

/** `/console/visits` (E38). */
export function VisitsPage() {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const now = useNow();
  const range = useDayRange(localDay(now, timeZone), "thisWeek");
  const { fromIso, toIso } = rangeSpan(range.range, timeZone);
  const visits = useQuery<OrgVisit[], OrgError>({ queryKey: keys.visits(orgId, fromIso, toIso), queryFn: () => orThrow(fetchVisits(orgId, fromIso, toIso)) });
  const patients = usePatients(orgId);
  const [filter, setFilter] = useState<VisitFilter>(NO_VISIT_FILTER);
  const [open, setOpen] = useState<Open>(null);
  const all = visits.data ?? [];
  const rows = filterVisits(all, filter);
  const carers = [...new Map(all.flatMap((visit) => (visit.caregiverUserId ? [[visit.caregiverUserId, visit.caregiverName] as const] : []))).entries()].sort((a, b) => a[1].localeCompare(b[1], "tr"));
  const markLabel = (mark: VisitMark) => t(`visits.mark.${mark}`);
  const patientName = (groupId: string) => patients.data?.find((patient) => patient.groupId === groupId)?.displayName ?? t("schedule.unknownPatient");
  const chosen = [filter.groupId ? patientName(filter.groupId) : null, filter.caregiverUserId ? (carers.find(([id]) => id === filter.caregiverUserId)?.[1] ?? null) : null, filter.mark ? markLabel(filter.mark) : null].filter(Boolean).join(" · ");
  const isFiltered = chosen !== "";
  const clear = () => {
    setFilter(NO_VISIT_FILTER);
    range.reset();
  };

  const exportCsv = async (separator: CsvSeparator) => {
    const logged = await logExport(orgId, "visits", rows.length);
    if (!logged.ok) return logged;
    const at = (iso: string | null) => toLocalInput(iso, timeZone).replace("T", " ");
    const header = ["patient", "carer", "in", "out", "minutes", "distance", "status", "marks"].map((id) => t(`visits.csv.${id}`));
    const lines = rows.map((visit) => {
      const length = visitLength(visit, now);
      const marks = VISIT_MARKS.filter((mark) => mark !== visit.status && mark !== "needsFix" && hasMark(visit, mark)).map(markLabel);
      return [visit.patientName, visit.caregiverName, at(visit.checkInAt), at(visit.checkOutAt), length === null || !visit.checkOutAt ? null : Math.round(length / MINUTE), visit.distanceInM === null ? null : Math.round(visit.distanceInM), t(`visit.status.${visit.status}`), marks.join(" · ")];
    });
    downloadCsv(`premuri-${t("visits.csv.file")}-${range.range.from}-${range.range.to}.csv`, toCsv(header, lines, separator));
    showFlash(t("csv.done"));
    return logged;
  };

  const body = () => {
    if (!visits.data) return visits.error ? <LoadError error={visits.error} onRetry={() => void visits.refetch()} /> : <LoadingState />;
    if (rows.length > 0) return <VisitTable visits={rows} format={format} now={now} onCorrect={(visit) => setOpen({ kind: "correct", visit })} onHistory={(visit) => setOpen({ kind: "history", visit })} onTasks={(visit) => setOpen({ kind: "tasks", visit })} />;
    if (isFiltered) return <EmptyState icon={ClipboardCheck} title={t("visits.noMatch", { filter: chosen })} action={<button type="button" className="pc-link" onClick={clear}>{t("visits.clear")}</button>} />;
    return <EmptyState icon={ClipboardCheck} title={t("visits.empty")} body={t("visits.emptyBody")} />;
  };

  return (
    <div className="pc-stack">
      <section className="pc-card pc-panel pc-visits" aria-label={t("menu.items.visits")}>
        <div className="pc-panel__bar pc-fields-row">
          <RangeFilter id="visits" state={range} />
          <SelectField id="visits-patient" label={t("visits.col.patient")} value={filter.groupId} options={[{ value: "", label: t("visits.allPatients") }, ...(patients.data ?? []).flatMap((patient) => (patient.groupId ? [{ value: patient.groupId, label: patient.displayName }] : []))]} onChange={(groupId) => setFilter({ ...filter, groupId })} />
          <SelectField id="visits-carer" label={t("visits.col.carer")} value={filter.caregiverUserId} options={[{ value: "", label: t("visits.allCarers") }, ...carers.map(([value, label]) => ({ value, label }))]} onChange={(caregiverUserId) => setFilter({ ...filter, caregiverUserId })} />
          <SelectField<VisitMark | ""> id="visits-mark" label={t("visits.col.marks")} value={filter.mark} options={[{ value: "", label: t("visits.allMarks") }, ...VISIT_MARKS.map((mark) => ({ value: mark, label: t("visits.markCount", { mark: markLabel(mark), count: all.filter((visit) => hasMark(visit, mark)).length }) }))]} onChange={(mark) => setFilter({ ...filter, mark })} />
          {isFiltered || !range.isInitial ? <Button variant="ghost" onClick={clear}>{t("visits.clear")}</Button> : null}
          <Button className="pc-push-end" variant="outline" disabled={rows.length === 0} onClick={() => setOpen({ kind: "csv" })}>
            <Download size={16} aria-hidden="true" />
            {t("csv.open")}
          </Button>
        </div>
        {body()}
        {visits.data ? <p className="pc-panel__foot pc-num" role="status">{t("visits.count", { count: rows.length })}</p> : null}
      </section>
      {open?.kind === "correct" ? <CorrectionDialog visit={open.visit} onClose={() => setOpen(null)} /> : null}
      {open?.kind === "tasks" ? <VisitTaskMarks key={open.visit.id} visit={open.visit} onClose={() => setOpen(null)} /> : null}
      {open?.kind === "history" ? <CorrectionHistory visit={open.visit} onClose={() => setOpen(null)} /> : null}
      {open?.kind === "csv" ? <CsvDialog title={t("visits.csvTitle")} summary={t("visits.csvSummary", { count: rows.length })} onExport={exportCsv} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}
