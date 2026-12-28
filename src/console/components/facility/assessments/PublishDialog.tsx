import { useState } from "react";
import { useTranslation } from "react-i18next";
import { assessmentKeys } from "../../../hooks/facility/assessmentQueries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { publishAssessmentForm } from "../../../services/facility/assessments";
import type { FormListItem } from "../../../types/facilityG2bAssess";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { OrgErrorNotice } from "../../ui/states";
import { RightsNotice } from "./RightsNotice";

/** Publishing asks for the facility's word that the questions are its own or licensed to it: no tick, no button. */
export function PublishDialog({ form, onClose }: { form: FormListItem; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [hasAck, setHasAck] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const publish = async () => {
    if (isPending || !hasAck) return;
    const result = await run(() => publishAssessmentForm(form.id, true), [assessmentKeys.formsOf(orgId), assessmentKeys.form(orgId, form.id)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.g2bAssess.publish.title", { title: form.title })} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        <RightsNotice />
        <p className="pc-caption">{t("facility.g2bAssess.publish.body")}</p>
        <div className="pc-check">
          <input id="assess-rights-ack" type="checkbox" checked={hasAck} disabled={isPending} onChange={(event) => setHasAck(event.target.checked)} />
          <label htmlFor="assess-rights-ack">{t("facility.g2bAssess.publish.ack")}</label>
        </div>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button disabled={!hasAck} isLoading={isPending} onClick={() => void publish()}>{t("facility.g2bAssess.actions.publish")}</Button>
        </div>
      </div>
    </Dialog>
  );
}
