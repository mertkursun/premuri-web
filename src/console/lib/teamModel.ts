import type { OrgError } from "../services/errors";
import type { BulkAssignResult, OrgTeam } from "../types/org";

/** Pure rules of the teams page (DESIGN-CONSOLE §14.2). The gap of a team is read off the server's preview of "apply the team". */
export const TEAM_NAME_MAX = 60;

export interface MemberGap { assigned: number; total: number }
export interface TeamGap {
  /** Pairs the server would write now. */
  missing: number;
  /** Pairs it would leave alone with a reason (no consent, seat limit, …). */
  blocked: number;
  byMember: ReadonlyMap<string, MemberGap>;
}

/** Every member meets the same patients, so the pairs of the preview divide evenly among the members. */
export function teamGap(preview: BulkAssignResult, memberIds: readonly string[]): TeamGap {
  const pairs = preview.assigned + preview.already + preview.skipped.length;
  const total = memberIds.length > 0 ? Math.round(pairs / memberIds.length) : 0;
  const open = [...preview.toAssign, ...preview.skipped];
  const byMember = new Map(memberIds.map((id) => [id, { total, assigned: Math.max(0, total - open.filter((pair) => pair.memberId === id).length) }]));
  return { missing: preview.toAssign.length, blocked: preview.skipped.length, byMember };
}

/** What the panel knows about the gap of the chosen team. */
export type GapState =
  | { kind: "none" }
  | { kind: "loading" }
  | { kind: "tooLarge" }
  | { kind: "error"; error: OrgError; onRetry: () => void }
  | { kind: "ready"; gap: TeamGap };

export const byName = (a: OrgTeam, b: OrgTeam): number => a.name.localeCompare(b.name, "tr");
export const openTeams = (teams: readonly OrgTeam[]): OrgTeam[] => teams.filter((team) => !team.isArchived).sort(byName);
