import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { RETURN_MAX_DAYS, returnProblem, toIso, type ReturnProblem } from "../../lib/facility/gaps2";
import { endsStay, nextStatuses, STATUS_NOTE_MAX } from "../../lib/facility/residents";
import { isMissingFunction } from "../../services/facility/call";
import { isAway, setResidentStatus } from "../../services/facility/residents";
import type { Resident, ResidentStatus } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

interface ResidentStatusDialogProps { facilityId: string; resident: Resident; onClose: () => void; onDone: () => void }

/**
 * A resident goes on leave, to hospital, comes back, or the stay ends. Only the steps this role may take are offered
 * (the server decides). A step that ends the stay says first that the bed is freed, and asks with the danger button.
 */
export function ResidentStatusDialog({ facilityId, resident, onClose, onDone }: ResidentStatusDialogProps) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const options = nextStatuses(resident.status, role);
  const [next, setNext] = useState<ResidentStatus | "">("");
  const [note, setNote] = useState("");
  const [isMissing, setIsMissing] = useState(false);
  /* Asked only for a leave or a hospital stay; optional. */
  const [returnAt, setReturnAt] = useState("");
  const [returnError, setReturnError] = useState<ReturnProblem | null>(null);
  const hasReturn = next !== "" && isAway(next);
  const { run, isPending, error, reset } = useOrgAction();
  const isEnding = next !== "" && endsStay(next);
  const isReturnFromDeath = resident.status === "deceased" && next === "admitted";
  const submit = async () => {
    if (isPending) return;
    setIsMissing(next === "");
    if (next === "") return;
    const problem = hasReturn ? returnProblem(returnAt, new Date()) : null;
    setReturnError(problem);
    if (problem) return;
    const expected = hasReturn ? toIso(returnAt) : null;
    const result = await run(() => setResidentStatus(resident.orgPatientId, next, note.trim() || null, expected), [facilityKeys.expectedReturnsOf(orgId), facilityKeys.residents(orgId, facilityId), facilityKeys.overview(orgId, facilityId), facilityKeys.structure(orgId, facilityId)]);
    if (!result.ok) return;
    onClose();
    onDone();
  };
  return (
    <Dialog title={t("facility.statusChange.title", { name: resident.displayName })} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-caption">{t("facility.statusChange.current", { status: t(`facility.status.${resident.status}`) })}</p>
        <SelectField
          id="status-next"
          label={t("facility.statusChange.next")}
          value={next}
          options={[{ value: "", label: t("facility.statusChange.choose") }, ...options.map((value) => ({ value, label: t(`facility.status.${value}`) }))]}
          error={isMissing ? t("facility.validation.required") : null}
          onChange={(value) => {
            setNext(value);
            setIsMissing(false);
            reset();
          }}
        />
        {hasReturn ? (
          <TextField id="status-return" type="datetime-local" label={t("facility.statusChange.returnAt")} value={returnAt} hint={t("facility.statusChange.returnHint", { days: RETURN_MAX_DAYS })} error={returnError ? t(`facility.statusChange.returnError.${returnError}`, { days: RETURN_MAX_DAYS }) : null} onChange={(event) => { setReturnAt(event.target.value); setReturnError(null); reset(); }} />
        ) : null}
        <div className="pc-field">
          <label className="pc-field__label" htmlFor="status-note">{t("facility.statusChange.note")}</label>
          <textarea id="status-note" className="pc-textarea" rows={3} maxLength={STATUS_NOTE_MAX} value={note} aria-describedby="status-note-hint" onChange={(event) => setNote(event.target.value)} />
          <p className="pc-field__hint pc-num" id="status-note-hint">{t("facility.statusChange.noteHint", { used: note.trim().length, max: STATUS_NOTE_MAX })}</p>
        </div>
        {isEnding ? <Notice tone="warning">{t(`facility.statusChange.ends.${next}`)}</Notice> : null}
        {isReturnFromDeath ? <Notice tone="warning">{t("facility.statusChange.returnsWithoutBed")}</Notice> : null}
        {error ? isMissingFunction(error) ? <Notice tone="info" icon="clock">{t("facility.statusChange.unavailable")}</Notice> : <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" variant={isEnding ? "danger" : "primary"} isLoading={isPending}>{t(isEnding ? `facility.statusChange.submitEnd.${next}` : "facility.statusChange.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
