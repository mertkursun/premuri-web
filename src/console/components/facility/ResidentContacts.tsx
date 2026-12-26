import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useContacts } from "../../hooks/facility/queries";
import { useNow } from "../../hooks/useNow";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { localDay } from "../../lib/format";
import { EMPTY_CONTACT, validateContact, type ContactDraft, type FieldErrors } from "../../lib/facility/forms";
import { deleteContact, saveContact } from "../../services/facility/residents";
import type { Resident } from "../../types/facility";
import { Button } from "../ui/Button";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { Tag } from "../ui/Tag";
import { ContactForm } from "./ContactForm";

/** Relatives and the legal representative of a resident: the list, removing one, adding one. */
export function ResidentContacts({ resident }: { resident: Resident }) {
  const { t } = useTranslation("console");
  const { orgId, timeZone } = useOrgScope();
  const today = localDay(useNow(), timeZone);
  const contacts = useContacts(orgId, resident.orgPatientId);
  const [draft, setDraft] = useState<ContactDraft | null>(null);
  const [errors, setErrors] = useState<FieldErrors<ContactDraft>>({});
  const { run, isPending, error, reset } = useOrgAction();
  const refresh = [facilityKeys.contacts(orgId, resident.orgPatientId)];
  const add = async () => {
    if (!draft || isPending) return;
    const checked = validateContact(draft, null, today);
    setErrors(checked.errors);
    if (!checked.value) return;
    const value = checked.value;
    const result = await run(() => saveContact(resident.orgPatientId, value), refresh);
    if (result.ok) setDraft(null);
  };
  return (
    <section className="pc-stack" aria-labelledby="pc-contacts-title">
      <h3 id="pc-contacts-title" className="pc-subtitle">{t("facility.contact.title")}</h3>
      {!contacts.data ? (
        contacts.error ? <LoadError error={contacts.error} onRetry={() => void contacts.refetch()} /> : <LoadingState />
      ) : contacts.data.length === 0 ? (
        <p className="pc-caption">{t("facility.contact.empty")}</p>
      ) : (
        <ul className="pc-lines">
          {contacts.data.map((contact) => (
            <li key={contact.id} className="pc-tree__row">
              <span>
                <span className="pc-cell-name">{contact.fullName}</span>
                <span className="pc-cell-sub pc-num">{[contact.relation, contact.phone].filter(Boolean).join(" · ")}</span>
              </span>
              {contact.isLegalRepresentative ? <Tag tone="primary">{t("facility.contact.legalTag")}</Tag> : null}
              <span className="pc-tree__actions">
                <button type="button" className="pc-icon-btn" disabled={isPending} aria-label={t("facility.contact.remove", { name: contact.fullName })} title={t("facility.contact.remove", { name: contact.fullName })} onClick={() => void run(() => deleteContact(contact.id), refresh)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {draft ? (
        <form
          className="pc-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <ContactForm
            idPrefix="rc"
            draft={draft}
            errors={errors}
            onChange={(patch) => {
              setDraft({ ...draft, ...patch });
              setErrors({});
              reset();
            }}
          />
          <div className="pc-form__actions">
            <Button variant="ghost" disabled={isPending} onClick={() => setDraft(null)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="soft" isLoading={isPending}>{t("facility.contact.save")}</Button>
          </div>
        </form>
      ) : (
        <Button variant="soft" size="sm" onClick={() => setDraft({ ...EMPTY_CONTACT, isPrimary: (contacts.data?.length ?? 0) === 0 })}>{t("facility.contact.add")}</Button>
      )}
      {error ? <OrgErrorNotice error={error} /> : null}
    </section>
  );
}
