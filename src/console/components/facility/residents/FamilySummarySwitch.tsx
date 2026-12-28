import { useTranslation } from "react-i18next";
import { useFamilySummarySettings, useResidentFamilySummary } from "../../../hooks/facility/gaps2Queries";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { canManageStaff } from "../../../lib/staffModel";
import { setResidentFamilySummary } from "../../../services/facility/familySummary";
import type { Resident } from "../../../types/facility";
import { OrgErrorNotice } from "../../ui/states";
import { Switch } from "../../ui/Switch";

/**
 * Whether this resident's family gets the daily summary. Passive while the facility's own switch is off, without the
 * granted consent, and for who may not change it. Draws nothing on a server without the feature.
 */
export function FamilySummarySwitch({ facilityId, resident }: { facilityId: string; resident: Resident }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const facility = useFamilySummarySettings(orgId, facilityId);
  const own = useResidentFamilySummary(orgId, resident.orgPatientId);
  const { run, isPending, error } = useOrgAction();
  if (!facility.data || own.data === undefined) return null;
  const isOn = own.data;
  const blocker = !canManageStaff(role) ? "managersOnly" : !facility.data.isEnabled ? "facilityOff" : resident.consent !== "granted" && !isOn ? "needsConsent" : null;
  return (
    <section className="pc-g2-section" aria-label={t("facility.familySummary.title")}>
      <Switch
        label={t("facility.familySummary.resident")}
        hint={t(`facility.familySummary.${blocker ?? "residentHint"}`)}
        isOn={isOn && facility.data.isEnabled}
        isDisabled={blocker !== null || isPending}
        onChange={(value) => void run(() => setResidentFamilySummary(resident.orgPatientId, value), [facilityKeys.residentFamilySummary(orgId, resident.orgPatientId)])}
      />
      {error ? <OrgErrorNotice error={error} /> : null}
    </section>
  );
}
