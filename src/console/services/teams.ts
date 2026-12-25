import type { OrgTeam, PatientArea } from "../types/org";
import { hasOnly, isRow, list, num, oneOf, run, runPaged, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * Teams and patient areas (gap plan G04, G06; `20270120000001_org_teams.sql`, `…03_org_team_rpcs.sql`). Console roles
 * read the three team tables; the functions below are their only writers (owner and manager).
 */
const TEAM_COLUMNS = "id, name, archived_at, org_team_members(org_member_id), org_team_patients(org_patient_id)";

export function parseTeam(r: Row): OrgTeam | null {
  const id = str(r.id);
  const name = str(r.name);
  if (!id || !name) return null;
  return {
    id, name,
    isArchived: str(r.archived_at) !== null,
    memberIds: list(r.org_team_members, (row) => str(row.org_member_id)),
    patientIds: list(r.org_team_patients, (row) => str(row.org_patient_id)),
  };
}

/** Every team of the organization with its staff and patients, archived ones included. */
export const fetchTeams = (orgId: string): Promise<OrgResult<OrgTeam[]>> =>
  runPaged((from, to) => getSupabase().from("org_teams").select(TEAM_COLUMNS).eq("org_id", orgId).order("name").order("id").range(from, to), parseTeam);

function parseArea(r: Row): PatientArea | null {
  const orgPatientId = str(r.id);
  return orgPatientId ? { orgPatientId, groupId: str(r.group_id), areaLabel: str(r.area_label) } : null;
}

/** "Bölge / birim" of every patient: an administrative field, read apart so that the register read stays as it is. */
export const fetchPatientAreas = (orgId: string): Promise<OrgResult<PatientArea[]>> =>
  runPaged((from, to) => getSupabase().from("org_patients").select("id, group_id, area_label").eq("org_id", orgId).order("id").range(from, to), parseArea);

const TEAM_STATUSES = ["created", "saved", "archived", "restored", "already"];

/** `{team_id, status}` of save, archive and restore. */
function parseTeamChange(data: unknown): { teamId: string } | null {
  if (!isRow(data) || !hasOnly(data, ["team_id", "status"])) return null;
  const teamId = str(data.team_id);
  return teamId && TEAM_STATUSES.includes(str(data.status) ?? "") ? { teamId } : null;
}

/** `{team_id, count}` of the two member lists. */
function parseTeamCount(data: unknown): { teamId: string; count: number } | null {
  if (!isRow(data) || !hasOnly(data, ["team_id", "count"])) return null;
  const teamId = str(data.team_id);
  const count = num(data.count);
  return teamId && count !== null ? { teamId, count } : null;
}

/** A new team (`teamId` null) or a new name. A name is taken once per organization: ORG_TEAM_NAME_TAKEN. */
export const saveTeam = (orgId: string, teamId: string | null, name: string): Promise<OrgResult<{ teamId: string }>> =>
  run(() => getSupabase().rpc("org_save_team", { p_org_id: orgId, p_team_id: teamId, p_name: name }), parseTeamChange);
/** Seats already given stay; the team leaves the filters and the bulk screen. */
export const archiveTeam = (teamId: string): Promise<OrgResult<{ teamId: string }>> => run(() => getSupabase().rpc("org_archive_team", { p_team_id: teamId }), parseTeamChange);
export const restoreTeam = (teamId: string): Promise<OrgResult<{ teamId: string }>> => run(() => getSupabase().rpc("org_restore_team", { p_team_id: teamId }), parseTeamChange);
/** Replaces the staff of the team; every id must be an active member. */
export const setTeamMembers = (teamId: string, memberIds: readonly string[]): Promise<OrgResult<{ teamId: string; count: number }>> =>
  run(() => getSupabase().rpc("org_set_team_members", { p_team_id: teamId, p_member_ids: [...memberIds] }), parseTeamCount);
/** Replaces the patients of the team; every id must be a pending or active patient. */
export const setTeamPatients = (teamId: string, patientIds: readonly string[]): Promise<OrgResult<{ teamId: string; count: number }>> =>
  run(() => getSupabase().rpc("org_set_team_patients", { p_team_id: teamId, p_patient_ids: [...patientIds] }), parseTeamCount);

const AREA_STATUSES = ["saved", "unchanged"] as const;
export interface AreaChange { orgPatientId: string; status: (typeof AREA_STATUSES)[number]; areaLabel: string | null }

function parseAreaChange(data: unknown): AreaChange | null {
  if (!isRow(data) || !hasOnly(data, ["org_patient_id", "status", "area_label"])) return null;
  const orgPatientId = str(data.org_patient_id);
  const status = oneOf(AREA_STATUSES, data.status);
  if (!orgPatientId || !status || (data.area_label !== null && typeof data.area_label !== "string")) return null;
  return { orgPatientId, status, areaLabel: str(data.area_label) };
}

/** "Bölge / birim" of a patient (owner and manager; `20270120000006`). An empty text clears it; 40 characters at most. */
export const setPatientArea = (orgPatientId: string, areaLabel: string): Promise<OrgResult<AreaChange>> =>
  run(() => getSupabase().rpc("org_set_patient_area", { p_org_patient_id: orgPatientId, p_area_label: areaLabel }), parseAreaChange);
