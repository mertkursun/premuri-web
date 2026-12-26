import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { LIMITS, validateFacility, type FacilityDraft, type FieldErrors } from "../../lib/facility/forms";
import { createFacility } from "../../services/facility/structure";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

/** The first facility of an organisation (or one more): name, licensed capacity, licence reference. */
export function FacilityCreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (facilityId: string) => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<FacilityDraft>({ name: "", capacity: "", licenseRef: "" });
  const [errors, setErrors] = useState<FieldErrors<FacilityDraft>>({});
  const { run, isPending, error, reset } = useOrgAction();
  const set = (patch: Partial<FacilityDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors({});
    reset();
  };
  const submit = async () => {
    if (isPending) return;
    const checked = validateFacility(draft);
    setErrors(checked.errors);
    if (!checked.value) return;
    const value = checked.value;
    const result = await run(() => createFacility(orgId, value), [facilityKeys.facilities(orgId)]);
    if (!result.ok) return;
    onCreated(result.data);
    onClose();
  };
  const text = (key: string | undefined, max: number) => (key ? t(`facility.validation.${key}`, { min: 1, max }) : null);
  return (
    <Dialog title={t("facility.create.title")} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField id="facility-name" label={t("facility.fields.facilityName")} value={draft.name} maxLength={LIMITS.facilityName} autoComplete="off" error={text(errors.name, LIMITS.facilityName)} onChange={(event) => set({ name: event.target.value })} />
        <TextField id="facility-capacity" label={t("facility.fields.capacity")} value={draft.capacity} inputMode="numeric" autoComplete="off" hint={t("facility.fields.capacityHint")} error={text(errors.capacity, LIMITS.capacityMax)} onChange={(event) => set({ capacity: event.target.value })} />
        <TextField id="facility-license" label={t("facility.fields.license")} value={draft.licenseRef} maxLength={LIMITS.license} autoComplete="off" hint={t("facility.fields.optional")} error={text(errors.licenseRef, LIMITS.license)} onChange={(event) => set({ licenseRef: event.target.value })} />
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("facility.create.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
