import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { assessmentKeys } from "../../../hooks/facility/assessmentQueries";
import { switchKeys, useFacilitySwitches } from "../../../hooks/facility/useSwitchState";
import { useOrgAction } from "../../../hooks/useOrgAction";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { isMissingFunction } from "../../../services/facility/call";
import { FACILITY_SWITCHES, setAssessments, setCareGap, setCarePlanApproval, setIncidentFamilyNotify, setVisitorDesk, type FacilitySwitchName, type FacilitySwitches } from "../../../services/facility/switches";
import type { OrgResult } from "../../../services/orgSession";
import type { Facility } from "../../../types/facility";
import { Notice } from "../../ui/Notice";
import { LoadError, LoadingState, OrgErrorNotice } from "../../ui/states";
import { Switch } from "../../ui/Switch";
import { CareGapTimeRow } from "./CareGapTimeRow";
import "../../../styles/g2bSettings.css";

type PlainSwitch = Exclude<FacilitySwitchName, "careGap">;
const SAVE: Record<PlainSwitch, (facilityId: string, isEnabled: boolean) => Promise<OrgResult<boolean>>> = {
  incidentFamily: setIncidentFamilyNotify,
  carePlanApproval: setCarePlanApproval,
  assessments: setAssessments,
  visitorDesk: setVisitorDesk,
};

/**
 * The modules of gaps plan 2B in the facility settings (CARE-HOME-API §13.5–§13.9): one row a module, with its state
 * read from the server (§13.15) and one toggle. A server without the read says "not opened yet".
 */
export function FacilityModulesCard({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const switches = useFacilitySwitches(orgId, facility.id);
  return (
    <section className="pc-card pc-form pc-facility-settings" aria-labelledby="facility-modules-title">
      <h2 className="pc-subtitle" id="facility-modules-title">{t("facility.g2b.switches.title")}</h2>
      {switches.data ? (
        <ModuleRows facility={facility} saved={switches.data} />
      ) : switches.error ? (
        isMissingFunction(switches.error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <LoadError error={switches.error} onRetry={() => void switches.refetch()} />
      ) : (
        <LoadingState />
      )}
    </section>
  );
}

function ModuleRows({ facility, saved }: { facility: Facility; saved: FacilitySwitches }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const client = useQueryClient();
  const { run, isPending, error, reset } = useOrgAction();
  const keep = (patch: (current: FacilitySwitches) => FacilitySwitches) =>
    client.setQueryData<FacilitySwitches>(switchKeys.facility(orgId, facility.id), (current) => (current ? patch(current) : current));
  const change = async (name: PlainSwitch, isEnabled: boolean) => {
    const result = await run(() => SAVE[name](facility.id, isEnabled), name === "assessments" ? [assessmentKeys.formsOf(orgId), assessmentKeys.residentsOf(orgId)] : []);
    if (result.ok) keep((current) => ({ ...current, isOn: { ...current.isOn, [name]: result.data } }));
  };
  /* `time` null keeps the hour the facility has (§13.7). */
  const changeCareGap = async (isEnabled: boolean, time: string | null): Promise<boolean> => {
    const result = await run(() => setCareGap(facility.id, isEnabled, time));
    if (result.ok) keep((current) => ({ ...current, isOn: { ...current.isOn, careGap: result.data.isEnabled }, careGapTime: result.data.time }));
    return result.ok;
  };
  const isLocked = !saved.canEdit || isPending;
  return (
    <>
      <ul className="pc-g2b-modules">
        {FACILITY_SWITCHES.map((name) => (
          <li key={name}>
            <Switch
              label={t(`facility.g2b.switches.${name}.title`)}
              hint={t(`facility.g2b.switches.${name}.hint`)}
              stateLabel={t(`facility.g2b.switches.${saved.isOn[name] ? "on" : "off"}`)}
              isOn={saved.isOn[name]}
              isDisabled={isLocked}
              onChange={(value) => void (name === "careGap" ? changeCareGap(value, null) : change(name, value))}
            />
            {name === "careGap" ? (
              <CareGapTimeRow key={saved.careGapTime} timeZone={facility.timeZone} savedTime={saved.careGapTime} canEdit={saved.canEdit} isPending={isPending} onEdit={reset} onSave={(time) => changeCareGap(saved.isOn.careGap, time)} />
            ) : null}
          </li>
        ))}
      </ul>
      {error ? isMissingFunction(error) ? <Notice tone="info" icon="clock">{t("facility.g2.unavailable")}</Notice> : <OrgErrorNotice error={error} /> : null}
      {saved.canEdit ? null : <p className="pc-caption">{t("facility.familySummary.managersOnly")}</p>}
    </>
  );
}
