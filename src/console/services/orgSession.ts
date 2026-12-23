import { ORG_ROLES, type OrgMembership, type OrgRole, type OrgStatus } from "../types/org";
import { toOrgError, type OrgError } from "./errors";
import { getSupabase } from "./supabase";

/**
 * Organization session reads and writes (ENTERPRISE-PRD §8.1). None of these exist on the live database yet
 * (migrations E01/E10 are pending); names follow the PRD and tests mock this module.
 */
export const RPC = {
  orgRole: "org_role",
  /* Not in PRD §8.2: the PRD has `org_members.confidentiality_ack_at` but no write path (no client UPDATE). */
  ackConfidentiality: "ack_org_confidentiality",
} as const;

export type OrgResult<T> = { ok: true; data: T } | { ok: false; error: OrgError };

const ORG_STATUSES: readonly OrgStatus[] = ["active", "grace", "terminated"];
const isRole = (v: unknown): v is OrgRole => typeof v === "string" && (ORG_ROLES as readonly string[]).includes(v);
const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);

/** Validates one row of the membership query; a row that does not fit is dropped, never guessed. */
export function parseMembership(row: unknown): OrgMembership | null {
  if (typeof row !== "object" || row === null) return null;
  const r = row as Record<string, unknown>;
  const orgRaw = Array.isArray(r.organizations) ? r.organizations[0] : r.organizations;
  const org = typeof orgRaw === "object" && orgRaw !== null ? (orgRaw as Record<string, unknown>) : null;
  const memberId = str(r.id);
  const orgId = str(r.org_id);
  const orgName = str(org?.name);
  if (!memberId || !orgId || !orgName || !isRole(r.role)) return null;
  if (r.status !== "active" && r.status !== "offboarded") return null;
  const orgStatus = ORG_STATUSES.find((s) => s === org?.status) ?? "active";
  return {
    memberId,
    orgId,
    orgName,
    orgStatus,
    timezone: str(org?.timezone) ?? "Europe/Istanbul",
    role: r.role,
    status: r.status,
    confidentialityAckAt: str(r.confidentiality_ack_at),
  };
}

/** The signed-in user's own `org_members` rows (RLS: own row always; console rows of the org with aal2). */
export async function fetchMyMemberships(userId: string): Promise<OrgResult<OrgMembership[]>> {
  try {
    const { data, error } = await getSupabase()
      .from("org_members")
      .select("id, org_id, role, status, confidentiality_ack_at, organizations(name, timezone, status)")
      .eq("user_id", userId);
    if (error) return { ok: false, error: toOrgError(error) };
    const rows = Array.isArray(data) ? data : [];
    return { ok: true, data: rows.map(parseMembership).filter((m): m is OrgMembership => m !== null) };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}

/** The caller's live, active role in an organization (`null` = no active membership). */
export async function fetchOrgRole(orgId: string): Promise<OrgResult<OrgRole | null>> {
  try {
    const { data, error } = await getSupabase().rpc(RPC.orgRole, { p_org_id: orgId });
    if (error) return { ok: false, error: toOrgError(error) };
    return { ok: true, data: isRole(data) ? data : null };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}

/** Records the confidentiality pledge for the caller's membership in one organization. */
export async function acknowledgeConfidentiality(orgId: string): Promise<OrgResult<true>> {
  try {
    const { error } = await getSupabase().rpc(RPC.ackConfidentiality, { p_org_id: orgId });
    return error ? { ok: false, error: toOrgError(error) } : { ok: true, data: true };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}
