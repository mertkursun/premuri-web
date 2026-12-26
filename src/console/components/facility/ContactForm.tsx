import { useTranslation } from "react-i18next";
import { LIMITS, type ContactDraft, type FieldErrors } from "../../lib/facility/forms";
import { Switch } from "../ui/Switch";
import { TextField } from "../ui/TextField";

interface ContactFormProps { idPrefix: string; draft: ContactDraft; errors: FieldErrors<ContactDraft>; onChange: (patch: Partial<ContactDraft>) => void }

/**
 * A relative or the legal representative of a resident. The guardianship fields appear with the switch: a legal
 * representative is recorded with the document and its date.
 */
export function ContactForm({ idPrefix, draft, errors, onChange }: ContactFormProps) {
  const { t } = useTranslation("console");
  const text = (key: string | undefined, max = 0) => (key ? t(`facility.validation.${key}`, { max }) : null);
  return (
    <>
      <TextField id={`${idPrefix}-name`} label={t("facility.contact.fullName")} value={draft.fullName} maxLength={LIMITS.contactName} autoComplete="off" error={text(errors.fullName, LIMITS.contactName)} onChange={(event) => onChange({ fullName: event.target.value })} />
      <TextField id={`${idPrefix}-relation`} label={t("facility.contact.relation")} value={draft.relation} maxLength={LIMITS.relation} autoComplete="off" placeholder={t("facility.contact.relationExample")} hint={t("facility.fields.optional")} error={text(errors.relation, LIMITS.relation)} onChange={(event) => onChange({ relation: event.target.value })} />
      <TextField id={`${idPrefix}-phone`} label={t("facility.contact.phone")} value={draft.phone} type="tel" inputMode="tel" autoComplete="off" placeholder="+90 532 123 45 67" hint={t("facility.contact.phoneHint")} error={text(errors.phone)} onChange={(event) => onChange({ phone: event.target.value })} />
      <Switch label={t("facility.contact.legal")} hint={t("facility.contact.legalHint")} isOn={draft.isLegalRepresentative} onChange={(isOn) => onChange({ isLegalRepresentative: isOn })} />
      {draft.isLegalRepresentative ? (
        <>
          <TextField id={`${idPrefix}-guardianship-ref`} label={t("facility.contact.guardianshipRef")} value={draft.guardianshipRef} maxLength={LIMITS.guardianship} autoComplete="off" error={text(errors.guardianshipRef, LIMITS.guardianship)} onChange={(event) => onChange({ guardianshipRef: event.target.value })} />
          <TextField id={`${idPrefix}-guardianship-on`} label={t("facility.contact.guardianshipOn")} value={draft.guardianshipOn} type="date" autoComplete="off" error={text(errors.guardianshipOn)} onChange={(event) => onChange({ guardianshipOn: event.target.value })} />
        </>
      ) : null}
    </>
  );
}
