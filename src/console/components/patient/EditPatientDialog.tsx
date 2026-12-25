import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { patientPatch, toPatientDraft, validatePatient, type FieldErrors, type PatientDraft } from "../../lib/patientForm";
import { updatePatient } from "../../services/patients";
import type { OrgPatient } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { PatientFields } from "./PatientFields";

/** Edits the register entry of a patient: name, organization number, address, location. Clinical data is not touched. */
export function EditPatientDialog({ patient, groupId, onClose }: { patient: OrgPatient; groupId: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<PatientDraft>(() => toPatientDraft(patient));
  const [errors, setErrors] = useState<FieldErrors<PatientDraft>>({});
  const [shouldRemoveGeo, setShouldRemoveGeo] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const { formRef, focusFirstError } = useFocusFirstError();
  const hasNewGeo = draft.lat.trim() !== "" || draft.lng.trim() !== "";
  const submit = async () => {
    if (isPending) return;
    const checked = validatePatient(draft);
    setErrors(checked.errors);
    if (!checked.value) return focusFirstError();
    const patch = patientPatch(patient, checked.value, shouldRemoveGeo && !hasNewGeo);
    if (Object.keys(patch).length === 0) return onClose();
    const result = await run(() => updatePatient(orgId, patient.id, patch), [keys.patient(orgId, groupId), keys.patients(orgId), keys.overview(orgId)]);
    if (!result.ok) return;
    showFlash(t("patientEdit.done"));
    onClose();
  };
  const removeGeo = patient.hasGeo ? (
    <div className="pc-check">
      <input id="patient-remove-geo" type="checkbox" checked={shouldRemoveGeo && !hasNewGeo} disabled={hasNewGeo || isPending} onChange={(event) => setShouldRemoveGeo(event.target.checked)} />
      <label htmlFor="patient-remove-geo">{t("patientEdit.removeGeo")}</label>
    </div>
  ) : null;
  return (
    <Dialog title={t("patientEdit.title")} onClose={onClose} isLocked={isPending} isWide>
      <form
        className="pc-form"
        noValidate
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <PatientFields draft={draft} errors={errors} onChange={setDraft} geoHint={t(patient.hasGeo ? "patientEdit.geoStored" : "patientEdit.geoNone")} geoExtra={removeGeo} />
        <p className="pc-caption">{t("patientEdit.note")}</p>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("patientEdit.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
