import {
  INVITE_ROLES, ORG_ROLES, VISIT_STATUSES,
  type OffboardImpact, type OrgRole, type PendingInvite, type StaffGroupRole, type StaffMember, type SeatUsage, type StaffShift, type StaffVisit,
} from "../types/org";
import { done, embedded, isRow, list, num, oneOf, run, runPaged, str, type Row } from "./call";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

type MemberRow = Omit<StaffMember, "name" | "email" | "lastVisitAt">;

export function parseMemberRow(r: Row): MemberRow | null {
  const memberId = str(r.id);
  const userId = str(r.user_id);
  const role = oneOf(ORG_ROLES, r.role);
  const status = oneOf(["active", "offboarded"] as const, r.status);
  const joinedAt = str(r.joined_at);
  return memberId && userId && role && status && joinedAt ? { memberId, userId, role, status, joinedAt, offboardedAt: str(r.offboarded_at) } : null;
}

const NAME_CHUNK = 100;
interface NamedUser { userId: string; name: string }

const chunks = <T>(items: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

function parseProfile(r: Row): NamedUser | null {
  const userId = str(r.id);
  const name = str(r.full_name);
  return userId && name ? { userId, name } : null;
}

/** `member_profiles` answers only for the caller and for people who share a care group with the caller. */
async function fetchVisibleNames(userIds: readonly string[]): Promise<NamedUser[]> {
  const results = await Promise.all(
    chunks(userIds, NAME_CHUNK).map((ids) => runPaged((from, to) => getSupabase().from("member_profiles").select("id, full_name").in("id", ids).range(from, to), parseProfile)),
  );
  return results.flatMap((result) => (result.ok ? result.data : []));
}

interface VisitName extends NamedUser { at: string }
const RECENT_VISITS = 1000;

function parseVisitName(r: Row): VisitName | null {
  const userId = str(r.caregiver_user_id);
  const name = str(r.caregiver_name_snapshot);
  const at = str(r.check_in_at);
  return userId && name && at ? { userId, name, at } : null;
}

/** Newest first; carries the caregiver's name as it was at check-in. */
const fetchRecentVisitNames = (orgId: string): Promise<OrgResult<VisitName[]>> =>
  run(
    () => getSupabase().from("org_visits").select("caregiver_user_id, caregiver_name_snapshot, check_in_at").eq("org_id", orgId).order("check_in_at", { ascending: false }).limit(RECENT_VISITS),
    (data) => (Array.isArray(data) ? data.flatMap((row) => (isRow(row) ? (parseVisitName(row) ?? []) : [])) : null),
  );

interface DirectoryEntry { memberId: string; name: string | null; email: string | null }
const DIRECTORY_PAGE = 500;
const DIRECTORY_MAX_PAGES = 40;

type DirectorySource = "org_staff_directory" | "org_staff_names";

/** The address is read from the directory only: the names-only list never carries one into the console. */
const parseDirectoryEntry = (source: DirectorySource) => (r: Row): DirectoryEntry | null => {
  const memberId = str(r.member_id);
  return memberId ? { memberId, name: str(r.full_name), email: source === "org_staff_directory" ? str(r.email) : null } : null;
};

/**
 * The active staff, page by page (the next page starts after the last member id). `org_staff_directory` gives owner and
 * manager names and addresses; `org_staff_names` gives a coordinator the names and nothing else.
 */
async function fetchDirectory(orgId: string, source: DirectorySource): Promise<OrgResult<DirectoryEntry[]>> {
  let entries: DirectoryEntry[] = [];
  let after: string | null = null;
  for (let page = 0; page < DIRECTORY_MAX_PAGES; page += 1) {
    const cursor: string | null = after;
    const result: OrgResult<DirectoryEntry[]> = await run(() => getSupabase().rpc(source, { p_org_id: orgId, p_after_member_id: cursor }), (data) => (Array.isArray(data) ? list(data, parseDirectoryEntry(source)) : null));
    if (!result.ok) return result;
    entries = [...entries, ...result.data];
    after = result.data.at(-1)?.memberId ?? null;
    if (result.data.length < DIRECTORY_PAGE) break;
  }
  return { ok: true, data: entries };
}

/**
 * Members of the organization. Owners and managers get names and addresses of active staff from the directory; a
 * coordinator gets the names only (no address reaches them). Former staff are in neither: their name comes from the
 * profiles this user may see, else from the newest visit record, else it stays null. A failed name read never hides the list.
 */
export async function fetchStaff(orgId: string, canReadDirectory: boolean): Promise<OrgResult<StaffMember[]>> {
  const members = await runPaged(
    (from, to) => getSupabase().from("org_members").select("id, user_id, role, status, joined_at, offboarded_at").eq("org_id", orgId).order("joined_at").order("id").range(from, to),
    parseMemberRow,
  );
  if (!members.ok) return members;
  const [directory, profiles, visits] = await Promise.all([fetchDirectory(orgId, canReadDirectory ? "org_staff_directory" : "org_staff_names"), fetchVisibleNames(members.data.map((m) => m.userId)), fetchRecentVisitNames(orgId)]);
  const visitList = visits.ok ? visits.data : [];
  return {
    ok: true,
    data: members.data.map((member) => {
      const visit = visitList.find((v) => v.userId === member.userId);
      const entry = directory.ok ? directory.data.find((d) => d.memberId === member.memberId) : undefined;
      return { ...member, email: entry?.email ?? null, name: entry?.name ?? profiles.find((p) => p.userId === member.userId)?.name ?? visit?.name ?? null, lastVisitAt: visit?.at ?? null };
    }),
  };
}

/** Caregiver seats as the server counts them when it assigns one (owner and manager). No contract in force = limit 0. */
export const fetchSeatUsage = (orgId: string): Promise<OrgResult<SeatUsage>> =>
  run(
    () => getSupabase().rpc("org_seat_usage", { p_org_id: orgId }),
    (data) => {
      const row = Array.isArray(data) ? data[0] : null;
      const limit = isRow(row) ? num(row.seat_limit) : null;
      const used = isRow(row) ? num(row.seats_used) : null;
      return limit === null || used === null ? null : { limit, used };
    },
  );

function parseInvite(r: Row): PendingInvite | null {
  const id = str(r.id);
  const email = str(r.email);
  const role = oneOf(INVITE_ROLES, r.role);
  const expiresAt = str(r.expires_at);
  return id && email && role && expiresAt ? { id, email, role, expiresAt } : null;
}

/** Invites that are neither accepted nor revoked, expired ones included (they still block a second invite). */
export const fetchPendingInvites = (orgId: string): Promise<OrgResult<PendingInvite[]>> =>
  runPaged(
    (from, to) => getSupabase().from("org_member_invites_public").select("id, email, role, expires_at").eq("org_id", orgId).is("accepted_at", null).is("revoked_at", null).order("expires_at").order("id").range(from, to),
    parseInvite,
  );

function parseStaffShift(r: Row): StaffShift | null {
  const id = str(r.id);
  const startsAt = str(r.starts_at);
  const endsAt = str(r.ends_at);
  return id && startsAt && endsAt ? { id, groupId: str(r.group_id), orgPatientId: str(r.org_patient_id), caregiverUserId: str(r.caregiver_user_id), startsAt, endsAt } : null;
}

export const fetchScheduledShifts = (orgId: string, fromIso: string, toIso: string): Promise<OrgResult<StaffShift[]>> =>
  runPaged(
    (from, to) => getSupabase().from("org_shifts").select("id, group_id, org_patient_id, caregiver_user_id, starts_at, ends_at").eq("org_id", orgId).eq("status", "scheduled").gte("starts_at", fromIso).lt("starts_at", toIso).order("starts_at").order("id").range(from, to),
    parseStaffShift,
  );

function parseStaffVisit(r: Row): StaffVisit | null {
  const id = str(r.id);
  const checkInAt = str(r.check_in_at);
  const status = oneOf(VISIT_STATUSES, r.status);
  return id && checkInAt && status ? { id, checkInAt, status, checkOutAt: str(r.check_out_at), patientName: str(embedded(r.org_patients)?.display_name) } : null;
}

const LAST_VISITS = 5;
export const fetchLastVisits = (orgId: string, userId: string): Promise<OrgResult<StaffVisit[]>> =>
  run(
    () => getSupabase().from("org_visits").select("id, check_in_at, check_out_at, status, org_patients(display_name)").eq("org_id", orgId).eq("caregiver_user_id", userId).order("check_in_at", { ascending: false }).limit(LAST_VISITS),
    (data) => (Array.isArray(data) ? data.flatMap((row) => (isRow(row) ? (parseStaffVisit(row) ?? []) : [])) : null),
  );

async function count(request: PromiseLike<{ count: number | null; error: unknown }>): Promise<OrgResult<number>> {
  return run(async () => {
    const { count: data, error } = await request;
    return { data, error };
  }, num);
}

/** Withdraws an invitation that is still open; an accepted, withdrawn or expired one answers ORG_INVITE_NOT_PENDING. */
export const cancelInvite = (inviteId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc("org_cancel_staff_invite", { p_invite_id: inviteId }), done);

/** What `org_offboard_member` is about to undo, counted live for the confirmation. */
export async function fetchOffboardImpact(orgId: string, member: Pick<StaffMember, "memberId" | "userId" | "email">, nowIso: string): Promise<OrgResult<OffboardImpact>> {
  const client = getSupabase();
  const { email } = member;
  const [groups, futureShifts, openVisits, pendingInvites] = await Promise.all([
    count(client.from("care_group_members").select("id", { count: "exact", head: true }).eq("org_member_id", member.memberId)),
    count(client.from("org_shifts").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("caregiver_user_id", member.userId).eq("status", "scheduled").gt("starts_at", nowIso)),
    count(client.from("org_visits").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("caregiver_user_id", member.userId).eq("status", "open")),
    email === null ? null : count(client.from("org_member_invites_public").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("email", email.toLowerCase()).is("accepted_at", null).is("revoked_at", null)),
  ]);
  if (!groups.ok) return groups;
  if (!futureShifts.ok) return futureShifts;
  if (!openVisits.ok) return openVisits;
  if (pendingInvites && !pendingInvites.ok) return pendingInvites;
  return { ok: true, data: { pendingInvites: pendingInvites?.data ?? null, groups: groups.data, futureShifts: futureShifts.data, openVisits: openVisits.data } };
}

export const assignStaff = (groupId: string, memberId: string, role: StaffGroupRole): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_assign_staff", { p_group_id: groupId, p_member_id: memberId, p_group_role: role }), done);
export const unassignStaff = (groupId: string, memberId: string): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_unassign_staff", { p_group_id: groupId, p_member_id: memberId }), done);
export const setMemberRole = (memberId: string, role: OrgRole): Promise<OrgResult<true>> =>
  run(() => getSupabase().rpc("org_set_member_role", { p_member_id: memberId, p_role: role }), done);
/** A family place the person still holds after leaving, as the server lists it in the answer. */
export interface KeptSeat { seatId: string; groupId: string; patientName: string | null }
const parseKeptSeat = (r: Row): KeptSeat | null => {
  const seatId = str(r.seat_id);
  const groupId = str(r.group_id);
  return seatId && groupId ? { seatId, groupId, patientName: str(r.patient_name) } : null;
};

/** Answers `offboarded`, or `already` when a colleague was faster; both end the access as staff. `familySeats` = family access that stays. */
export const offboardMember = (memberId: string): Promise<OrgResult<{ familySeats: KeptSeat[] }>> =>
  run(() => getSupabase().rpc("org_offboard_member", { p_member_id: memberId }), (data) => (isRow(data) && str(data.status) ? { familySeats: list(data.family_seats, parseKeptSeat) } : null));
