import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { switchKeys, useResidentIncidentFamily } from "../../../hooks/facility/useSwitchState";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { canManageStaff } from "../../../lib/staffModel";
import { isMissingFunction } from "../../../services/facility/call";
import { setResidentIncidentFamily, type ResidentIncidentFamily } from "../../../services/facility/switches";
import { OrgErrorNotice } from "../../ui/states";
import { Switch } from "../../ui/Switch";

/**
 * Whether this resident's family may be told about an incident (§13.5), read from the server (§13.15). Owner and
 * manager only. Passive with "not opened yet" on a server without the read; draws nothing while it loads.
 */
export function IncidentFamilySwitch({ orgPatientId }: { orgPatientId: string }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const client = useQueryClient();
  const canManage = canManageStaff(role);
  const own = useResidentIncidentFamily(orgId, orgPatientId, canManage);
  const { run, isPending, error } = useOrgAction();
  if (!canManage || (!own.data && !own.error)) return null;
  const isMissing = !own.data && isMissingFunction(own.error);
  if (!own.data && !isMissing) return own.error ? <OrgErrorNotice error={own.error} /> : null;
  const isOn = own.data?.isOn ?? false;
  const change = async (value: boolean) => {
    const result = await run(() => setResidentIncidentFamily(orgPatientId, value));
    if (result.ok) client.setQueryData<ResidentIncidentFamily>(switchKeys.residentIncidentFamily(orgId, orgPatientId), (current) => (current ? { ...current, isOn: result.data } : current));
  };
  return (
    <section className="pc-g2-section" aria-label={t("facility.g2bIncidents.residentSwitch.title")}>
      <Switch
        label={t("facility.g2bIncidents.residentSwitch.title")}
        hint={t(isMissing ? "facility.g2.unavailable" : "facility.g2bIncidents.residentSwitch.hint")}
        stateLabel={isMissing ? undefined : t(`facility.g2bIncidents.residentSwitch.${isOn ? "on" : "off"}`)}
        isOn={isOn}
        isDisabled={isMissing || isPending || own.data?.canEdit !== true}
        onChange={(value) => void change(value)}
      />
      {error ? <OrgErrorNotice error={error} /> : null}
    </section>
  );
}
