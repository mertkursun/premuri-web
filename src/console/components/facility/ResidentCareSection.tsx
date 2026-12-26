import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useResidentCare } from "../../hooks/facility/queries";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { updateResident, type ResidentPatch } from "../../services/facility/residents";
import type { Resident, ResidentCare } from "../../types/facility";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";
import { ResidentFamilySection } from "./ResidentFamilySection";

/**
 * Care profile (read only: it has no writer yet) and wander risk of a resident (CARE-HOME-API §3, §10), then what the
 * family may see. "Tell the family on an SOS" (`notify_family_on_sos`) is not offered: the server stores it and reads
 * it nowhere (CARE-HOME-API §7), so a switch would promise a notice that is never sent.
 */
export function ResidentCareSection({ resident }: { resident: Resident }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const care = useResidentCare(orgId, resident.orgPatientId);
  const stamp = care.data ? JSON.stringify(care.data) : "";
  return (
    <>
      <section className="pc-stack" aria-label={t("facility.care.title")}>
        <h3 className="pc-subtitle">{t("facility.care.title")}</h3>
        {care.data ? <CareSwitches key={stamp} resident={resident} care={care.data} /> : care.error ? <LoadError error={care.error} onRetry={() => void care.refetch()} /> : <LoadingState />}
      </section>
      {care.data ? <ResidentFamilySection key={stamp} resident={resident} care={care.data} /> : null}
    </>
  );
}

function CareSwitches({ resident, care }: { resident: Resident; care: ResidentCare }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [shown, setShown] = useState(care);
  const { run, isPending, error } = useOrgAction();
  const hasConsent = resident.consent === "granted";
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
      {error ? <OrgErrorNotice error={error} /> : null}
    </>
  );
}
