import { useTranslation } from "react-i18next";
import type { FieldErrors } from "../../../lib/facility/forms";
import { PATIENT_LIMITS, type AttestDraft } from "../../../lib/patientForm";
import { CONSENT_SUBJECTS } from "../../../types/org";
import { Notice } from "../../ui/Notice";
import { SelectField } from "../../ui/SelectField";
import { TextField } from "../../ui/TextField";
import type { ConsentDraft, ConsentMethod } from "./useAdmitFlow";

const METHODS: readonly ConsentMethod[] = ["written", "in_app"];

interface ConsentStepProps { draft: ConsentDraft; errors: FieldErrors<AttestDraft>; onChange: (patch: Partial<ConsentDraft>) => void }

/**
 * How the consent is taken. Written statement: the document and its date, and the admission is complete in this flow.
 * In the app: a family code is made at the end and the resident waits as "consent awaited", bed held.
 */
export function ConsentStep({ draft, errors, onChange }: ConsentStepProps) {
  const { t } = useTranslation("console");
  return (
    <>
      <fieldset className="pc-fieldset">
        <legend className="pc-field__label">{t("facility.admit.consent.method")}</legend>
        {METHODS.map((method) => (
          <label key={method} className="pc-option">
            <input type="radio" name="admit-consent-method" value={method} checked={draft.method === method} onChange={() => onChange({ method })} />
            <span>
              <strong>{t(`facility.admit.consent.${method}`)}</strong>
              <span className="pc-cell-sub">{t(`facility.admit.consent.${method}Hint`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <SelectField id="admit-consent-subject" label={t("facility.admit.consent.subject")} value={draft.subject} options={CONSENT_SUBJECTS.map((value) => ({ value, label: t(`facility.admit.consent.subjects.${value}`) }))} onChange={(subject) => onChange({ subject })} />
      {draft.method === "written" ? (
        <>
          <TextField id="admit-consent-document" label={t("facility.admit.consent.document")} value={draft.documentRef} maxLength={PATIENT_LIMITS.document} autoComplete="off" hint={t("facility.admit.consent.documentHint")} error={errors.documentRef ? t(`facility.validation.${errors.documentRef}`, { max: PATIENT_LIMITS.document }) : null} onChange={(event) => onChange({ documentRef: event.target.value })} />
          <TextField id="admit-consent-date" label={t("facility.admit.consent.signedOn")} value={draft.signedOn} type="date" autoComplete="off" error={errors.signedOn ? t(`facility.validation.${errors.signedOn}`) : null} onChange={(event) => onChange({ signedOn: event.target.value })} />
        </>
      ) : (
        <Notice tone="info">{t("facility.admit.consent.in_appNote")}</Notice>
      )}
    </>
  );
}
