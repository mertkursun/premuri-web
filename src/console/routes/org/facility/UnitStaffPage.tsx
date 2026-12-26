import { UserCog } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CapabilityDialog } from "../../../components/facility/CapabilityDialog";
import { CoordinatorScope } from "../../../components/facility/CoordinatorScope";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { UnitStaffGrid, type StaffRow } from "../../../components/facility/UnitStaffGrid";
import { EmptyState, LoadError, LoadingState, OrgErrorNotice } from "../../../components/ui/states";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useCapabilities, useCoordinatorUnits, useStructure, useTitles, useUnitStaff } from "../../../hooks/facility/queries";
import { useStaff } from "../../../hooks/orgQueries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { useStaffNames } from "../../../hooks/useStaffNames";
import { bySortThenName } from "../../../lib/facility/bedMap";
import { effectiveCapabilities } from "../../../lib/facility/staff";
import { canManageStaff } from "../../../lib/staffModel";
import { assignUnitStaff, removeUnitStaff, setStaffTitle } from "../../../services/facility/staff";
import type { Facility, Unit } from "../../../types/facility";

/** `/console/staff/units` (CH27): who works in which unit, with which clinical title and which capabilities. */
export function UnitStaffPage() {
  return <FacilityFrame>{(facility) => <UnitStaff facility={facility} />}</FacilityFrame>;
}

function UnitStaff({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const canManage = canManageStaff(role);
  const names = useStaffNames();
  const staff = useStaff(orgId);
  const structure = useStructure(orgId, facility.id);
  const links = useUnitStaff(orgId);
  const titles = useTitles(orgId);
  const capabilities = useCapabilities(orgId);
  const scopes = useCoordinatorUnits(orgId, canManage);
  const action = useOrgAction();
  const [cancelled, setCancelled] = useState(0);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const reads = [staff, structure, links, titles, capabilities];
  const failed = reads.find((read) => read.error)?.error;
  if (!staff.data || !structure.data || !links.data || !titles.data || !capabilities.data) {
    return failed ? <LoadError error={failed} onRetry={() => void Promise.all(reads.map((read) => read.refetch()))} /> : <LoadingState />;
  }
  const units = structure.data.units.filter((unit) => !unit.isArchived).sort(bySortThenName);
  const active = staff.data.filter((member) => member.status === "active");
  const rows = active.filter((member) => member.role === "caregiver").map((member) => ({ memberId: member.memberId, name: names.label(member) })).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  if (rows.length === 0 || units.length === 0) {
    return <EmptyState icon={UserCog} title={t("facility.staff.emptyTitle")} body={t(units.length === 0 ? "facility.staff.emptyNoUnits" : "facility.staff.emptyNoStaff")} />;
  }
  const toggle = async (row: StaffRow, unit: Unit, isAssigned: boolean) => {
    setCancelled(0);
    const refresh = [facilityKeys.unitStaff(orgId), facilityKeys.overview(orgId, facility.id), facilityKeys.shiftsOf(orgId)];
    if (!isAssigned) return void action.run(() => assignUnitStaff(unit.id, row.memberId), refresh);
    const result = await action.run(() => removeUnitStaff(unit.id, row.memberId), refresh);
    if (result.ok) setCancelled(result.data.shiftsCancelled);
  };
  const editingTitle = editing ? (titles.data.find((item) => item.memberId === editing.memberId)?.title ?? null) : null;
  const editingOwn = editing ? effectiveCapabilities(capabilities.data.find((item) => item.memberId === editing.memberId), editingTitle) : null;
  return (
    <>
      <p className="pc-caption">{t(canManage ? "facility.staff.note" : "facility.staff.noteCoordinator")}</p>
      {action.error ? <OrgErrorNotice error={action.error} /> : null}
      <p role="status" className={cancelled > 0 ? "pc-cell-warning" : "pc-sr"}>{cancelled > 0 ? t("facility.staff.shiftsCancelled", { count: cancelled }) : ""}</p>
      <section className="pc-card pc-panel" aria-label={t("facility.menu.unitStaff")}>
        <UnitStaffGrid
          rows={rows}
          units={units}
          links={links.data}
          titles={titles.data}
          capabilities={capabilities.data}
          canManage={canManage}
          isBusy={action.isPending}
          onToggle={(row, unit, isAssigned) => void toggle(row, unit, isAssigned)}
          onTitle={(row, title) => void action.run(() => setStaffTitle(row.memberId, title), [facilityKeys.titles(orgId)])}
          onCapabilities={setEditing}
        />
      </section>
      {canManage ? <CoordinatorScope people={active.filter((member) => member.role === "coordinator").map((member) => ({ memberId: member.memberId, name: names.label(member) }))} units={units} scopes={scopes.data ?? []} /> : null}
      {editing && editingOwn ? <CapabilityDialog key={editing.memberId} memberId={editing.memberId} name={editing.name} title={editingTitle} current={editingOwn.capabilities} isCustom={editingOwn.isCustom} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
