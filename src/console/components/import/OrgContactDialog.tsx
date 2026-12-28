import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgCountry } from "../../hooks/import/useImportFacts";
import { useImportText } from "../../hooks/import/useImportText";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { hasNationalId, toPhone } from "../../lib/import/normalize";
import { deletePatientContact, savePatientContact, type PatientContact } from "../../services/patientContacts";
import { ConfirmDialog } from "../facility/ConfirmDialog";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

const NAME_MAX = 120;
const RELATION_MAX = 40;
const PHONE_MAX = 40;

export function OrgContactDialog({ orgPatientId, contact, onClose }: { orgPatientId: string; contact: PatientContact | null; onClose: () => void }) {
  const { tx } = useImportText();
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const country = useOrgCountry(orgId);
  const { run, isPending, error, reset } = useOrgAction();
  const [draft, setDraft] = useState({ fullName: contact?.fullName ?? "", relation: contact?.relation ?? "", phone: contact?.phone ?? "", isPrimary: contact?.isPrimary ?? false });
  const [problems, setProblems] = useState<{ name?: string; relation?: string; phone?: string }>({});
  const [isDeleting, setIsDeleting] = useState(false);
  const refresh = [keys.orgContacts(orgId, orgPatientId)];
  const change = (patch: Partial<typeof draft>) => {
    setDraft({ ...draft, ...patch });
    setProblems({});
    reset();
  };
  const save = async () => {
    if (isPending) return;
    const name = draft.fullName.trim();
    const typed = draft.phone.trim();
    const phone = typed === "" ? null : toPhone(typed, country);
    const found = {
      ...(name === "" ? { name: tx("rowCodes.CONTACT_NAME_REQUIRED") } : hasNationalId(name) ? { name: tx("rowCodes.NATIONAL_ID_FOUND") } : {}),
      ...(hasNationalId(draft.relation) ? { relation: tx("rowCodes.NATIONAL_ID_FOUND") } : {}),
      ...(typed !== "" && phone === null ? { phone: tx("rowCodes.PHONE_INVALID") } : {}),
    };
    setProblems(found);
    const [first] = Object.keys(found);
    if (first) {
      document.getElementById(`org-contact-${first}`)?.focus();
      return;
    }
    const result = await run(() => savePatientContact(orgPatientId, { id: contact?.id ?? null, fullName: name, relation: draft.relation.trim() || null, phone, isPrimary: draft.isPrimary }), refresh);
    if (result.ok) onClose();
  };
  if (isDeleting && contact) {
    return (
      <ConfirmDialog title={tx("contacts.deleteTitle", { name: contact.fullName })} confirmLabel={tx("contacts.delete")} isDanger refresh={refresh} onConfirm={() => deletePatientContact(contact.id)} onDone={onClose} onClose={() => setIsDeleting(false)}>
        <p>{tx("contacts.deleteBody")}</p>
      </ConfirmDialog>
    );
  }
  return (
    <Dialog title={tx(contact ? "contacts.editTitle" : "contacts.addTitle")} onClose={onClose} isLocked={isPending}>
      <form className="pc-form" noValidate onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <TextField id="org-contact-name" label={tx("fields.contact_name")} value={draft.fullName} maxLength={NAME_MAX} autoComplete="off" error={problems.name} onChange={(event) => change({ fullName: event.target.value })} />
        <TextField id="org-contact-relation" label={tx("fields.relation")} value={draft.relation} maxLength={RELATION_MAX} autoComplete="off" hint={tx("contacts.optional")} error={problems.relation} onChange={(event) => change({ relation: event.target.value })} />
        <TextField id="org-contact-phone" label={tx("fields.phone")} value={draft.phone} maxLength={PHONE_MAX} type="tel" inputMode="tel" autoComplete="off" hint={tx("contacts.phoneHint")} error={problems.phone} onChange={(event) => change({ phone: event.target.value })} />
        <div className="pc-check">
          <input id="org-contact-primary" type="checkbox" checked={draft.isPrimary} onChange={(event) => change({ isPrimary: event.target.checked })} />
          <label htmlFor="org-contact-primary">{tx("contacts.isPrimary")}</label>
        </div>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          {contact ? <Button variant="danger-outline" disabled={isPending} onClick={() => setIsDeleting(true)}>{tx("contacts.delete")}</Button> : null}
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{tx("contacts.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
