import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canManageStaff } from "../../lib/staffModel";
import { updateResident, type ResidentPatch } from "../../services/facility/residents";
import { FAMILY_VIEWS, type FamilyView, type Resident, type ResidentCare } from "../../types/facility";
import { Button } from "../ui/Button";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";

/**
 * What the family may read in the app (`family_view`) and whether a missed "I'm okay" raises an alert
 * (`checkin_enabled`); CARE-HOME-API §3, §7, §8a. Both wait for the consent and are for owner and manager; the server
 * says the same (ORG_CONSENT_REQUIRED, NOT_ALLOWED). The family view is saved with a button: it opens or closes
 * clinical records to people outside the organization, so a stray click must not write it.
 */
export function ResidentFamilySection({ resident, care }: { resident: Resident; care: ResidentCare }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const [saved, setSaved] = useState({ familyView: care.familyView, checkinEnabled: care.checkinEnabled });
  const [view, setView] = useState<FamilyView>(care.familyView);
  const { run, isPending, error } = useOrgAction();
  const canWrite = canManageStaff(role);
  const hasConsent = resident.consent === "granted";
  const locked = !canWrite ? t("facility.family.managersOnly") : hasConsent ? null : t("facility.care.needsConsent");
  const isDirty = view !== saved.familyView;
  const isClosed = locked !== null || isPending;

  const write = async (patch: ResidentPatch, next: typeof saved) => {
    if (isPending) return;
    const result = await run(() => updateResident(resident.orgPatientId, patch), [facilityKeys.residentCare(orgId, resident.orgPatientId)]);
    if (result.ok) setSaved(next);
  };

  return (
    <section className="pc-stack" aria-label={t("facility.family.title")}>
      <h3 className="pc-subtitle">{t("facility.family.title")}</h3>
      <form
        className="pc-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (isDirty) void write({ family_view: view }, { ...saved, familyView: view });
        }}
      >
        <fieldset className="pc-fieldset" disabled={isClosed}>
          <legend className="pc-field__label">{t("facility.family.viewLegend")}</legend>
          <p className="pc-caption">{locked ?? t("facility.family.viewLead")}</p>
          {FAMILY_VIEWS.map((value) => (
            <label key={value} className="pc-option">
              <input type="radio" name={`family-view-${resident.orgPatientId}`} value={value} checked={view === value} disabled={isClosed} onChange={() => setView(value)} />
              <span>
                <strong>{t(`facility.family.view.${value}`)}</strong>
                <span className="pc-cell-sub">{t(`facility.family.view.${value}Hint`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {care.careProfile === "independent" ? <p className="pc-caption">{t("facility.family.independentNote")}</p> : null}
        {locked === null ? (
          <div className="pc-actions">
            <Button type="submit" variant="outline" disabled={!isDirty} isLoading={isPending && isDirty}>{t("facility.family.save")}</Button>
          </div>
        ) : null}
      </form>
      <Switch
        label={t("facility.family.checkin")}
        hint={locked ?? t("facility.family.checkinHint")}
        isOn={saved.checkinEnabled}
        isDisabled={isClosed}
        onChange={(isOn) => void write({ checkin_enabled: isOn }, { ...saved, checkinEnabled: isOn })}
      />
      {error ? <OrgErrorNotice error={error} /> : null}
    </section>
  );
}
