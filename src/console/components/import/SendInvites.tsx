import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useImportText } from "../../hooks/import/useImportText";
import { keys } from "../../hooks/queryKeys";
import { useOrgScope } from "../../hooks/useOrgScope";
import { sendDrafts, type SendState } from "../../lib/import/sendDrafts";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { orThrow, orThrowPaged, type Paged } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchStaffDrafts, syncStaffDrafts, type StaffDraft } from "../../services/import";
import { inviteStaff } from "../../services/invites";
import { fetchSeatUsage } from "../../services/staff";
import { INVITE_ROLES, type SeatUsage } from "../../types/org";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";

/** Staff: an import only prepares the invitations. They go out here, on a press of their own. */
export function SendInvites({ importId }: { importId: string }) {
  const { tx } = useImportText();
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const [state, setState] = useState<SendState | null>(null);
  const [isLater, setIsLater] = useState(false);
  const drafts = useQuery<Paged<StaffDraft>, OrgError, StaffDraft[]>({ queryKey: [...keys.importReport(orgId, importId), "drafts"], queryFn: () => orThrowPaged(fetchStaffDrafts(importId)), select: (page) => page.rows, refetchOnMount: "always" });
  const seats = useQuery<SeatUsage, OrgError>({ queryKey: [...keys.importState(orgId), "seats"], queryFn: () => orThrow(fetchSeatUsage(orgId)) }).data;
  if (!drafts.data) return drafts.error ? <LoadError error={drafts.error} onRetry={() => void drafts.refetch()} /> : <LoadingState />;

  const list = drafts.data;
  const isSending = state?.status === "sending";
  const send = async () => {
    if (isSending) return;
    await sendDrafts(list, { invite: (role, emails) => inviteStaff(orgId, role, emails), sync: () => syncStaffDrafts(importId) }, setState);
    void client.invalidateQueries({ queryKey: keys.org(orgId) });
  };
  const toStaff = <ConsoleLink className="pc-btn pc-btn--outline pc-btn--sm" to={PATHS.staff}>{tx("invite.toStaff")}</ConsoleLink>;
  const carers = list.filter((draft) => draft.role === "caregiver").length;
  const seatsLeft = seats ? Math.max(0, seats.limit - seats.used) : null;

  const outcome = () => {
    if (state === null || state.status === "sending") return null;
    if (state.error?.code === "ORG_INVITE_DAILY_LIMIT") return <Notice tone="warning">{tx("invite.daily", { count: list.length })}</Notice>;
    if (state.error?.code === "EMAIL_NOT_CONFIGURED") return <Notice tone="error">{tx("invite.noEmail")}</Notice>;
    if (state.error) return <OrgErrorNotice error={state.error} />;
    return state.failed > 0 ? <Notice tone="warning">{tx("invite.partial", { count: state.sent, failed: state.failed })}</Notice> : <Notice tone="success" action={toStaff}>{state.sent > 0 ? tx("invite.done", { count: state.sent }) : tx("invite.allKnown")}</Notice>;
  };
  return (
    <section className="pc-card pc-block" aria-labelledby="import-invites">
      <h3 id="import-invites" className="pc-subtitle">{tx("invite.title")}</h3>
      {outcome()}
      {isSending ? <p className="pc-num" role="status">{tx("invite.sending", { total: state.total, done: state.done })}</p> : null}
      {list.length === 0 ? (state === null ? <p className="pc-caption">{tx("invite.none")}</p> : null) : (
        <>
          <ul className="pc-effects pc-num">
            {INVITE_ROLES.map((role) => ({ role, count: list.filter((draft) => draft.role === role).length })).filter((item) => item.count > 0).map((item) => <li key={item.role}>{tx("invite.role", { role: t(`roles.${item.role}`), count: item.count })}</li>)}
          </ul>
          {seatsLeft !== null && carers > seatsLeft ? <Notice tone="warning">{tx("confirm.seats", { seats: seatsLeft, people: carers })}</Notice> : null}
          {isLater ? <p className="pc-caption" role="status">{tx("invite.laterNote")}</p> : null}
          <div className="pc-actions">
            <Button isLoading={isSending} onClick={() => void send()}>{tx(state !== null && state.failed > 0 ? "invite.retry" : "invite.send", { count: list.length })}</Button>
            {isLater || isSending ? null : <Button variant="ghost" onClick={() => setIsLater(true)}>{tx("invite.later")}</Button>}
          </div>
        </>
      )}
    </section>
  );
}
