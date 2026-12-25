import { useCallback, useMemo } from "react";
import { areaOptions, memberScope, patientScope, type ScopeFilter } from "../lib/scopeModel";
import { openTeams } from "../lib/teamModel";
import { goTo, useConsoleLocation } from "../routes/location";
import type { OrgTeam } from "../types/org";
import { usePatientAreas, useTeams } from "./orgQueries";
import { useOrgScope } from "./useOrgScope";

const NO_TEAMS: readonly OrgTeam[] = [];

export interface Scope {
  /** Teams that can be filtered on (not archived). Empty while loading and after a failed read: the list then shows no filter. */
  teams: readonly OrgTeam[];
  areas: readonly string[];
  filter: ScopeFilter;
  isFiltering: boolean;
  set: (next: Partial<ScopeFilter>) => void;
  matchesPatient: (orgPatientId: string) => boolean;
  matchesMember: (memberId: string) => boolean;
  /** "Bölge / birim" of a patient; null when it has none or the read is not there. */
  areaOf: (orgPatientId: string) => string | null;
  clear: () => void;
}

/** The team and area filter of a list, kept in the address (`?team=…&area=…`) beside whatever else the page keeps there. */
export function useScope(): Scope {
  const { orgId } = useOrgScope();
  const { path, query } = useConsoleLocation();
  const teamsRead = useTeams(orgId);
  const areasRead = usePatientAreas(orgId);
  const teams = useMemo(() => (teamsRead.data ? openTeams(teamsRead.data) : NO_TEAMS), [teamsRead.data]);
  const areaRows = areasRead.data;
  const teamId = query.get("team");
  const area = query.get("area");
  const search = query.toString();
  const set = useCallback(
    (next: Partial<ScopeFilter>) => {
      const params = new URLSearchParams(search);
      const write = (key: string, value: string | null | undefined) => {
        if (value === undefined) return;
        if (value) params.set(key, value);
        else params.delete(key);
      };
      write("team", next.teamId);
      write("area", next.area);
      const text = params.toString();
      goTo(text ? `${path}?${text}` : path, { replace: true });
    },
    [path, search],
  );
  return useMemo(() => {
    const filter = { teamId, area };
    const rows = areaRows ?? [];
    const areas = areaOptions(rows);
    return {
      teams, areas, filter, set,
      isFiltering: teams.some((team) => team.id === teamId) || (area !== null && areas.includes(area)),
      matchesPatient: patientScope(teams, rows, filter),
      matchesMember: memberScope(teams, filter),
      areaOf: (orgPatientId: string) => rows.find((row) => row.orgPatientId === orgPatientId)?.areaLabel ?? null,
      clear: () => set({ teamId: null, area: null }),
    };
  }, [teams, areaRows, teamId, area, set]);
}
