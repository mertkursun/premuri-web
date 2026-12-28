import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { FacilityProfileSection } from "../../../components/facility/FacilityProfileSection";
import { FacilityModulesCard } from "../../../components/facility/settings/FacilityModulesCard";
import { FamilySummaryCard } from "../../../components/facility/settings/FamilySummaryCard";
import { RetentionInfo } from "../../../components/facility/settings/RetentionInfo";
import { Button } from "../../../components/ui/Button";
import { Notice } from "../../../components/ui/Notice";
import { OrgErrorNotice } from "../../../components/ui/states";
import { TextField } from "../../../components/ui/TextField";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { LIMITS, hasErrors, parseRoundTimes, rangeError, validateFacility, type FieldErrors } from "../../../lib/facility/forms";
import { facilityCodeOf } from "../../../services/facility/call";
import { updateFacility, type FacilityPatch } from "../../../services/facility/structure";
import type { Facility } from "../../../types/facility";
import { FACILITY_PATHS } from "../../facilityPaths";
import { ConsoleLink } from "../../Redirect";

interface Draft { name: string; capacity: string; licenseRef: string; roundTimes: string; roundGraceMin: string }
const toDraft = (facility: Facility): Draft => ({ name: facility.name, capacity: String(facility.capacity), licenseRef: facility.licenseRef ?? "", roundTimes: facility.roundTimes.join(", "), roundGraceMin: String(facility.roundGraceMin) });

/** `/console/facility/settings` (CH24): the facility's name, licensed capacity, round times and their tolerance; below, its kind, daily times and opened modules. */
export function FacilitySettingsPage() {
  return (
    <FacilityFrame>
      {(facility) => (
        /* Two balanced columns on a wide screen, one below that; the reading order stays the same. */
        <div className="pc-settingsgrid">
          <div className="pc-stack">
            <SettingsForm key={facility.id} facility={facility} />
            <FacilityProfileSection key={`profile-${facility.id}`} facility={facility} />
          </div>
          <div className="pc-stack">
            <FamilySummaryCard key={`family-summary-${facility.id}`} facility={facility} />
            <FacilityModulesCard key={`modules-${facility.id}`} facility={facility} />
            <RetentionInfo />
          </div>
        </div>
      )}
    </FacilityFrame>
  );
}

function SettingsForm({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<Draft>(() => toDraft(facility));
  const [errors, setErrors] = useState<FieldErrors<Draft>>({});
  const [isSaved, setIsSaved] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const code = facilityCodeOf(error);
  const set = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors({});
    setIsSaved(false);
    reset();
  };
  const submit = async () => {
    if (isPending) return;
    const basics = validateFacility(draft);
    const times = parseRoundTimes(draft.roundTimes);
    const grace = rangeError(draft.roundGraceMin, LIMITS.graceMin, LIMITS.graceMax);
    const next: FieldErrors<Draft> = { ...basics.errors, ...(times === null ? { roundTimes: "roundTimes" } : {}), ...(grace ? { roundGraceMin: grace } : {}) };
    setErrors(next);
    if (hasErrors(next) || !basics.value || times === null) return;
    const patch: FacilityPatch = { name: basics.value.name, capacity: basics.value.capacity, license_ref: basics.value.licenseRef, round_times: times, round_grace_min: Number(draft.roundGraceMin.trim()) };
    const result = await run(() => updateFacility(facility.id, patch), [facilityKeys.facilities(orgId)]);
    setIsSaved(result.ok);
  };
  const text = (key: string | undefined, values: Record<string, number> = {}) => (key ? t(`facility.validation.${key}`, values) : null);
  return (
    <form
      className="pc-card pc-form pc-facility-settings"
      noValidate
      aria-label={t("facility.menu.settings")}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <TextField id="fs-name" label={t("facility.fields.facilityName")} value={draft.name} maxLength={LIMITS.facilityName} autoComplete="off" error={text(errors.name, { max: LIMITS.facilityName }) ?? (code === "FACILITY_NAME_TAKEN" ? t("facility.errors.FACILITY_NAME_TAKEN") : null)} onChange={(event) => set({ name: event.target.value })} />
      <TextField id="fs-capacity" label={t("facility.fields.capacity")} value={draft.capacity} inputMode="numeric" autoComplete="off" hint={t("facility.fields.capacityHint")} error={text(errors.capacity, { min: 1, max: LIMITS.capacityMax }) ?? (code === "FACILITY_NO_CAPACITY" ? t("facility.errors.FACILITY_NO_CAPACITY") : null)} onChange={(event) => set({ capacity: event.target.value })} />
      <TextField id="fs-license" label={t("facility.fields.license")} value={draft.licenseRef} maxLength={LIMITS.license} autoComplete="off" hint={t("facility.fields.optional")} error={text(errors.licenseRef, { max: LIMITS.license })} onChange={(event) => set({ licenseRef: event.target.value })} />
      <TextField id="fs-rounds" label={t("facility.fields.roundTimes")} value={draft.roundTimes} autoComplete="off" placeholder="08:00, 12:00, 18:00, 22:00" hint={t("facility.fields.roundTimesHint", { max: LIMITS.roundTimesMax, zone: facility.timeZone })} error={text(errors.roundTimes, { max: LIMITS.roundTimesMax })} onChange={(event) => set({ roundTimes: event.target.value })} />
      <TextField id="fs-grace" label={t("facility.fields.roundGrace")} value={draft.roundGraceMin} inputMode="numeric" autoComplete="off" hint={t("facility.fields.roundGraceHint", { min: LIMITS.graceMin, max: LIMITS.graceMax })} error={text(errors.roundGraceMin, { min: LIMITS.graceMin, max: LIMITS.graceMax })} onChange={(event) => set({ roundGraceMin: event.target.value })} />
      {error && code !== "FACILITY_NAME_TAKEN" && code !== "FACILITY_NO_CAPACITY" ? <OrgErrorNotice error={error} /> : null}
      <div role="status">{isSaved ? <Notice tone="success">{t("facility.settings.saved")}</Notice> : null}</div>
      <div className="pc-form__actions">
        <ConsoleLink className="pc-link" to={`${FACILITY_PATHS.structure}?facility=${facility.id}`}>{t("facility.beds.editStructure")}</ConsoleLink>
        <Button type="submit" isLoading={isPending}>{t("facility.common.save")}</Button>
      </div>
    </form>
  );
}
