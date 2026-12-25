import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { patientPatch, toPatientDraft, validatePatient, type FieldErrors, type PatientDraft } from "../../lib/patientForm";
import { AREA_MAX } from "../../lib/phone";
import type { OrgResult } from "../../services/orgSession";
import { updatePatient } from "../../services/patients";
import { setPatientArea } from "../../services/teams";
import type { OrgPatient, PatientArea } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";
import { PatientFields } from "./PatientFields";

interface EditPatientDialogProps {
  patient: OrgPatient;
  groupId: string;
  /** "Bölge / birim" of every patient; unset while it is not read (the field is then left out). */
  areas?: readonly PatientArea[];
  onClose: () => void;
}

/**
 * Edits the register entry of a patient: name, organization number, address, location and "Bölge / birim". Clinical
 * data is not touched. The area is written by owner and manager through its own function; a coordinator reads it.
 */
export function EditPatientDialog({ patient, groupId, areas, onClose }: EditPatientDialogProps) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const storedArea = areas?.find((row) => row.orgPatientId === patient.id)?.areaLabel ?? "";
  const canEditArea = role !== "coordinator" && areas !== undefined;
  const [area, setArea] = useState(storedArea);
  const [isAreaLong, setIsAreaLong] = useState(false);
  const suggestions = [...new Set((areas ?? []).flatMap((row) => row.areaLabel ?? []))].sort((a, b) => a.localeCompare(b, "tr"));
  const [draft, setDraft] = useState<PatientDraft>(() => toPatientDraft(patient));
  const [errors, setErrors] = useState<FieldErrors<PatientDraft>>({});
  const [shouldRemoveGeo, setShouldRemoveGeo] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const { formRef, focusFirstError } = useFocusFirstError();
  const hasNewGeo = draft.lat.trim() !== "" || draft.lng.trim() !== "";
  const submit = async () => {
    if (isPending) return;
    const checked = validatePatient(draft);
    const nextArea = area.trim().replace(/\s+/g, " ");
    const isTooLong = canEditArea && nextArea.length > AREA_MAX;
    setErrors(checked.errors);
    setIsAreaLong(isTooLong);
    if (!checked.value || isTooLong) return focusFirstError();
    const patch = patientPatch(patient, checked.value, shouldRemoveGeo && !hasNewGeo);
    const hasPatch = Object.keys(patch).length > 0;
    const hasNewArea = canEditArea && nextArea !== storedArea;
    if (!hasPatch && !hasNewArea) return onClose();
    /* Two writes: the register through the table, the area through its function. The first failure stops. */
    const save = async (): Promise<OrgResult<unknown>> => {
      const saved: OrgResult<unknown> = hasPatch ? await updatePatient(orgId, patient.id, patch) : { ok: true, data: true };
      return saved.ok && hasNewArea ? setPatientArea(patient.id, nextArea) : saved;
    };
    const result = await run(save, [keys.patient(orgId, groupId), keys.patients(orgId), keys.overview(orgId), keys.areas(orgId)]);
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
        {canEditArea ? (
          <>
            <TextField
              id="patient-area"
              label={t("patientEdit.area")}
              value={area}
              maxLength={AREA_MAX}
              autoComplete="off"
              list="patient-area-options"
              hint={t("patientEdit.areaHint", { max: AREA_MAX })}
              error={isAreaLong || error?.code === "AREA_TOO_LONG" ? t("errors.org.AREA_TOO_LONG") : null}
              onChange={(event) => {
                setArea(event.target.value);
                setIsAreaLong(false);
              }}
            />
            <datalist id="patient-area-options">
              {suggestions.map((value) => <option key={value} value={value} />)}
            </datalist>
          </>
        ) : areas ? (
          <>
            <dl className="pc-facts">
              <div>
                <dt>{t("patientEdit.area")}</dt>
                <dd>{storedArea || t("patientEdit.areaNone")}</dd>
              </div>
            </dl>
            <p className="pc-caption">{t("patientEdit.areaReadOnly")}</p>
          </>
        ) : null}
        <p className="pc-caption">{t("patientEdit.note")}</p>
        {error && error.code !== "AREA_TOO_LONG" ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("patientEdit.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
