import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canResetConsoleStep } from "../../lib/staffModel";
import { resetConsoleStep } from "../../services/staffStep";
import type { StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

export const CONSOLE_STEP_TITLE_ID = "console-step-title";

/**
 * Owner only: removes the two-step verification of a manager or coordinator who cannot reach the authenticator. The
 * server checks the same rule again; the card is not drawn for anybody else.
 */
export function ConsoleStepReset({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { role, userId } = useOrgScope();
  const [isOpen, setIsOpen] = useState(false);
  if (!canResetConsoleStep(role, member, userId)) return null;
  return (
    <section className="pc-card pc-block pc-col-12" aria-labelledby={CONSOLE_STEP_TITLE_ID}>
      <h2 className="pc-subtitle" id={CONSOLE_STEP_TITLE_ID}>{t("consoleStep.title")}</h2>
      <p>{t("consoleStep.body", { name })}</p>
      <div><Button variant="outline" onClick={() => setIsOpen(true)}>{t("consoleStep.open")}</Button></div>
      {isOpen ? <ResetDialog member={member} name={name} onClose={() => setIsOpen(false)} /> : null}
    </section>
  );
}

function ResetDialog({ member, name, onClose }: { member: StaffMember; name: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const [hasVerified, setHasVerified] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const confirm = async () => {
    if (isPending) return;
    if (!hasVerified) return setIsMissing(true);
    const result = await run(() => resetConsoleStep(member.memberId));
    if (!result.ok) return;
    showFlash(t("consoleStep.done", { name }));
    onClose();
  };
  return (
    <Dialog title={t("consoleStep.dialogTitle", { name })} onClose={onClose} isLocked={isPending}>
      <ul className="pc-effects">
        <li>{t("consoleStep.effectSessions")}</li>
        <li>{t("consoleStep.effectSetup")}</li>
        <li>{t("consoleStep.effectAudit")}</li>
      </ul>
      <p>{t("consoleStep.verify", { name })}</p>
      <div className={`pc-check${isMissing ? " pc-check--error" : ""}`}>
        <input
          id="console-step-verified"
          type="checkbox"
          checked={hasVerified}
          disabled={isPending}
          aria-invalid={isMissing || undefined}
          aria-describedby={isMissing ? "console-step-verified-error" : undefined}
          onChange={(event) => {
            setHasVerified(event.target.checked);
            setIsMissing(false);
          }}
        />
        <label htmlFor="console-step-verified">{t("consoleStep.verified")}</label>
        {isMissing ? <p className="pc-field__error" id="console-step-verified-error" role="alert">{t("consoleStep.verifiedMissing")}</p> : null}
      </div>
      <p className="pc-caption">{t("consoleStep.limit")}</p>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="danger" isLoading={isPending} onClick={() => void confirm()}>{t("consoleStep.confirm")}</Button>
      </div>
    </Dialog>
  );
}
