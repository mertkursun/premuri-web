import type { OrgTeam, PatientArea } from "../types/org";

/**
 * Team and area filters of the lists (gap plan G11). The area filter reads `area_label` only, the team filter reads team
 * membership only. A filter narrows what is listed; it gives and takes no right.
 */
export interface ScopeFilter { teamId: string | null; area: string | null }

/** The areas in use, each once, in alphabetical order. */
export const areaOptions = (areas: readonly PatientArea[]): string[] =>
  [...new Set(areas.flatMap((row) => row.areaLabel ?? []))].sort((a, b) => a.localeCompare(b, "tr"));

/** A filter that names a team or an area nobody has (an old link) filters nothing. */
export function patientScope(teams: readonly OrgTeam[], areas: readonly PatientArea[], filter: ScopeFilter): (orgPatientId: string) => boolean {
  const team = teams.find((item) => item.id === filter.teamId);
  const inTeam = team ? new Set(team.patientIds) : null;
  const inArea = filter.area !== null && areas.some((row) => row.areaLabel === filter.area) ? new Set(areas.filter((row) => row.areaLabel === filter.area).map((row) => row.orgPatientId)) : null;
  return (orgPatientId) => (inTeam?.has(orgPatientId) ?? true) && (inArea?.has(orgPatientId) ?? true);
}

/** Staff have no area: the area belongs to the patient. */
export function memberScope(teams: readonly OrgTeam[], filter: ScopeFilter): (memberId: string) => boolean {
  const team = teams.find((item) => item.id === filter.teamId);
  const inTeam = team ? new Set(team.memberIds) : null;
  return (memberId) => inTeam?.has(memberId) ?? true;
}
