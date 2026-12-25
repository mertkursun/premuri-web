import {
  CANDIDATE_ROLES, CONSENT_METHODS, CONSENT_STATUSES, CONSENT_SUBJECTS, PATIENT_STATUSES, STAFF_GROUP_ROLES,
  type ConsentCandidate, type ConsentSubject, type FamilyRole, type GroupConsent, type OrgPatient, type StaffLink,
} from "../types/org";
import type { PatientPatch } from "../lib/patientForm";
import { isRow, list, num, oneOf, run, runPaged, str, type PagedResult, type Row } from "./call";
import { orgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

const PATIENT_COLUMNS = "id, group_id, display_name, external_ref, address_line, has_geo, status, created_at";
const CONSENT_COLUMNS = "id, group_id, status, method, subject, subject_user_id, subject_name_snapshot, attested_by, document_ref, signed_on, requested_at, granted_at, revoked_at";

export function parsePatient(r: Row): OrgPatient | null {
  const id = str(r.id);
  const displayName = str(r.display_name);
  const status = oneOf(PATIENT_STATUSES, r.status);
  const createdAt = str(r.created_at);
  if (!id || !displayName || !status || !createdAt) return null;
  return { id, displayName, status, createdAt, groupId: str(r.group_id), externalRef: str(r.external_ref), addressLine: str(r.address_line), hasGeo: r.has_geo === true };
}

export function parseConsent(r: Row): GroupConsent | null {
  const id = str(r.id);
  const status = oneOf(CONSENT_STATUSES, r.status);
  const method = oneOf(CONSENT_METHODS, r.method);
  const subject = oneOf(CONSENT_SUBJECTS, r.subject);
  const requestedAt = str(r.requested_at);
  if (!id || !status || !method || !subject || !requestedAt) return null;
  return {
    id, status, method, subject, requestedAt,
    groupId: str(r.group_id),
    subjectUserId: str(r.subject_user_id),
    subjectName: str(r.subject_name_snapshot),
    attestedBy: str(r.attested_by),
    documentRef: str(r.document_ref),
    signedOn: str(r.signed_on),
    grantedAt: str(r.granted_at),
    revokedAt: str(r.revoked_at),
  };
}

const isLive = (consent: GroupConsent): boolean => consent.status === "pending" || consent.status === "granted";

/** The consent that counts for a group: the live one, otherwise the most recent (same rule as the overview RPC). */
export function currentConsent(consents: readonly GroupConsent[]): GroupConsent | null {
  return [...consents].sort((a, b) => Number(isLive(b)) - Number(isLive(a)) || b.requestedAt.localeCompare(a.requestedAt))[0] ?? null;
}

/** The register: administrative fields only (`org_patients` is not a clinical table; coordinates are never readable). */
export const fetchPatients = (orgId: string): Promise<PagedResult<OrgPatient>> =>
  runPaged((from, to) => getSupabase().from("org_patients").select(PATIENT_COLUMNS).eq("org_id", orgId).order("display_name").order("id").range(from, to), parsePatient);

/** `null` data = no such patient in this organization. */
export const fetchPatientByGroup = (orgId: string, groupId: string): Promise<OrgResult<{ patient: OrgPatient | null }>> =>
  run(
    () => getSupabase().from("org_patients").select(PATIENT_COLUMNS).eq("org_id", orgId).eq("group_id", groupId).maybeSingle(),
    (data) => (data === null ? { patient: null } : isRow(data) ? { patient: parsePatient(data) } : null),
  );

export const fetchConsents = (orgId: string): Promise<PagedResult<GroupConsent>> =>
  runPaged((from, to) => getSupabase().from("org_group_consents").select(CONSENT_COLUMNS).eq("org_id", orgId).order("requested_at", { ascending: false }).order("id").range(from, to), parseConsent);

export const fetchGroupConsents = (orgId: string, groupId: string): Promise<OrgResult<GroupConsent[]>> =>
  runPaged((from, to) => getSupabase().from("org_group_consents").select(CONSENT_COLUMNS).eq("org_id", orgId).eq("group_id", groupId).order("requested_at", { ascending: false }).range(from, to), parseConsent);

function parseStaffLink(r: Row): StaffLink | null {
  const groupId = str(r.group_id);
  const memberId = str(r.org_member_id);
  const role = oneOf(STAFF_GROUP_ROLES, r.role);
  return groupId && memberId && role ? { groupId, memberId, role, joinedAt: str(r.joined_at) } : null;
}

/** Staff rows of the organization's groups; RLS never shows family or patient rows here. */
export const fetchStaffLinks = (orgId: string): Promise<OrgResult<StaffLink[]>> =>
  runPaged(
    (from, to) => getSupabase().from("care_group_members").select("group_id, org_member_id, role, joined_at, org_members!inner(org_id)").eq("org_members.org_id", orgId).order("id").range(from, to),
    parseStaffLink,
  );

export interface NewPatient {
  displayName: string;
  externalRef: string | null;
  addressLine: string | null;
  geo: { lat: number; lng: number } | null;
}

export const createPatientGroup = (orgId: string, input: NewPatient): Promise<OrgResult<{ groupId: string }>> =>
  run(
    () =>
      getSupabase().rpc("org_create_patient_group", {
        p_org_id: orgId,
        p_display_name: input.displayName,
        p_external_ref: input.externalRef,
        p_address_line: input.addressLine,
        p_geo_lat: input.geo?.lat ?? null,
        p_geo_lng: input.geo?.lng ?? null,
      }),
    (data) => {
      const groupId = isRow(data) ? str(data.group_id) : null;
      return groupId ? { groupId } : null;
    },
  );

/**
 * Edits the register entry directly (RLS: a console role of that organization with aal2; column grants allow exactly these
 * fields; the server writes the `patient_update` audit row with the changed column names). A row that RLS hides answers
 * with zero rows and no error: that is a failure here, never a success.
 */
export async function updatePatient(orgId: string, patientId: string, patch: PatientPatch): Promise<OrgResult<true>> {
  const result = await run(
    () => getSupabase().from("org_patients").update(patch).eq("id", patientId).eq("org_id", orgId).select("id"),
    (data) => (Array.isArray(data) ? data.length : null),
  );
  if (!result.ok) return result;
  return result.data === 1 ? { ok: true, data: true } : { ok: false, error: orgError("NOT_FOUND") };
}

export const createFamilyInvite = (groupId: string, role: FamilyRole): Promise<OrgResult<string>> =>
  run(() => getSupabase().rpc("org_create_family_invite", { p_group_id: groupId, p_role: role }), str);

function parseCandidate(r: Row): ConsentCandidate | null {
  const userId = str(r.user_id);
  const role = oneOf(CANDIDATE_ROLES, r.group_role);
  return userId && role ? { userId, name: str(r.full_name), role } : null;
}

/** Family members who may be asked for consent. Empty = nobody has joined the group yet. */
export const fetchConsentCandidates = (groupId: string): Promise<OrgResult<ConsentCandidate[]>> =>
  run(() => getSupabase().rpc("org_consent_candidates", { p_group_id: groupId }), (data) => (Array.isArray(data) ? list(data, parseCandidate) : null));

export const requestConsent = (groupId: string, subjectUserId: string): Promise<OrgResult<string>> =>
  run(() => getSupabase().rpc("request_org_consent", { p_group_id: groupId, p_subject_user_id: subjectUserId }), str);

export interface Attestation { documentRef: string; signedOn: string; subject: ConsentSubject }

export const attestConsent = (groupId: string, input: Attestation): Promise<OrgResult<string>> =>
  run(() => getSupabase().rpc("org_attest_consent", { p_group_id: groupId, p_document_ref: input.documentRef, p_signed_on: input.signedOn, p_subject: input.subject }), str);

export const revokeConsent = (groupId: string): Promise<OrgResult<{ hasNewOwner: boolean; staffRemoved: number }>> =>
  run(
    () => getSupabase().rpc("revoke_org_consent", { p_group_id: groupId }),
    (data) => (isRow(data) ? { hasNewOwner: data.has_new_owner === true, staffRemoved: num(data.staff_removed) ?? 0 } : null),
  );

/** Scheduled shifts of a group that have not started: what revoking the consent cancels. */
export async function countGroupFutureShifts(groupId: string, nowIso: string): Promise<OrgResult<number>> {
  return run(
    async () => {
      const { count, error } = await getSupabase().from("org_shifts").select("id", { count: "exact", head: true }).eq("group_id", groupId).eq("status", "scheduled").gt("starts_at", nowIso);
      return { data: count, error };
    },
    num,
  );
}

