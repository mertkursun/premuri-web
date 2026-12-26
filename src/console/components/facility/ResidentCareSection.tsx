import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useResidentCare } from "../../hooks/facility/queries";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canManageStaff } from "../../lib/staffModel";
import { updateResident, type ResidentPatch } from "../../services/facility/residents";
import type { Resident, ResidentCare } from "../../types/facility";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";

/**
 * Care profile (read only: it has no writer yet), wander risk and "tell the family on an SOS" of a resident
 * (CARE-HOME-API §3, §10). Both switches wait for the consent; the second one is for owner and manager.
 */
export function ResidentCareSection({ resident }: { resident: Resident }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const care = useResidentCare(orgId, resident.orgPatientId);
  return (
    <section className="pc-stack" aria-label={t("facility.care.title")}>
      <h3 className="pc-subtitle">{t("facility.care.title")}</h3>
      {care.data ? <CareSwitches key={JSON.stringify(care.data)} resident={resident} care={care.data} /> : care.error ? <LoadError error={care.error} onRetry={() => void care.refetch()} /> : <LoadingState />}
    </section>
  );
}

function CareSwitches({ resident, care }: { resident: Resident; care: ResidentCare }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const [shown, setShown] = useState(care);
  const { run, isPending, error } = useOrgAction();
  const hasConsent = resident.consent === "granted";
  const canSetFamily = canManageStaff(role);
  const write = async (patch: ResidentPatch, next: ResidentCare) => {
    if (isPending) return;
    const result = await run(() => updateResident(resident.orgPatientId, patch), [facilityKeys.residentCare(orgId, resident.orgPatientId)]);
    if (result.ok) setShown(next);
  };
  const locked = hasConsent ? null : t("facility.care.needsConsent");
  return (
    <>
      <p className="pc-caption">
        {t("facility.care.profile")}: <strong>{t(`facility.careProfile.${shown.careProfile}`)}</strong> · {t("facility.care.profileNote")}
      </p>
      <Switch label={t("facility.care.wanderRisk")} hint={locked ?? t("facility.care.wanderRiskHint")} isOn={shown.wanderRisk} isDisabled={!hasConsent || isPending} onChange={(isOn) => void write({ wander_risk: isOn }, { ...shown, wanderRisk: isOn })} />
      <Switch
        label={t("facility.care.notifyFamily")}
        hint={!canSetFamily ? t("facility.care.notifyFamilyManagers") : (locked ?? t("facility.care.notifyFamilyHint"))}
        isOn={shown.notifyFamilyOnSos}
        isDisabled={!canSetFamily || !hasConsent || isPending}
        onChange={(isOn) => void write({ notify_family_on_sos: isOn }, { ...shown, notifyFamilyOnSos: isOn })}
      />
      {error ? <OrgErrorNotice error={error} /> : null}
    </>
  );
}
