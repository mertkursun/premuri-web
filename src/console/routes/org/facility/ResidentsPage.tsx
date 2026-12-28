import { Contact } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { ResidentDialog } from "../../../components/facility/ResidentDialog";
import { ImportEntry } from "../../../components/import/ImportEntry";
import { ResidentTable } from "../../../components/facility/ResidentTable";
import { Button } from "../../../components/ui/Button";
import { FilterChip } from "../../../components/ui/FilterChip";
import { FilterSelect } from "../../../components/ui/FilterSelect";
import { SearchField } from "../../../components/ui/SearchField";
import { Segment } from "../../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { useExpectedReturns } from "../../../hooks/facility/gaps2Queries";
import { useResidents } from "../../../hooks/facility/queries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { filterResidents, missingBirthYears, RESIDENT_TABS, tabCounts, type ResidentFilter } from "../../../lib/facility/residents";
import { canManageStaff } from "../../../lib/staffModel";
import type { Facility } from "../../../types/facility";
import { FACILITY_PATHS } from "../../facilityPaths";
import { useConsoleLocation } from "../../location";
import { ConsoleLink } from "../../Redirect";

const NO_FILTER: ResidentFilter = { tab: "all", unitId: null, search: "", isMissingBirthYear: false };

/** `/console/residents` (CH26): everybody who lives in the facility, by door plate. */
export function ResidentsPage() {
  const { t } = useTranslation("console");
  const { role } = useOrgScope();
  const admit = (facility: Facility) => (canManageStaff(role) ? <ConsoleLink className="pc-btn pc-btn--primary" to={`${FACILITY_PATHS.admit}?facility=${facility.id}`}>{t("facility.residents.admit")}</ConsoleLink> : null);
  return <FacilityFrame>{(facility) => <Residents facility={facility} admit={admit(facility)} />}</FacilityFrame>;
}

function Residents({ facility, admit }: { facility: Facility; admit: ReactNode }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const { query } = useConsoleLocation();
  const residents = useResidents(orgId, facility.id);
  const returns = useExpectedReturns(orgId, facility.id, residents.data);
  const [filter, setFilter] = useState<ResidentFilter>(() => ({ ...NO_FILTER, tab: RESIDENT_TABS.find((tab) => tab === query.get("tab")) ?? NO_FILTER.tab }));
  const [openId, setOpenId] = useState<string | null>(null);
  if (!residents.data) return residents.error ? <LoadError error={residents.error} onRetry={() => void residents.refetch()} /> : <LoadingState />;
  const all = residents.data;
  const entry = <ImportEntry kind="residents" facility={facility.id} />;
  const counts = tabCounts(all);
  if (counts.all === 0) return <EmptyState icon={Contact} title={t("facility.residents.emptyTitle")} body={t(canManageStaff(role) ? "facility.residents.emptyBody" : "facility.residents.emptyBodyReader")} action={admit ? <div className="pc-actions">{admit}{entry}</div> : undefined} />;
  const shown = filterResidents(all, filter);
  const units = [...new Map(all.flatMap((resident) => (resident.unitId && resident.unitName ? [[resident.unitId, resident.unitName] as const] : []))).entries()].map(([value, label]) => ({ value, label }));
  const missing = missingBirthYears(all);
  const opened = all.find((resident) => resident.orgPatientId === openId) ?? null;
  const set = (patch: Partial<ResidentFilter>) => setFilter((current) => ({ ...current, ...patch }));
  return (
    <section className="pc-card pc-panel" aria-label={t("facility.menu.residents")}>
      <div className="pc-panel__bar">
        <Segment label={t("facility.residents.tabs.label")} value={filter.tab} options={RESIDENT_TABS.map((value) => ({ value, label: t(`facility.residents.tabs.${value}`), count: counts[value] }))} onChange={(tab) => set({ tab })} />
        <div className="pc-filters">
          <SearchField id="residents-search" label={t("facility.residents.search")} value={filter.search} onChange={(search) => set({ search })} maxLength={80} />
          <FilterSelect id="residents-unit" label={t("facility.fields.unit")} value={filter.unitId} options={units} allLabel={t("facility.beds.allUnits")} onChange={(unitId) => set({ unitId })} />
          {missing > 0 || filter.isMissingBirthYear ? (
            <FilterChip isOn={filter.isMissingBirthYear} onChange={(isMissingBirthYear) => set({ isMissingBirthYear })}>
              {t("facility.residents.missingBirthYear", { count: missing })}
            </FilterChip>
          ) : null}
          {entry}
          {admit}
        </div>
      </div>
      <p className="pc-sr" role="status">{t("facility.residents.shown", { count: shown.length })}</p>
      {shown.length === 0 ? (
        <EmptyState icon={Contact} title={t("facility.residents.noMatch")} action={<Button variant="outline" size="sm" onClick={() => setFilter(NO_FILTER)}>{t("facility.residents.clearFilters")}</Button>} />
      ) : (
        <ResidentTable rows={shown} returns={returns.data} onOpen={(resident) => setOpenId(resident.orgPatientId)} />
      )}
      {opened ? <ResidentDialog key={opened.orgPatientId} facilityId={facility.id} resident={opened} expectedReturnAt={returns.data?.get(opened.orgPatientId) ?? null} onClose={() => setOpenId(null)} /> : null}
    </section>
  );
}
