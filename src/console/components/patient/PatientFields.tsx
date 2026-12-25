import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { FieldErrors, PatientDraft } from "../../lib/patientForm";
import { TextField } from "../ui/TextField";

interface PatientFieldsProps {
  draft: PatientDraft;
  errors: FieldErrors<PatientDraft>;
  onChange: (draft: PatientDraft) => void;
  /** Under the location legend; the register form and the edit dialog say different things. */
  geoHint: string;
  /** Extra lines inside the location group (the edit dialog's "remove the location"). */
  geoExtra?: ReactNode;
}

/** The register fields of a patient: name, organization number, address, location. Shared by "new" and "edit". */
export function PatientFields({ draft, errors, onChange, geoHint, geoExtra }: PatientFieldsProps) {
  const { t } = useTranslation("console");
  const field = (id: keyof PatientDraft) => ({
    id: `patient-${id}`,
    label: t(`patientForm.${id}`),
    value: draft[id],
    autoComplete: "off",
    error: errors[id] ? t(`patientForm.errors.${errors[id]}`) : null,
    onChange: (event: { target: { value: string } }) => onChange({ ...draft, [id]: event.target.value }),
  });
  return (
    <>
      <TextField {...field("displayName")} required />
      <TextField {...field("externalRef")} placeholder={t("patientForm.refExample")} />
      <TextField {...field("addressLine")} />
      <fieldset className="pc-fieldset">
        <legend>{t("patientForm.geo")}</legend>
        <p className="pc-caption">{geoHint}</p>
        <div className="pc-pair">
          <TextField {...field("lat")} inputMode="decimal" placeholder={t("patientForm.latExample")} />
          <TextField {...field("lng")} inputMode="decimal" placeholder={t("patientForm.lngExample")} />
        </div>
        {geoExtra}
      </fieldset>
    </>
  );
}
