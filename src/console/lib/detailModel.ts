import type { GroupDetail, GroupDose, GroupTeamMember, GroupVisit } from "../types/org";

/** Pure rules of the patient page (DESIGN-CONSOLE §8.7). */
export interface DoseSummary { given: number; planned: number; next: string | null }

export const summarizeDoses = (doses: readonly GroupDose[]): DoseSummary => ({
  given: doses.filter((dose) => dose.status === "given").length,
  planned: doses.length,
  next: doses.filter((dose) => dose.status === "pending").map((dose) => dose.time).sort()[0] ?? null,
});

export const sortDoses = (doses: readonly GroupDose[]): GroupDose[] => [...doses].sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name, "tr"));

/** Oldest day first, so today stands at the end of the strip. */
export const sortDays = (detail: GroupDetail) => [...detail.checkins].sort((a, b) => a.date.localeCompare(b.date));

/** Staff take seats, family members do not: two lists, never one. */
export const splitTeam = (team: readonly GroupTeamMember[]): { staff: GroupTeamMember[]; family: GroupTeamMember[] } => ({
  staff: team.filter((member) => member.isStaff),
  family: team.filter((member) => !member.isStaff),
});

export const visitMs = (visit: GroupVisit, now: Date): number => (visit.checkOutAt ? Date.parse(visit.checkOutAt) : now.getTime()) - Date.parse(visit.checkInAt);
