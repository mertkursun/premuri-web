import { useTranslation } from "react-i18next";
import type { Scope } from "../../hooks/useScope";
import { FilterSelect } from "./FilterSelect";

/** Team and area filters of a list. Renders nothing where the organization has neither, so such a list looks as before. */
export function ScopeBar({ id, scope, hasAreas = true }: { id: string; scope: Scope; hasAreas?: boolean }) {
  const { t } = useTranslation("console");
  const areas = hasAreas ? scope.areas : [];
  if (scope.teams.length === 0 && areas.length === 0) return null;
  return (
    <div className="pc-scope" role="group" aria-label={t("scope.label")} aria-describedby={`${id}-note`}>
      {scope.teams.length > 0 ? (
        <FilterSelect id={`${id}-team`} label={t("scope.team")} value={scope.filter.teamId} allLabel={t("scope.allTeams")} options={scope.teams.map((team) => ({ value: team.id, label: team.name }))} onChange={(teamId) => scope.set({ teamId })} />
      ) : null}
      {areas.length > 0 ? (
        <FilterSelect id={`${id}-area`} label={t("scope.area")} value={scope.filter.area} allLabel={t("scope.allAreas")} options={areas.map((area) => ({ value: area, label: area }))} onChange={(area) => scope.set({ area })} />
      ) : null}
      <p className="pc-caption" id={`${id}-note`}>{t("scope.note")}</p>
    </div>
  );
}
