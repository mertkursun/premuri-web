import { useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, RefreshCw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { IncidentDetailDialog } from "../../../components/facility/incidents/IncidentDetailDialog";
import { IncidentDialog } from "../../../components/facility/incidents/IncidentDialog";
import { IncidentFilters } from "../../../components/facility/incidents/IncidentFilters";
import { IncidentMonthPrint } from "../../../components/facility/incidents/IncidentMonthPrint";
import { IncidentReportDialog } from "../../../components/facility/incidents/IncidentReportDialog";
import { IncidentSuggestionBanner } from "../../../components/facility/incidents/IncidentSuggestionBanner";
import { IncidentTable } from "../../../components/facility/incidents/IncidentTable";
import { Button } from "../../../components/ui/Button";
import { Notice } from "../../../components/ui/Notice";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { useIncidents } from "../../../hooks/facility/gaps2Queries";
import { incidentSuggestionKeys } from "../../../hooks/facility/incidentSuggestionQueries";
import { useResidents } from "../../../hooks/facility/queries";
import { useNow } from "../../../hooks/useNow";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { incidentRange, isIncidentRange } from "../../../lib/facility/gaps2";
import { endsStay } from "../../../lib/facility/residents";
import { localDay } from "../../../lib/format";
import { canManageStaff } from "../../../lib/staffModel";
import { isDemoRefusal } from "../../../services/errors";
import { isMissingFunction } from "../../../services/facility/call";
import { linkIncidentConflict } from "../../../services/facility/incidentSuggestions";
import "../../../styles/g2bIncidents.css";
import type { Facility } from "../../../types/facility";
import type { IncidentPrefill, IncidentSaveAfter } from "../../../types/facilityG2bIncidents";
import { INCIDENT_STATUSES, type IncidentQuery, type IncidentReport } from "../../../types/facilityGaps2";
import { FACILITY_PATHS } from "../../facilityPaths";
import { goTo, useConsoleLocation } from "../../location";
import { withQuery } from "../../paths";

/** `/console/incidents` (CARE-HOME-API §12.3): falls, injuries and the like; recorded, followed up, closed, reported by month. */
export function IncidentsPage() {
  return <FacilityFrame>{(facility) => <IncidentsOf key={facility.id} facility={facility} />}</FacilityFrame>;
}

function IncidentsOf({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, role, timeZone } = useOrgScope();
  const { query: address } = useConsoleLocation();
  const today = localDay(useNow(), timeZone);
  /* `?status=open` is how the alerts page opens the list; `?id=` opens one incident. */
  const [query, setQuery] = useState<IncidentQuery>(() => ({ ...incidentRange(today), unitId: null, kind: null, status: INCIDENT_STATUSES.find((value) => value === address.get("status")) ?? null }));
  const [isAdding, setIsAdding] = useState(false);
  const [prefill, setPrefill] = useState<IncidentPrefill | null>(null);
  /* What was left undone after an incident was saved (§13.3, §13.4): the incident stays, and this says what to do. */
  const [missingFailedId, setMissingFailedId] = useState<string | null>(null);
  const [unlinked, setUnlinked] = useState<{ incidentId: string; conflictId: string } | null>(null);
  const client = useQueryClient();
  const link = useOrgAction();
  const [isReporting, setIsReporting] = useState(false);
  const [report, setReport] = useState<IncidentReport | null>(null);
  const residents = useResidents(orgId, facility.id);
  const isRangeOk = isIncidentRange(query.from, query.to);
  const incidents = useIncidents(orgId, facility.id, query);
  const openId = address.get("id");
  const open = (id: string | null) => goTo(withQuery(FACILITY_PATHS.incidents, { id }));
  const saved = (id: string, after: IncidentSaveAfter) => {
    setMissingFailedId(after.hasMissingFailure ? id : null);
    setUnlinked(after.unlinkedConflictId ? { incidentId: id, conflictId: after.unlinkedConflictId } : null);
    open(id);
  };
  const relink = async () => {
    if (!unlinked) return;
    const result = await link.run(() => linkIncidentConflict(unlinked.incidentId, unlinked.conflictId), [incidentSuggestionKeys.list(orgId, facility.id)]);
    /* The suggestion may be gone meanwhile (someone else linked or dismissed it): the list says what is true. */
    if (result.ok) setUnlinked(null);
    else void client.invalidateQueries({ queryKey: incidentSuggestionKeys.list(orgId, facility.id) });
  };
  const closeDialog = () => {
    setIsAdding(false);
    setPrefill(null);
  };
  const rows = incidents.data?.pages.flatMap((page) => page.items) ?? [];
  const canReport = canManageStaff(role);
  if (report) return <IncidentMonthPrint report={report} facilityName={facility.name} onClose={() => setReport(null)} />;
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.incidents")}>
      <IncidentSuggestionBanner facilityId={facility.id} onDraft={(suggestion) => setPrefill({ conflictId: suggestion.conflictId, orgPatientId: suggestion.orgPatientId, residentName: suggestion.residentName, occurredAt: suggestion.receivedAt })} />
      <div className="pc-panel__bar pc-g2b-incbar">
        <IncidentFilters query={query} today={today} facilityId={facility.id} onChange={setQuery} />
        <div className="pc-actions">
          <Button size="sm" variant="outline" className="pc-g2b-iconbtn pc-noprint" aria-label={t("facility.meds.refresh")} title={t("facility.meds.refresh")} aria-busy={incidents.isFetching || undefined} disabled={incidents.isFetching} onClick={() => void incidents.refetch()}>
            <RefreshCw size={16} className={incidents.isFetching ? "pc-spin" : undefined} aria-hidden="true" />
          </Button>
          {canReport ? (
            <Button size="sm" variant="outline" className="pc-g2b-iconbtn" aria-label={t("facility.incidents.report.open")} title={t("facility.incidents.report.open")} onClick={() => setIsReporting(true)}>
              <FileText size={16} aria-hidden="true" />
            </Button>
          ) : null}
          <Button size="sm" onClick={() => setIsAdding(true)}><Plus size={16} aria-hidden="true" />{t("facility.incidents.add")}</Button>
        </div>
      </div>
      {unlinked ? (
        <Notice tone="error" action={<Button size="sm" variant="outline" isLoading={link.isPending} onClick={() => void relink()}>{t("common.retry")}</Button>}>
          {t(isDemoRefusal(link.error) ? link.error.messageKey : "facility.g2bIncidents.suggest.linkFailed")}
        </Notice>
      ) : null}
      {!isRangeOk ? <Notice tone="warning">{t("facility.incidents.rangeTooLong")}</Notice> : null}
      {!incidents.data ? (
        incidents.error ? (isMissingFunction(incidents.error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <LoadError error={incidents.error} onRetry={() => void incidents.refetch()} />) : <LoadingState />
      ) : rows.length === 0 ? (
        <EmptyState icon={ShieldAlert} title={t("facility.incidents.empty")} />
      ) : (
        <>
          <IncidentTable rows={rows} onOpen={open} />
          {incidents.hasNextPage ? (
            <div className="pc-g2-more">
              <Button size="sm" variant="outline" isLoading={incidents.isFetchingNextPage} onClick={() => void incidents.fetchNextPage()}>{t("facility.g2.more")}</Button>
            </div>
          ) : null}
        </>
      )}
      {isAdding || prefill ? <IncidentDialog key={prefill?.conflictId ?? "new"} residents={(residents.data ?? []).filter((resident) => !endsStay(resident.status) && resident.unitId !== null)} draft={prefill ?? undefined} onClose={closeDialog} onSaved={saved} /> : null}
      {isReporting ? <IncidentReportDialog facility={facility} today={today} onClose={() => setIsReporting(false)} onReport={setReport} /> : null}
      {openId ? <IncidentDetailDialog key={openId} incidentId={openId} hasMissingFailure={missingFailedId === openId} onClose={() => open(null)} /> : null}
    </section>
  );
}
