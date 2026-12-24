import type { InviteRole, InviteSummary } from "../types/org";
import { isRow, num, retryBusy, str } from "./call";
import { ORG_ERROR_CODES, toOrgError, type KnownOrgErrorCode, type OrgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

export const INVITE_FUNCTION = "org-invite-staff";

/** `{ error: CODE }` of a refused call. supabase-js keeps the unread Response on `error.context`. */
async function functionError(error: unknown): Promise<OrgError> {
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
