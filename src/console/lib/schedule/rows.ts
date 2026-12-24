import type { OrgPatient, OrgShift, StaffMember } from "../../types/org";
import { matches } from "../format";
import { rowOf, totalMs, type AssignmentIndex, type ScheduleView } from "./week";

export interface RowSource { patients: readonly OrgPatient[]; openGroups: ReadonlySet<string>; staff: readonly StaffMember[]; assignments: AssignmentIndex }
export interface PlanRow { id: string; name: string; /** Takes no shifts. */ isClosed: boolean; /** Only on record: the group or the account is gone. */ isGone: boolean; workMs: number }

const byName = (a: PlanRow, b: PlanRow) => Number(a.isClosed) - Number(b.isClosed) || a.name.localeCompare(b.name, "tr");

/** Rows of the grid. Whoever has a shift in the week always has a row, also after leaving the group or the organization. */
export function planRows(view: ScheduleView, source: RowSource, shifts: readonly OrgShift[], query: string, nameOf: { patient: (id: string) => string; caregiver: (id: string) => string; patientOf: (shift: OrgShift) => string; caregiverOf: (shift: OrgShift) => string }): PlanRow[] {
  const gone = new Map(shifts.filter((shift) => (view === "patient" ? shift.groupId : shift.caregiverUserId) === null).map((shift) => [rowOf(shift, view), shift]));
  const nameIn = (id: string) => {
    const shift = gone.get(id);
    if (shift) return view === "patient" ? nameOf.patientOf(shift) : nameOf.caregiverOf(shift);
    return view === "patient" ? nameOf.patient(id) : nameOf.caregiver(id);
  };
  const ids =
    view === "patient"
      ? [...source.patients.flatMap((patient) => patient.groupId ?? []), ...shifts.map((shift) => rowOf(shift, view))]
      : [...source.staff.filter((member) => member.status === "active" && member.role === "caregiver").map((member) => member.userId), ...shifts.map((shift) => rowOf(shift, view))];
  return [...new Set(ids)]
    .map((id) => ({
      id,
      name: nameIn(id),
      isClosed: gone.has(id) || (view === "patient" && !source.openGroups.has(id)),
      isGone: gone.has(id),
      workMs: totalMs(shifts.filter((shift) => rowOf(shift, view) === id)),
    }))
    .filter((row) => matches(query, row.name))
    .sort(byName);
}
