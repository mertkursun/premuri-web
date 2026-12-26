import { matches } from "../format";
import type { Resident, ResidentStatus } from "../../types/facility";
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
