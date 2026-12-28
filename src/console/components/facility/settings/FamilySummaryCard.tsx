import { useState } from "react";
import { useTranslation } from "react-i18next";
import { g2bSettingsKeys, useFamilySummaryReadiness } from "../../../hooks/facility/g2bSettingsQueries";
import { useFamilySummarySettings } from "../../../hooks/facility/gaps2Queries";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { canManageStaff } from "../../../lib/staffModel";
import { setFacilityFamilySummary, type FamilySummaryReadiness as Readiness } from "../../../services/facility/familySummary";
import type { Facility } from "../../../types/facility";
import { FAMILY_SUMMARY_HOURS, type FamilySummarySettings } from "../../../types/facilityGaps2";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { LoadingState, OrgErrorNotice } from "../../ui/states";
import { Switch } from "../../ui/Switch";
import { TextField } from "../../ui/TextField";
import { FamilySummaryReadiness } from "./FamilySummaryReadiness";
import "../../../styles/g2bSettings.css";

const isHourOk = (time: string): boolean => /^\d{2}:\d{2}$/.test(time) && time >= FAMILY_SUMMARY_HOURS.min && time <= FAMILY_SUMMARY_HOURS.max;

/** The daily summary for families (CARE-HOME-API §12.5): the facility's switch and the hour it is sent. Off by default. */
export function FamilySummaryCard({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const settings = useFamilySummarySettings(orgId, facility.id);
  /* §13.10; a server without it answers an error, and the card stays as it was. */
  const readiness = useFamilySummaryReadiness(orgId, facility.id);
  return (
    <section className="pc-card pc-form pc-facility-settings" aria-labelledby="family-summary-title">
      <h2 className="pc-subtitle" id="family-summary-title">{t("facility.familySummary.title")}</h2>
      {settings.data && readiness.data ? <FamilySummaryReadiness facilityId={facility.id} readiness={readiness.data} /> : null}
      {settings.data ? <SummaryForm key={`${settings.data.isEnabled}-${settings.data.time}`} facility={facility} saved={settings.data} readiness={readiness.data ?? null} /> : settings.error ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <LoadingState />}
    </section>
  );
}

function SummaryForm({ facility, saved, readiness }: { facility: Facility; saved: FamilySummarySettings; readiness: Readiness | null }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const canEdit = canManageStaff(role);
  const [isEnabled, setIsEnabled] = useState(saved.isEnabled);
  /* Switching on needs every condition of §13.10; switching off is always possible. */
  const isBlocked = readiness !== null && !readiness.canEnable && !saved.isEnabled;
  const [time, setTime] = useState(saved.time);
  const [isTimeBad, setIsTimeBad] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const change = (apply: () => void) => {
    apply();
    setIsSaved(false);
    setIsTimeBad(false);
    reset();
  };
  const submit = async () => {
    if (isPending) return;
    setIsTimeBad(!isHourOk(time));
    if (!isHourOk(time)) return;
    const result = await run(() => setFacilityFamilySummary(facility.id, isEnabled, time), [facilityKeys.familySummary(orgId, facility.id), g2bSettingsKeys.readiness(orgId, facility.id)]);
    setIsSaved(result.ok);
  };
  return (
    <form
      className="pc-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Switch label={t("facility.familySummary.enabled")} hint={t(!canEdit ? "facility.familySummary.managersOnly" : isBlocked ? "facility.g2b.readiness.blocked" : "facility.familySummary.enabledHint")} isOn={isEnabled} isDisabled={!canEdit || isPending || isBlocked} onChange={(value) => change(() => setIsEnabled(value))} />
      <TextField id="family-summary-time" type="time" label={t("facility.familySummary.time")} value={time} min={FAMILY_SUMMARY_HOURS.min} max={FAMILY_SUMMARY_HOURS.max} disabled={!canEdit} hint={t("facility.familySummary.timeHint", { ...FAMILY_SUMMARY_HOURS, zone: facility.timeZone })} error={isTimeBad ? t("facility.familySummary.timeInvalid", FAMILY_SUMMARY_HOURS) : null} onChange={(event) => change(() => setTime(event.target.value))} />
      {/* What must be in place before switching on: said only while the summary is off. */}
      {saved.isEnabled ? null : <Notice tone="info">{t("facility.familySummary.note")}</Notice>}
      {error ? <OrgErrorNotice error={error} /> : null}
      <div role="status">{isSaved ? <Notice tone="success">{t("facility.settings.saved")}</Notice> : null}</div>
      {canEdit ? (
        <div className="pc-form__actions">
          <Button type="submit" isLoading={isPending}>{t("facility.common.save")}</Button>
        </div>
      ) : null}
    </form>
  );
}
