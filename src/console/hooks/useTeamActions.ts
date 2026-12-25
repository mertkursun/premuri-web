import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { OrgResult } from "../services/orgSession";
import { archiveTeam, restoreTeam, saveTeam, setTeamMembers, setTeamPatients } from "../services/teams";
import type { OrgTeam } from "../types/org";
import { showFlash } from "./flash";
import { keys } from "./queryKeys";

/** The writes of the teams page. Each one refreshes the teams (and with them the previews of "apply the team") and confirms in one line. */
export function useTeamActions(orgId: string) {
  const { t } = useTranslation("console");
  const client = useQueryClient();
  const settle = useCallback(
    async <T,>(request: Promise<OrgResult<T>>, text: string): Promise<OrgResult<T>> => {
      const result = await request;
      if (!result.ok) return result;
      await client.invalidateQueries({ queryKey: keys.teams(orgId) });
      showFlash(text);
      return result;
    },
    [client, orgId],
  );
  return {
    save: (team: OrgTeam | null, name: string) => settle(saveTeam(orgId, team?.id ?? null, name), t(team ? "teams.flash.renamed" : "teams.flash.created", { name })),
    archive: (team: OrgTeam) => settle(archiveTeam(team.id), t("teams.flash.archived", { name: team.name })),
    restore: (team: OrgTeam) => settle(restoreTeam(team.id), t("teams.flash.restored", { name: team.name })),
    setMembers: (team: OrgTeam, ids: readonly string[]) => settle(setTeamMembers(team.id, ids), t("teams.flash.staff", { name: team.name })),
    setPatients: (team: OrgTeam, ids: readonly string[]) => settle(setTeamPatients(team.id, ids), t("teams.flash.patients", { name: team.name })),
  };
}
