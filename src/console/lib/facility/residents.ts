import { matches } from "../format";
import type { Resident, ResidentStatus } from "../../types/facility";
import type { ConsoleRole } from "../../types/org";
import { doorPlate } from "./bedMap";

/** The residents list: who is shown under which tab, and in which order. */
export const RESIDENT_TABS = ["all", "present", "away", "pending"] as const;
export type ResidentTab = (typeof RESIDENT_TABS)[number];

const AWAY: readonly ResidentStatus[] = ["on_leave", "in_hospital", "missing"];
const ENDED: readonly ResidentStatus[] = ["discharged", "deceased"];
const WAITING: readonly ResidentStatus[] = ["pending_consent", "applicant", "waitlisted"];

export const isLiving = (resident: Resident): boolean => !ENDED.includes(resident.status);
export function inTab(resident: Resident, tab: ResidentTab): boolean {
  if (!isLiving(resident)) return false;
  if (tab === "present") return resident.status === "admitted";
  if (tab === "away") return AWAY.includes(resident.status);
  if (tab === "pending") return WAITING.includes(resident.status);
  return true;
}
export const tabCounts = (residents: readonly Resident[]): Record<ResidentTab, number> =>
  Object.fromEntries(RESIDENT_TABS.map((tab) => [tab, residents.filter((resident) => inTab(resident, tab)).length])) as Record<ResidentTab, number>;

export interface ResidentFilter { tab: ResidentTab; unitId: string | null; search: string; isMissingBirthYear: boolean }
export const plateOf = (resident: Resident): string | null => doorPlate(resident.roomName, resident.bedLabel);

/** Filtered and in door-plate order; residents without a bed come last, by name. */
export function filterResidents(residents: readonly Resident[], filter: ResidentFilter): Resident[] {
  return residents
    .filter((resident) => inTab(resident, filter.tab))
    .filter((resident) => filter.unitId === null || resident.unitId === filter.unitId)
    .filter((resident) => !filter.isMissingBirthYear || resident.birthYear === null)
    .filter((resident) => matches(filter.search, resident.displayName, plateOf(resident), resident.externalRef))
    .sort((a, b) => {
      const [first, second] = [plateOf(a), plateOf(b)];
      if (first && second) return first.localeCompare(second, "tr", { numeric: true });
      if (first || second) return first ? -1 : 1;
      return a.displayName.localeCompare(b.displayName, "tr");
    });
}

/** Clinical records open only with a live consent. */
export const isClinicalOpen = (resident: Resident): boolean => resident.consent === "granted" && resident.groupId !== null;
export const missingBirthYears = (residents: readonly Resident[]): number => residents.filter((resident) => isLiving(resident) && resident.birthYear === null).length;

/** The longest note a status change takes (`org_resident_set_status`, 20270201000031). */
export const STATUS_NOTE_MAX = 280;

/**
 * Where a status may go, by hand: the server's `org_resident_next_statuses`, without the steps `org_resident_set_status`
 * has no event for (an applicant or a waiting-list entry is not moved here). Only to offer choices; the server decides.
 */
const NEXT_STATUSES: Readonly<Record<ResidentStatus, readonly ResidentStatus[]>> = {
  applicant: [],
  waitlisted: [],
  pending_consent: ["admitted", "discharged"],
  admitted: ["on_leave", "in_hospital", "missing", "discharged", "deceased"],
  on_leave: ["admitted", "in_hospital", "missing", "discharged", "deceased"],
  in_hospital: ["admitted", "missing", "discharged", "deceased"],
  missing: ["admitted", "in_hospital", "discharged", "deceased"],
  discharged: [],
  deceased: ["admitted"],
};

/** Discharge and death end the stay: the bed is freed. */
export const endsStay = (status: ResidentStatus): boolean => ENDED.includes(status);

/** An absence and the way back from one: the only steps a coordinator may take. */
const isAbsenceStep = (from: ResidentStatus, to: ResidentStatus): boolean => AWAY.includes(to) || (to === "admitted" && AWAY.includes(from));

/** The statuses this role may choose next. Taking a death back is the owner's alone; ending a stay and admitting need owner or manager. */
export function nextStatuses(from: ResidentStatus, role: ConsoleRole): ResidentStatus[] {
  return NEXT_STATUSES[from].filter((to) => {
    if (from === "deceased") return role === "owner";
    return role !== "coordinator" || isAbsenceStep(from, to);
  });
}
