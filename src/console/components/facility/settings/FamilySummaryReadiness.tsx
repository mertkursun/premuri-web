import { Check, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { g2bSettingsKeys } from "../../../hooks/facility/g2bSettingsQueries";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { ackFamilySummary, type FamilySummaryReadiness as Readiness } from "../../../services/facility/familySummary";
import { Button } from "../../ui/Button";
import { OrgErrorNotice } from "../../ui/states";

/**
 * What must hold before the daily summary can be switched on (CARE-HOME-API §13.10), as a checklist, and the owner's
 * statement that the families were informed. Read-only for everybody but the owner.
 */
export function FamilySummaryReadiness({ facilityId, readiness }: { facilityId: string; readiness: Readiness }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [isChecked, setIsChecked] = useState(false);
  const { run, isPending, error } = useOrgAction();
  const { ack } = readiness;
  const rows = [
    { id: "allowed", isOk: readiness.isAllowed, detail: null },
    { id: "ack", isOk: ack.isCurrent, detail: ack.isCurrent && ack.givenAt ? t("facility.g2b.readiness.ackBy", { name: ack.givenByName ?? t("common.none"), date: format.dateTime(ack.givenAt) }) : null },
    { id: "dpa", isOk: readiness.isDpaCurrent, detail: null },
    { id: "residents", isOk: readiness.eligibleResidents > 0, detail: t("facility.g2b.readiness.residentCount", { count: readiness.eligibleResidents }) },
    { id: "lastPush", isOk: readiness.lastPushAt !== null, detail: readiness.lastPushAt ? format.dateTime(readiness.lastPushAt) : t("facility.g2b.readiness.neverSent") },
  ];
  const submit = () => void run(() => ackFamilySummary(orgId, ack.requiredVersion), [g2bSettingsKeys.readiness(orgId, facilityId)]);
  return (
    <div className="pc-g2-section">
      <ul className="pc-g2b-checks" aria-label={t("facility.g2b.readiness.title")}>
        {rows.map((row) => (
          <li key={row.id} data-ok={row.isOk || undefined}>
            {row.isOk ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}
            <span>{t(`facility.g2b.readiness.rows.${row.id}`)}<span className="pc-sr"> — {t(row.isOk ? "facility.g2b.readiness.ok" : "facility.g2b.readiness.missing")}</span></span>
            {row.detail ? <span className="pc-caption pc-num">{row.detail}</span> : null}
          </li>
        ))}
      </ul>
      {readiness.canAck && !ack.isCurrent ? (
        <div className="pc-g2b-ack">
          <label className="pc-check">
            <input type="checkbox" checked={isChecked} disabled={isPending} onChange={(event) => setIsChecked(event.target.checked)} />
            <span>{t("facility.g2b.readiness.ackText")}</span>
          </label>
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-form__actions">
            <Button variant="outline" disabled={!isChecked} isLoading={isPending} onClick={submit}>{t("facility.g2b.readiness.ackSave")}</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
