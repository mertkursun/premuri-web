import { ORG_ROLES, type InviteRole, type InviteSummary, type OrgRole } from "../types/org";
import { isRow, num, oneOf, retryBusy, str } from "./call";
import { ORG_ERROR_CODES, orgError, toOrgError, type KnownOrgErrorCode, type OrgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

export const INVITE_FUNCTION = "org-invite-staff";

/** `{ error: CODE }` of a refused call. supabase-js keeps the unread Response on `error.context`. */
export async function functionError(error: unknown): Promise<OrgError> {
  const context = isRow(error) ? error.context : null;
  if (!(context instanceof Response)) return toOrgError(error);
  try {
    const body: unknown = await context.json();
    const code = isRow(body) ? ORG_ERROR_CODES.find((known: KnownOrgErrorCode) => known === str(body.error)) : undefined;
    return code ? { code, messageKey: `errors.org.${code}`, dbCode: null } : { ...toOrgError(null), dbCode: String(context.status) };
  } catch {
    return { ...toOrgError(null), dbCode: String(context.status) };
  }
}

/** Sends up to 100 invites. An address in none of the three numbers had its e-mail refused: its invite was withdrawn. */
export const inviteStaff = (orgId: string, role: InviteRole, emails: readonly string[]): Promise<OrgResult<InviteSummary>> => retryBusy(() => inviteOnce(orgId, role, emails));

async function inviteOnce(orgId: string, role: InviteRole, emails: readonly string[]): Promise<OrgResult<InviteSummary>> {
  try {
    const { data, error } = await getSupabase().functions.invoke<unknown>(INVITE_FUNCTION, { body: { orgId, role, emails } });
    if (error) return { ok: false, error: await functionError(error) };
    const created = isRow(data) ? num(data.created) : null;
    if (!isRow(data) || created === null) return { ok: false, error: toOrgError(null) };
    const skippedExisting = num(data.skipped_existing) ?? 0;
    const skippedInvalid = num(data.skipped_invalid) ?? 0;
    return { ok: true, data: { created, skippedExisting, skippedInvalid, failed: Math.max(0, emails.length - created - skippedExisting - skippedInvalid) } };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}

/** Same length and alphabet as the code in the invitation e-mail (shown there as 4 + 4). */
export const STAFF_INVITE_CODE = /^[A-Z0-9]{8}$/;
export const cleanInviteCode = (raw: string): string => raw.replace(/[\s-]/g, "").toUpperCase();

export interface JoinedOrg { orgId: string; orgName: string | null; role: OrgRole }
/** Refusals the server answers as data (it counts the failed try) instead of raising them. */
const COUNTED_REFUSALS = ["INVALID_CODE", "ORG_INVITE_EMAIL_MISMATCH"] as const;

/**
 * `accept_org_invite`: joins the signed-in account to the organization of the code, the same call the mobile app makes.
 * Never repeated: after a lost connection the first try may have worked.
 */
export async function acceptStaffInvite(code: string): Promise<OrgResult<JoinedOrg>> {
  try {
    const { data, error } = await getSupabase().rpc("accept_org_invite", { p_code: code });
    if (error) return { ok: false, error: toOrgError(error) };
    if (!isRow(data)) return { ok: false, error: toOrgError(null) };
    const refusal = oneOf(COUNTED_REFUSALS, data.error);
    if (refusal) return { ok: false, error: orgError(refusal) };
    const orgId = str(data.org_id);
    const role = oneOf(ORG_ROLES, data.role);
    if (data.error !== undefined || !orgId || !role) return { ok: false, error: toOrgError(null) };
    return { ok: true, data: { orgId, role, orgName: str(data.org_name) } };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}
