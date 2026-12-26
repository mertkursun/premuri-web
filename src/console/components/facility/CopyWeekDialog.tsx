import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { addDays } from "../../lib/format";
import { copyUnitWeek } from "../../services/facility/roster";
import type { WeekCopy } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";

/** Copies the week before the shown one into it. Shifts that cannot be placed (an overlap, a person who left the unit) are counted, not forced. */
export function CopyWeekDialog({ unitId, unitName, monday, onClose }: { unitId: string; unitName: string; monday: string; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [done, setDone] = useState<WeekCopy | null>(null);
  const { run, isPending, error } = useOrgAction();
  const from = addDays(monday, -7);
  const copy = async () => {
    if (isPending) return;
    const result = await run(() => copyUnitWeek(unitId, from, monday), [facilityKeys.shiftsOf(orgId)]);
    if (result.ok) setDone(result.data);
  };
  return (
    <Dialog title={t("facility.roster.copyTitle", { unit: unitName })} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        {done ? (
          <Notice tone={done.skipped.length > 0 ? "info" : "success"}>
            {t("facility.roster.copied", { count: done.created })}
            {done.skipped.length > 0 ? ` ${t("facility.roster.copySkipped", { count: done.skipped.length })}` : ""}
          </Notice>
        ) : (
          <p>{t("facility.roster.copyBody", { from: format.day(from), to: format.day(monday) })}</p>
        )}
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t(done ? "common.close" : "common.cancel")}</Button>
          {done ? null : <Button isLoading={isPending} onClick={() => void copy()}>{t("facility.roster.copyConfirm")}</Button>}
        </div>
      </div>
    </Dialog>
  );
}
