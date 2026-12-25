import { isLogoPath } from "../lib/logoModel";
import { done, run } from "./call";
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
const instant = (v: unknown): string | null => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);

const ORG_COLUMNS = "name, timezone, status";
/** `logo_path` (20270120000014), `is_demo` and `demo_resets_at` (20270120000013). */
const ORG_COLUMNS_NOW = `${ORG_COLUMNS}, logo_path, is_demo, demo_resets_at`;
const membershipColumns = (org: string): string => `id, org_id, role, status, confidentiality_ack_at, organizations(${org})`;
/** PostgreSQL's "undefined column": the two migrations are not applied yet, so no organisation is a demo or has a logo. */
const UNDEFINED_COLUMN = "42703";
const codeOf = (error: unknown): unknown => (typeof error === "object" && error !== null ? (error as Record<string, unknown>).code : null);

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
  /* Only an explicit `true` makes a demo; a logo name outside this organisation's folder is no logo. */
  const isDemo = org?.is_demo === true;
  return {
    memberId,
    orgId,
    orgName,
    orgStatus,
    timezone: str(org?.timezone) ?? "Europe/Istanbul",
    role: r.role,
    status: r.status,
    confidentialityAckAt: str(r.confidentiality_ack_at),
    isDemo,
    demoResetsAt: isDemo ? instant(org?.demo_resets_at) : null,
    logoPath: isLogoPath(orgId, org?.logo_path) ? org.logo_path : null,
  };
}

/** The signed-in user's own `org_members` rows (RLS: own row always; console rows of the org with aal2). */
export async function fetchMyMemberships(userId: string): Promise<OrgResult<OrgMembership[]>> {
  try {
    const read = (org: string) => getSupabase().from("org_members").select(membershipColumns(org)).eq("user_id", userId);
    let { data, error } = await read(ORG_COLUMNS_NOW);
    if (error && codeOf(error) === UNDEFINED_COLUMN) ({ data, error } = await read(ORG_COLUMNS));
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
export const acknowledgeConfidentiality = (orgId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc(RPC.ackConfidentiality, { p_org_id: orgId }), done);
