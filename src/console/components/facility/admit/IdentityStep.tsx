import { useTranslation } from "react-i18next";
import { LIMITS, type FieldErrors, type IdentityDraft } from "../../../lib/facility/forms";
import { GENDERS } from "../../../types/facility";
import { SelectField } from "../../ui/SelectField";
import { TextField } from "../../ui/TextField";

interface IdentityStepProps { draft: IdentityDraft; errors: FieldErrors<IdentityDraft>; thisYear: number; onChange: (patch: Partial<IdentityDraft>) => void }

/** Who the resident is: name, birth year (the year only; no identity number is asked for), gender, care level, the facility's own reference. */
export function IdentityStep({ draft, errors, thisYear, onChange }: IdentityStepProps) {
  const { t } = useTranslation("console");
  const text = (key: string | undefined, values: Record<string, number>) => (key ? t(`facility.validation.${key}`, values) : null);
  return (
    <>
      <TextField id="admit-name" label={t("facility.fields.residentName")} value={draft.displayName} maxLength={LIMITS.residentName} autoComplete="off" error={text(errors.displayName, { max: LIMITS.residentName })} onChange={(event) => onChange({ displayName: event.target.value })} />
      <TextField id="admit-birth-year" label={t("facility.fields.birthYear")} value={draft.birthYear} inputMode="numeric" maxLength={4} autoComplete="off" placeholder="1944" hint={t("facility.fields.birthYearHint")} error={text(errors.birthYear, { min: LIMITS.birthYearMin, max: thisYear })} onChange={(event) => onChange({ birthYear: event.target.value })} />
      <SelectField id="admit-gender" label={t("facility.fields.gender")} value={draft.gender} options={[{ value: "", label: t("facility.gender.unset") }, ...GENDERS.map((value) => ({ value, label: t(`facility.gender.${value}`) }))]} onChange={(gender) => onChange({ gender })} />
      <TextField id="admit-care-level" label={t("facility.fields.careLevel")} value={draft.careLevel} maxLength={LIMITS.careLevel} autoComplete="off" hint={t("facility.fields.careLevelHint")} error={text(errors.careLevel, { max: LIMITS.careLevel })} onChange={(event) => onChange({ careLevel: event.target.value })} />
      <TextField id="admit-ref" label={t("facility.fields.externalRef")} value={draft.externalRef} maxLength={LIMITS.externalRef} autoComplete="off" hint={t("facility.fields.optional")} error={text(errors.externalRef, { max: LIMITS.externalRef })} onChange={(event) => onChange({ externalRef: event.target.value })} />
    </>
  );
}
