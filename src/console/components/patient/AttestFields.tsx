import { useTranslation } from "react-i18next";
import type { AttestDraft, AttestValue, FieldErrors } from "../../lib/patientForm";
import { CONSENT_SUBJECTS } from "../../types/org";
import { SelectField } from "../ui/SelectField";
import { TextField } from "../ui/TextField";


interface AttestFieldsProps {
  value: AttestValue;
  errors: FieldErrors<AttestDraft>;
  today: string;
  onChange: (value: AttestValue) => void;
}

/** Document number, signature date and who signed: the paper stays with the organization, only the reference is stored. */
export function AttestFields({ value, errors, today, onChange }: AttestFieldsProps) {
  const { t } = useTranslation("console");
  return (
    <>
      <SelectField id="attest-subject" label={t("attest.subject")} value={value.subject} options={CONSENT_SUBJECTS.map((subject) => ({ value: subject, label: t(`consent.subject.${subject}`) }))} onChange={(subject) => onChange({ ...value, subject })} />
      <TextField id="attest-ref" label={t("attest.document")} value={value.documentRef} required autoComplete="off" placeholder={t("attest.documentExample")} error={errors.documentRef ? t(`patientForm.errors.${errors.documentRef}`) : null} onChange={(event) => onChange({ ...value, documentRef: event.target.value })} />
      <TextField id="attest-date" label={t("attest.date")} type="date" max={today} value={value.signedOn} required error={errors.signedOn ? t(`patientForm.errors.${errors.signedOn}`) : null} onChange={(event) => onChange({ ...value, signedOn: event.target.value })} />
    </>
  );
}
