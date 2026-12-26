import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useFacilityProfile } from "../../hooks/facility/queries";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { timeError } from "../../lib/facility/profile";
import { updateFacility } from "../../services/facility/structure";
import { FACILITY_KINDS, type Facility, type FacilityKind, type FacilityProfile, type ModuleOverrides } from "../../types/facility";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { SelectField } from "../ui/SelectField";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";
import { ModuleOverridesField } from "./ModuleOverridesField";

/** The facility's kind, the two daily times and the opened modules (CARE-HOME-API §10). Owner and manager; its own save. */
export function FacilityProfileSection({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const profile = useFacilityProfile(orgId, facility.id);
  return (
    <section className="pc-card pc-stack pc-facility-settings" aria-label={t("facility.profile.title")}>
      <h2 className="pc-subtitle">{t("facility.profile.title")}</h2>
      {profile.data ? <ProfileForm key={JSON.stringify(profile.data)} facility={facility} profile={profile.data} /> : profile.error ? <LoadError error={profile.error} onRetry={() => void profile.refetch()} /> : <LoadingState />}
    </section>
  );
}

interface Draft { kind: FacilityKind; seenDeadline: string; nightCheckTime: string; overrides: ModuleOverrides }

function ProfileForm({ facility, profile }: { facility: Facility; profile: FacilityProfile }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<Draft>({ kind: profile.kind, seenDeadline: profile.seenDeadline, nightCheckTime: profile.nightCheckTime, overrides: profile.moduleOverrides });
  const [errors, setErrors] = useState<{ seenDeadline?: string; nightCheckTime?: string }>({});
  const [isSaved, setIsSaved] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const set = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors({});
    setIsSaved(false);
    reset();
  };
  const submit = async () => {
    if (isPending) return;
    const seen = timeError(draft.seenDeadline);
    const night = timeError(draft.nightCheckTime);
    setErrors({ ...(seen ? { seenDeadline: seen } : {}), ...(night ? { nightCheckTime: night } : {}) });
    if (seen || night) return;
    const result = await run(() => updateFacility(facility.id, { kind: draft.kind, seen_deadline: draft.seenDeadline.trim(), night_check_time: draft.nightCheckTime.trim(), module_overrides: draft.overrides }), [facilityKeys.profile(orgId, facility.id)]);
    setIsSaved(result.ok);
  };
  const timeText = (key: string | undefined) => (key ? t(`facility.validation.${key}`) : null);
  return (
    <form
      className="pc-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <SelectField id="fp-kind" label={t("facility.profile.kind")} value={draft.kind} options={FACILITY_KINDS.map((value) => ({ value, label: t(`facility.facilityKind.${value}`) }))} hint={t("facility.profile.kindHint")} onChange={(kind) => set({ kind })} />
      <TextField id="fp-seen" label={t("facility.profile.seenDeadline")} value={draft.seenDeadline} inputMode="numeric" autoComplete="off" placeholder="11:00" hint={t("facility.profile.seenDeadlineHint", { zone: facility.timeZone })} error={timeText(errors.seenDeadline)} onChange={(event) => set({ seenDeadline: event.target.value })} />
      <TextField id="fp-night" label={t("facility.profile.nightCheckTime")} value={draft.nightCheckTime} inputMode="numeric" autoComplete="off" placeholder="23:00" hint={t("facility.profile.nightCheckTimeHint")} error={timeText(errors.nightCheckTime)} onChange={(event) => set({ nightCheckTime: event.target.value })} />
      <ModuleOverridesField value={draft.overrides} isDisabled={isPending} onChange={(overrides) => set({ overrides })} />
      {error ? <OrgErrorNotice error={error} /> : null}
      <div role="status">{isSaved ? <Notice tone="success">{t("facility.profile.saved")}</Notice> : null}</div>
      <div className="pc-form__actions">
        <Button type="submit" isLoading={isPending}>{t("facility.profile.save")}</Button>
      </div>
    </form>
  );
}
