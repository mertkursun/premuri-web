import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { giveControlledPrn } from "../../../services/facility/controlledPrn";
import { PRN_NOTE_MAX, PRN_REASONS, type ControlledPrnItem, type PrnDoseResult, type PrnReason, type WitnessOption } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Notice } from "../../ui/Notice";
import { SelectField } from "../../ui/SelectField";
import { OrgErrorNotice } from "../../ui/states";
import { TextField } from "../../ui/TextField";

interface PrnDoseDialogProps { item: ControlledPrnItem; witnesses: readonly WitnessOption[]; onClose: () => void }

/** One witnessed as-needed dose. The submission id is made once per opening, so a repeat writes nothing. */
export function PrnDoseDialog({ item, witnesses, onClose }: PrnDoseDialogProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [clientId] = useState(() => crypto.randomUUID());
  const [reason, setReason] = useState<PrnReason | "">("");
  const [witnessId, setWitnessId] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<PrnDoseResult | null>(null);
  const { run, isPending, error } = useOrgAction();
  const witness = witnesses.find((option) => option.userId === witnessId);
  const isRecorded = result?.status === "given" || result?.status === "already";
  const isOverLimit = result?.status === "limit";

  const send = async () => {
    if (isPending || !reason || !witness) return;
    const sent = await run(
      () => giveControlledPrn({ medicationId: item.medicationId, clientId, reason, witnessUserId: witness.userId, note: note.trim() || null, isOverLimit }),
      [facilityKeys.controlledPrnOf(orgId), ["pc", "org", orgId, "facility", "controlled"]],
    );
    if (sent.ok) setResult(sent.data);
  };

  const outcome = () => {
    if (!result) return null;
    if (result.status === "given" || result.status === "already") return <Notice tone="success">{t("facility.meds.prnDose.recorded", { name: witness?.name ?? "" })}</Notice>;
    if (result.status === "limit") return <Notice tone="warning">{t(`facility.meds.prnDose.limit.${result.kind}`, { time: result.nextAt ? format.dateTime(result.nextAt) : "" })}</Notice>;
    if (result.status === "locked") return <Notice tone="warning">{t("facility.meds.prnDose.locked", { time: result.givenAt ? format.dateTime(result.givenAt) : "", name: result.giverName ?? t("facility.meds.unknownPerson") })}</Notice>;
    return <Notice tone="warning">{t(`facility.meds.prnDose.${result.status === "self_mode" ? "selfMode" : "orderInactive"}`)}</Notice>;
  };
  const isStopped = result !== null && !isOverLimit;

  return (
    <Dialog title={t("facility.meds.prnDose.title", { resident: item.residentName, medication: [item.name, item.dosage].filter(Boolean).join(" ") })} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        {isStopped ? null : (
          <>
            <p className="pc-caption">{t("facility.meds.prnDose.lead")}</p>
            <SelectField id="prn-reason" label={t("facility.meds.prnDose.reason")} value={reason} disabled={isOverLimit} options={[{ value: "" as const, label: t("facility.meds.prnDose.chooseReason") }, ...PRN_REASONS.map((value) => ({ value, label: t(`facility.meds.reason.${value}`) }))]} onChange={setReason} />
            <SelectField id="prn-witness" label={t("facility.meds.prnDose.witness")} value={witnessId} disabled={isOverLimit} hint={witnesses.length === 0 ? t("facility.meds.prnDose.noWitness") : undefined} options={[{ value: "", label: t("facility.meds.prnDose.chooseWitness") }, ...witnesses.map((option) => ({ value: option.userId, label: [option.name, option.unitName].filter(Boolean).join(" · ") }))]} onChange={setWitnessId} />
            <TextField id="prn-note" label={t("facility.meds.prnDose.note")} value={note} maxLength={PRN_NOTE_MAX} disabled={isOverLimit} onChange={(event) => setNote(event.target.value)} />
          </>
        )}
        {outcome()}
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t(isRecorded || isStopped ? "facility.meds.prnDose.close" : "common.cancel")}</Button>
          {isStopped ? null : (
            <Button isLoading={isPending} disabled={!reason || !witness} onClick={() => void send()}>
              {t(isOverLimit ? "facility.meds.prnDose.submitOverLimit" : "facility.meds.prnDose.submit")}
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
