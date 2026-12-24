import { useState } from "react";
import { useTranslation } from "react-i18next";
import { keys } from "../../hooks/queryKeys";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { EMPTY_PATIENT, validatePatient, type FieldErrors, type PatientDraft } from "../../lib/patientForm";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { createPatientGroup } from "../../services/patients";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

export interface CreatedPatient { groupId: string; name: string }

/** Step 1: the register entry. Checked on submit; the first invalid field takes the focus. */
export function PatientForm({ onCreated }: { onCreated: (patient: CreatedPatient) => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<PatientDraft>(EMPTY_PATIENT);
  const [errors, setErrors] = useState<FieldErrors<PatientDraft>>({});
  const { run, isPending, error } = useOrgAction();
  const { formRef, focusFirstError } = useFocusFirstError();
  const submit = async () => {
    if (isPending) return;
    const checked = validatePatient(draft);
    setErrors(checked.errors);
    const input = checked.value;
    if (!input) {
      focusFirstError();
      return;
    }
    const result = await run(() => createPatientGroup(orgId, input), [keys.overview(orgId), keys.patients(orgId)]);
    if (result.ok) onCreated({ groupId: result.data.groupId, name: input.displayName });
  };
  const field = (id: keyof PatientDraft) => ({
    id: `patient-${id}`,
    label: t(`patientForm.${id}`),
    value: draft[id],
    autoComplete: "off",
    error: errors[id] ? t(`patientForm.errors.${errors[id]}`) : null,
    onChange: (event: { target: { value: string } }) => setDraft({ ...draft, [id]: event.target.value }),
  });
  return (
    <form
      className="pc-form"
      noValidate
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {error?.code === "ORG_DPA_REQUIRED" ? <DpaNotice /> : error ? <OrgErrorNotice error={error} /> : null}
      <TextField {...field("displayName")} required />
      <TextField {...field("externalRef")} placeholder={t("patientForm.refExample")} />
      <TextField {...field("addressLine")} />
      <fieldset className="pc-fieldset">
        <legend>{t("patientForm.geo")}</legend>
        <p className="pc-caption">{t("patientForm.geoHint")}</p>
        <div className="pc-pair">
          <TextField {...field("lat")} inputMode="decimal" placeholder={t("patientForm.latExample")} />
          <TextField {...field("lng")} inputMode="decimal" placeholder={t("patientForm.lngExample")} />
        </div>
      </fieldset>
      <div className="pc-form__actions">
        <ConsoleLink className="pc-btn pc-btn--ghost" to={PATHS.home}>{t("common.cancel")}</ConsoleLink>
        <Button type="submit" isLoading={isPending}>{t("patientForm.submit")}</Button>
      </div>
    </form>
  );
}

function DpaNotice() {
  const { t } = useTranslation("console");
  return (
    <Notice tone="error" icon="lock" action={<ConsoleLink className="pc-btn pc-btn--outline pc-btn--sm" to={PATHS.settings}>{t("wizard.toSettings")}</ConsoleLink>}>
      {t("errors.org.ORG_DPA_REQUIRED")}
    </Notice>
  );
}
