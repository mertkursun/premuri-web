import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useNow } from "../../hooks/useNow";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useRecentJoins } from "../../hooks/useRecentJoins";
import { confirmStaffStep } from "../../services/staffStep";
import type { StepStatus } from "../../types/step";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";
import { RecentJoins } from "./RecentJoins";
import { RemovePersonDialog, type PersonRemoval } from "./RemovePersonDialog";

/**
 * One named person. Whoever took over a carer's mailbox can reset the code and then looks like the carer waiting here, so the
 * approver has to reach the person on a number the organization already has, or see them, and say so before the button works.
 */
export function ConfirmStepDialog({ status, name, onClose }: { status: StepStatus; name: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const now = useNow();
  const client = useQueryClient();
  const { run, isPending, error } = useOrgAction();
  const { formRef, focusFirstError } = useFocusFirstError();
  const { joins, isOver } = useRecentJoins(orgId, status.memberId);
  const [removal, setRemoval] = useState<PersonRemoval | null>(null);
  const [message, setMessage] = useState("");
  const joinsTitle = useRef<HTMLHeadingElement>(null);
  /* The button that opened the removal is gone with its row: the focus goes to the list instead. */
  useEffect(() => {
    if (message && !removal) joinsTitle.current?.focus();
  }, [message, removal]);
  const [hasSpoken, setHasSpoken] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const confirm = async () => {
    if (isPending) return;
    if (!hasSpoken) {
      setIsMissing(true);
      focusFirstError();
      return;
    }
    const result = await run(() => confirmStaffStep(status.memberId), [keys.steps(orgId)]);
    if (!result.ok) {
      /* A colleague was faster, or the code was reset again: show how it stands now. */
      void client.invalidateQueries({ queryKey: keys.steps(orgId) });
      return;
    }
    showFlash(t("step.confirmed", { name }));
    onClose();
  };
  if (isOver && joins.error) {
    return (
      <Dialog title={t("step.confirmTitle", { name })} onClose={onClose}>
        <OrgErrorNotice error={joins.error} />
        <div className="pc-dialog__actions">
          <Button variant="outline" onClick={onClose}>{t("common.close")}</Button>
        </div>
      </Dialog>
    );
  }
  return (
    <>
      <Dialog title={t("step.confirmTitle", { name })} onClose={onClose} isLocked={isPending} isWide>
        <form
          noValidate
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            void confirm();
          }}
        >
          <p>{status.resetAt ? t("step.confirmWhat", { name, time: format.dayTime(status.resetAt, now) }) : t("step.confirmWhatNoTime", { name })}</p>
          <div className="pc-dialog__notice" id="step-check"><Notice tone="info" icon="phone">{t("step.confirmCheck", { name })}</Notice></div>
          <p id="step-doubt">{t("step.confirmDoubt")}</p>
          <RecentJoins joins={joins} name={name} message={message} titleRef={joinsTitle} onRemove={(next) => { setMessage(""); setRemoval(next); }} />
          <div className={`pc-check pc-dialog__notice${isMissing ? " pc-check--error" : ""}`}>
            <input
              id="step-spoken"
              type="checkbox"
              required
              checked={hasSpoken}
              aria-invalid={isMissing || undefined}
              aria-describedby={isMissing ? "step-spoken-error step-check step-doubt" : "step-check step-doubt"}
              onChange={(event) => {
                setHasSpoken(event.target.checked);
                setIsMissing(false);
              }}
            />
            <label htmlFor="step-spoken">{t("step.confirmSpoken", { name })}</label>
            {isMissing ? <p className="pc-field__error" id="step-spoken-error"><CircleAlert size={16} aria-hidden="true" /><span>{t("step.confirmSpokenMissing")}</span></p> : null}
          </div>
          <p className="pc-caption">{t("step.confirmScope")}</p>
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-dialog__actions">
            <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" isLoading={isPending} disabled={joins.isPending}>{t("step.confirm")}</Button>
          </div>
        </form>
      </Dialog>
      {removal ? <RemovePersonDialog {...removal} memberId={status.memberId} onClose={() => setRemoval(null)} onRemoved={() => { setMessage(t("step.joins.removed", { person: removal.person, patient: removal.patient })); setRemoval(null); }} /> : null}
    </>
  );
}
