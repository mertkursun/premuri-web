import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { RETURN_MAX_DAYS, returnProblem, toIso, type ReturnProblem } from "../../../lib/facility/gaps2";
import { isMissingFunction } from "../../../services/facility/call";
import { setExpectedReturn } from "../../../services/facility/residents";
import type { Resident } from "../../../types/facility";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Notice } from "../../ui/Notice";
import { OrgErrorNotice } from "../../ui/states";
import { TextField } from "../../ui/TextField";

/**
 * A new expected return for a resident who is on leave or in hospital (CARE-HOME-API §13.2). The status stays; the
 * server writes a new event row. An empty field takes the date away.
 */
interface ReturnDateDialogProps {
  resident: Resident;
  /** The expected return that is set now (ISO), shown in the field so it is changed, not typed again. */
  current?: string | null;
  onClose: () => void;
}

const pad = (part: number): string => String(part).padStart(2, "0");
/** What a `datetime-local` field holds for an instant, on this computer's clock (the inverse of `toIso`). */
function toFieldValue(iso: string | null): string {
  const at = iso ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

export function ReturnDateDialog({ resident, current = null, onClose }: ReturnDateDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [value, setValue] = useState(() => toFieldValue(current));
  const [problem, setProblem] = useState<ReturnProblem | null>(null);
  const { run, isPending, error, reset } = useOrgAction();
  const submit = async () => {
    if (isPending) return;
    const found = returnProblem(value, new Date());
    setProblem(found);
    if (found) return;
    const result = await run(() => setExpectedReturn(resident.orgPatientId, toIso(value)), [facilityKeys.expectedReturnsOf(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.g2b.returnDate.title", { name: resident.displayName })} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-caption">{t("facility.statusChange.current", { status: t(`facility.status.${resident.status}`) })}</p>
        <TextField id="return-date" type="datetime-local" label={t("facility.g2b.returnDate.field")} value={value} hint={t("facility.g2b.returnDate.hint", { days: RETURN_MAX_DAYS })} error={problem ? t(`facility.statusChange.returnError.${problem}`, { days: RETURN_MAX_DAYS }) : null} onChange={(event) => { setValue(event.target.value); setProblem(null); reset(); }} />
        {error ? isMissingFunction(error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t(value === "" ? "facility.g2b.returnDate.clear" : "facility.common.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
