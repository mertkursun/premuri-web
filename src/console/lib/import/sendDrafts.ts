import type { OrgError } from "../../services/errors";
import type { StaffDraft } from "../../services/import";
import type { StaffSync } from "../../services/importContract";
import type { OrgResult } from "../../services/orgSession";
import { INVITE_ROLES, type InviteRole, type InviteSummary } from "../../types/org";
import { INVITE_MAX } from "../staffModel";
import { chunksOf } from "./run";

export interface SendState { status: "sending" | "ended"; total: number; done: number; sent: number; failed: number; error: OrgError | null }
interface SendCalls { invite: (role: InviteRole, emails: readonly string[]) => Promise<OrgResult<InviteSummary>>; sync: () => Promise<OrgResult<StaffSync>> }

/**
 * Sends prepared invitations role by role, a hundred at a time, and tells the server after each part which ones went out.
 * A refusal ends it; what is left stays a draft. The same draft is never invited twice: the server skips an open invitation.
 */
export async function sendDrafts(drafts: readonly StaffDraft[], calls: SendCalls, onProgress: (state: SendState) => void): Promise<void> {
  const parts = INVITE_ROLES.flatMap((role) => chunksOf(drafts.filter((draft) => draft.role === role), INVITE_MAX).map((part) => ({ role, emails: part.map((draft) => draft.email) })));
  let state: SendState = { status: "sending", total: drafts.length, done: 0, sent: 0, failed: 0, error: null };
  onProgress(state);
  for (const { role, emails } of parts) {
    const reply = await calls.invite(role, emails);
    if (!reply.ok) {
      onProgress({ ...state, status: "ended", error: reply.error });
      return;
    }
    const { created, failed, skippedInvalid } = reply.data;
    state = { ...state, done: state.done + emails.length, sent: state.sent + created, failed: state.failed + failed + skippedInvalid };
    const synced = await calls.sync();
    if (!synced.ok) {
      onProgress({ ...state, status: "ended", error: synced.error });
      return;
    }
    onProgress(state);
  }
  onProgress({ ...state, status: "ended" });
}
