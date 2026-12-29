import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Dialog } from "../../../console/components/ui/Dialog";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { Facts } from "../../components/Facts";
import { Link } from "../../components/Link";
import { SelectField } from "../../../console/components/ui/SelectField";
import { errorKey } from "../../errors";
import { dash } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import { LEAD_STATUSES, type Lead } from "./model";

export function LeadDialog({ call, lead, onClose }: { call: AdminCall; lead: Lead; onClose: () => void }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<string>(lead.status);
  const [note, setNote] = useState(lead.note ?? "");
  const save = useAdminAction(call);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ action: "leads.save", input: { leadId: lead.id, status, note: note.trim() || null } }, { onSuccess: onClose });
  };
  return (
    <Dialog title={lead.orgName} onClose={onClose}>
      <form className="pc-form" onSubmit={submit}>
        <Facts items={[
          [t("leads.contact"), lead.contactName],
          [t("login.email"), lead.email],
          [t("leads.phone"), lead.phone ?? dash],
          [t("leads.patientBand"), lead.patientBand ?? dash],
          [t("leads.staffBand"), lead.staffBand ?? dash],
          [t("leads.formNote"), lead.formNote ?? dash],
        ]} />
        <SelectField id="lead-status" label={t("leads.status")} value={status} onChange={setStatus}
          options={LEAD_STATUSES.map((value) => ({ value, label: t(`leads.state.${value}`) }))} />
        <TextField id="lead-note" label={t("leads.note")} hint={t("org.noteHint")} value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} />
        {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
        <div className="pc-dialog__actions">
          {lead.orgId
            ? <Link className="pc-btn pc-btn--outline" href={`/kurumlar/${lead.orgId}`}>{t("create.open")}</Link>
            : <Link className="pc-btn pc-btn--outline" href={`/kurumlar/yeni?lead=${lead.id}`}>{t("leads.openTrial")}</Link>}
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={save.isPending}>{t("common.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
