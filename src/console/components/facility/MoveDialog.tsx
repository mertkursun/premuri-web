import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { BedChoice } from "../../lib/facility/bedMap";
import { facilityCodeOf } from "../../services/facility/call";
import { moveResident } from "../../services/facility/residents";
import { MOVE_REASONS, type MoveReason, type Resident } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { DoorPlate } from "./DoorPlate";

/** Reasons a person at a desk gives for a room change; "admission" is written by the admission itself. */
const REASONS = MOVE_REASONS.filter((reason) => reason !== "admission");

interface MoveDialogProps { facilityId: string; resident: Resident; beds: readonly BedChoice[]; onClose: () => void }

/**
 * Moves a resident to another bed (CH25). The target and the reason are both asked for: there is no move without a
 * reason code. Works with the keyboard alone; nothing here is dragged.
 */
export function MoveDialog({ facilityId, resident, beds, onClose }: MoveDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [bedId, setBedId] = useState("");
  const [reason, setReason] = useState<MoveReason | "">("");
  const [missing, setMissing] = useState<{ bed: boolean; reason: boolean }>({ bed: false, reason: false });
  const { run, isPending, error, reset } = useOrgAction();
  const isTaken = facilityCodeOf(error) === "FACILITY_BED_OCCUPIED";
  const submit = async () => {
    if (isPending) return;
    setMissing({ bed: bedId === "", reason: reason === "" });
    if (bedId === "" || reason === "") return;
    const result = await run(() => moveResident(resident.orgPatientId, bedId, reason), [facilityKeys.residents(orgId, facilityId), facilityKeys.overview(orgId, facilityId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.move.title", { name: resident.displayName })} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-caption">
          {t("facility.move.from")} <DoorPlate room={resident.roomName} bed={resident.bedLabel} />
        </p>
        {beds.length === 0 ? <p className="pc-cell-warning">{t("facility.move.noFreeBed")}</p> : null}
        <SelectField
          id="move-bed"
          label={t("facility.move.target")}
          value={bedId}
          options={[{ value: "", label: t("facility.move.choose") }, ...beds.map((bed) => ({ value: bed.bedId, label: `${bed.unitName} · ${bed.plate}` }))]}
          error={missing.bed ? t("facility.validation.required") : isTaken ? t("facility.errors.FACILITY_BED_OCCUPIED") : null}
          onChange={(value) => {
            setBedId(value);
            reset();
          }}
        />
        <SelectField
          id="move-reason"
          label={t("facility.move.reason")}
          value={reason}
          options={[{ value: "", label: t("facility.move.choose") }, ...REASONS.map((value) => ({ value, label: t(`facility.moveReason.${value}`) }))]}
          hint={t("facility.move.reasonHint")}
          error={missing.reason ? t("facility.validation.required") : null}
          onChange={(value) => setReason(value)}
        />
        {error && !isTaken ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("facility.move.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
