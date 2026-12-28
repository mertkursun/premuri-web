import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useContacts } from "../../../hooks/facility/queries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { visitorInput, type VisitorProblem } from "../../../lib/facility/gaps2";
import { checkInVisitor } from "../../../services/facility/visitors";
import type { Resident } from "../../../types/facility";
import { VISITOR_NAME_MAX, VISITOR_RELATION_MAX } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { SelectField } from "../../ui/SelectField";
import { OrgErrorNotice } from "../../ui/states";
import { TextField } from "../../ui/TextField";

interface VisitorDialogProps { residents: readonly Resident[]; onClose: () => void }

/** A visitor comes in: the resident, then a registered contact of theirs or a typed name and relation. */
export function VisitorDialog({ residents, onClose }: VisitorDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [orgPatientId, setOrgPatientId] = useState("");
  const [contactId, setContactId] = useState("");
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [problem, setProblem] = useState<VisitorProblem | null>(null);
  const { run, isPending, error, reset } = useOrgAction();
  const submit = async () => {
    if (isPending) return;
    const draft = visitorInput({ orgPatientId, contactId, name, relation });
    setProblem(draft.problem);
    if (!draft.input) return;
    const input = draft.input;
    const result = await run(() => checkInVisitor(orgPatientId, input), [facilityKeys.visitorsOf(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.visitors.dialog.title")} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <SelectField
          id="visitor-resident"
          label={t("facility.g2.resident")}
          value={orgPatientId}
          options={[{ value: "", label: t("facility.g2.chooseResident") }, ...residents.map((resident) => ({ value: resident.orgPatientId, label: resident.displayName }))]}
          error={problem === "resident" ? t("facility.validation.required") : null}
          onChange={(value) => {
            setOrgPatientId(value);
            setContactId("");
            setProblem(null);
            reset();
          }}
        />
        {orgPatientId ? <ContactField key={orgPatientId} orgPatientId={orgPatientId} value={contactId} onChange={setContactId} /> : null}
        {contactId === "" ? (
          <>
            <TextField id="visitor-name" label={t("facility.visitors.dialog.name")} value={name} maxLength={VISITOR_NAME_MAX} error={problem === "name" ? t("facility.validation.required") : null} onChange={(event) => { setName(event.target.value); setProblem(null); }} />
            <TextField id="visitor-relation" label={t("facility.visitors.dialog.relation")} value={relation} maxLength={VISITOR_RELATION_MAX} onChange={(event) => setRelation(event.target.value)} />
          </>
        ) : null}
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("facility.visitors.dialog.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** The registered contacts of the resident; without one (or when they cannot be read) the visitor is typed. */
function ContactField({ orgPatientId, value, onChange }: { orgPatientId: string; value: string; onChange: (contactId: string) => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const contacts = useContacts(orgId, orgPatientId);
  if (!contacts.data || contacts.data.length === 0) return null;
  return (
    <SelectField
      id="visitor-contact"
      label={t("facility.visitors.dialog.contact")}
      value={value}
      options={[{ value: "", label: t("facility.visitors.dialog.otherVisitor") }, ...contacts.data.map((contact) => ({ value: contact.id, label: contact.relation ? `${contact.fullName} (${contact.relation})` : contact.fullName }))]}
      onChange={onChange}
    />
  );
}
