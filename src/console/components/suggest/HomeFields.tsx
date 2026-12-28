import { useTranslation } from "react-i18next";
import { useTeams } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { SUGGEST_NS } from "../../i18n/ns";
import type { Sample, Scope } from "../../lib/suggest/demand";
import type { RosterInputs } from "../../lib/suggest/types";
import { SelectField } from "../ui/SelectField";

interface Props { inputs: RosterInputs; sample: Sample; scope: Scope; isOwnScope: boolean; onSample: (next: Sample) => void; onScope: (next: Scope) => void }

export function HomeFields({ inputs, sample, scope, isOwnScope, onSample, onScope }: Props) {
  const { t } = useTranslation(SUGGEST_NS);
  const { orgId } = useOrgScope();
  const ids = new Set(inputs.patients.flatMap((patient) => patient.teamIds));
  const teams = (useTeams(orgId).data ?? []).filter((team) => ids.has(team.id));
  const areas = [...new Set(inputs.patients.flatMap((patient) => (patient.areaLabel ? [patient.areaLabel] : [])))].sort((a, b) => a.localeCompare(b, "tr"));
  const options = [
    { value: "", label: t("dialog.wholeOrg") },
    ...teams.map((team) => ({ value: `team:${team.id}`, label: t("dialog.teamScope", { name: team.name }) })),
    ...areas.map((area) => ({ value: `area:${area}`, label: t("dialog.areaScope", { name: area }) })),
  ];
  const value = scope.teamId ? `team:${scope.teamId}` : scope.area ? `area:${scope.area}` : "";
  return (
    <>
      <fieldset className="pc-suggest-choice">
        <legend>{t("dialog.sample")}</legend>
        {(["lastWeek", "pattern"] as const).map((option) => (
          <label key={option}>
            <input type="radio" name="suggest-sample" checked={sample === option} onChange={() => onSample(option)} />
            <span>{t(`dialog.${option}`)}</span>
          </label>
        ))}
      </fieldset>
      {isOwnScope ? <p className="pc-caption">{t("dialog.ownScope")}</p> : null}
      {teams.length + areas.length > 0 ? (
        <SelectField id="suggest-scope" label={t("dialog.scope")} value={value} options={options} onChange={(next) => onScope({ teamId: next.startsWith("team:") ? next.slice(5) : null, area: next.startsWith("area:") ? next.slice(5) : null })} />
      ) : null}
    </>
  );
}
