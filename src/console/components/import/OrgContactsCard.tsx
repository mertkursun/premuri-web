import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import { keys } from "../../hooks/queryKeys";
import { useOrgScope } from "../../hooks/useOrgScope";
import { registerImportNs } from "../../i18n/importNs";
import { isMissingFunction } from "../../services/facility/call";
import { orThrow, orThrowPaged, type Paged } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchIsHomePatient, fetchPatientContacts, type PatientContact } from "../../services/patientContacts";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";
import { OrgContactDialog } from "./OrgContactDialog";

registerImportNs();

/**
 * Relatives of a home-care patient as the organisation wrote them down (design §8.10). Not the family's emergency
 * contacts, and said so. Draws nothing for a facility resident and on a server that does not know these records.
 */
export function OrgContactsCard({ orgPatientId, canEdit }: { orgPatientId: string; canEdit: boolean }) {
  const { tx } = useImportText();
  const { orgId } = useOrgScope();
  const [editing, setEditing] = useState<PatientContact | "new" | null>(null);
  const isHome = useQuery<boolean, OrgError>({ queryKey: [...keys.orgContacts(orgId, orgPatientId), "home"], queryFn: () => orThrow(fetchIsHomePatient(orgPatientId)), retry: false });
  const contacts = useQuery<Paged<PatientContact>, OrgError, PatientContact[]>({ queryKey: keys.orgContacts(orgId, orgPatientId), queryFn: () => orThrowPaged(fetchPatientContacts(orgPatientId)), select: (page) => page.rows, enabled: isHome.data === true, retry: false });
  if (isHome.data !== true || isMissingFunction(contacts.error)) return null;
  return (
    <section className="pc-card pc-block" aria-labelledby="org-contacts">
      <div className="pc-block__head">
        <h2 id="org-contacts" className="pc-subtitle">{tx("contacts.title")}</h2>
        {canEdit && contacts.data ? <Button variant="outline" size="sm" onClick={() => setEditing("new")}><Plus size={16} aria-hidden="true" />{tx("contacts.add")}</Button> : null}
      </div>
      <Notice tone="info">{tx("contacts.note")}</Notice>
      {!contacts.data ? (contacts.error ? <LoadError error={contacts.error} onRetry={() => void contacts.refetch()} /> : <LoadingState />) : contacts.data.length === 0 ? <p className="pc-caption">{tx("contacts.empty")}</p> : (
        <ul className="pc-lines pc-imp-list">
          {contacts.data.map((contact) => (
            <li key={contact.id}>
              <span className="pc-lines__grow">
                <strong>{contact.fullName}</strong>
                <span className="pc-cell-sub pc-num">{[contact.relation, contact.phone].filter(Boolean).join(" · ")}</span>
              </span>
              {contact.isPrimary ? <Tag tone="primary">{tx("contacts.primary")}</Tag> : null}
              {canEdit ? <Button variant="ghost" size="sm" aria-label={tx("contacts.editNamed", { name: contact.fullName })} onClick={() => setEditing(contact)}><Pencil size={16} aria-hidden="true" />{tx("contacts.edit")}</Button> : null}
            </li>
          ))}
        </ul>
      )}
      {editing ? <OrgContactDialog orgPatientId={orgPatientId} contact={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}
