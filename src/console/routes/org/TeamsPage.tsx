import { Plus, UsersRound } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TeamDialogs, type OpenTeamDialog } from "../../components/teams/TeamDialogs";
import { TeamPanel } from "../../components/teams/TeamPanel";
import { TeamTable } from "../../components/teams/TeamTable";
import { Button } from "../../components/ui/Button";
import { DetailPanel } from "../../components/ui/DetailPanel";
import { Segment } from "../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState, OrgErrorNotice } from "../../components/ui/states";
import { usePatientAreas, usePatients, useTeamGap, useTeams } from "../../hooks/orgQueries";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { useTeamActions } from "../../hooks/useTeamActions";
import { canManageStaff } from "../../lib/staffModel";
import { byName, teamGap, type GapState } from "../../lib/teamModel";
import type { OrgTeam } from "../../types/org";
import { goTo, useConsoleLocation } from "../location";
import { PATHS, withQuery } from "../paths";

type Tab = "active" | "archived";

const hrefOf = (teamId: string | null): string => withQuery(PATHS.teams, { team: teamId });
const select = (teamId: string | null) => goTo(hrefOf(teamId), { replace: true });
const rowOf = (teamId: string | undefined): HTMLElement | null => (teamId ? document.querySelector<HTMLElement>(`[data-team="${CSS.escape(teamId)}"]`) : null);

/** `/console/teams` (gap plan G10). Owner and manager write; a coordinator reads who the teams of the filters are made of. */
export function TeamsPage() {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const { query } = useConsoleLocation();
  const canEdit = canManageStaff(role);
  const teams = useTeams(orgId);
  const patients = usePatients(orgId);
  const areas = usePatientAreas(orgId);
  const names = useStaffNames();
  const actions = useTeamActions(orgId);
  const restoring = useOrgAction();
  const [tab, setTab] = useState<Tab>("active");
  const [open, setOpen] = useState<OpenTeamDialog | null>(null);
  const selected = teams.data?.find((team) => team.id === query.get("team")) ?? null;
  const view: Tab = selected ? (selected.isArchived ? "archived" : "active") : tab;
  const isPreviewable = canEdit && selected !== null && !selected.isArchived && selected.memberIds.length > 0 && selected.patientIds.length > 0;
  const preview = useTeamGap(orgId, selected?.id ?? null, isPreviewable);

  if (!teams.data) return teams.error ? <LoadError error={teams.error} onRetry={() => void teams.refetch()} /> : <LoadingState />;
  const create = canEdit ? (
    <Button onClick={() => setOpen({ kind: "create" })}>
      <Plus size={16} aria-hidden="true" />
      {t("teams.create")}
    </Button>
  ) : undefined;
  const dialogs = open ? <TeamDialogs open={open} onClose={() => setOpen(null)} onCreated={select} /> : null;
  if (teams.data.length === 0) {
    return (
      <>
        <EmptyState icon={UsersRound} title={t("teams.emptyTitle")} body={t(canEdit ? "teams.emptyBody" : "teams.emptyBodyReader")} action={create} />
        {dialogs}
      </>
    );
  }

  const shown = teams.data.filter((team) => team.isArchived === (view === "archived")).sort(byName);
  const gap: GapState = !isPreviewable
    ? { kind: "none" }
    : preview.data && selected
      ? { kind: "ready", gap: teamGap(preview.data, selected.memberIds) }
      : preview.error?.code === "TEAM_TOO_LARGE"
        ? { kind: "tooLarge" }
        : preview.error
          ? { kind: "error", error: preview.error, onRetry: () => void preview.refetch() }
          : { kind: "loading" };
  const members = (selected?.memberIds ?? []).map((id) => ({ id, name: names.byMember(id) }));
  const teamPatients = (selected?.patientIds ?? []).map((id) => {
    const patient = patients.data?.find((row) => row.id === id);
    return { id, name: patient?.displayName ?? t("staffDetail.group"), groupId: patient?.groupId ?? null, areaLabel: areas.data?.find((row) => row.orgPatientId === id)?.areaLabel ?? null, isWaitingConsent: patient?.status === "pending_consent" };
  });
  const restore = (team: OrgTeam) => void restoring.run(() => actions.restore(team));

  return (
    <div className="pc-stack">
      <div className="pc-pagebar">
        <p className="pc-caption">{t("teams.note")}</p>
        {create}
      </div>
      {restoring.error ? <OrgErrorNotice error={restoring.error} /> : null}
      <div className="pc-split" data-open={selected !== null || undefined}>
        <section className="pc-card pc-panel" aria-label={t("menu.items.teams")}>
          <div className="pc-panel__bar">
            <Segment
              label={t("teams.segment")}
              value={view}
              options={[
                { value: "active", label: t("teams.active"), count: teams.data.filter((team) => !team.isArchived).length },
                { value: "archived", label: t("teams.archived"), count: teams.data.filter((team) => team.isArchived).length },
              ]}
              onChange={(next) => {
                setTab(next);
                select(null);
              }}
            />
          </div>
          {shown.length > 0 ? (
            <TeamTable teams={shown} selectedId={selected?.id ?? null} hrefOf={hrefOf} onSelect={select} isArchived={view === "archived"} onRestore={canEdit ? restore : undefined} />
          ) : (
            <EmptyState icon={UsersRound} title={t(view === "archived" ? "teams.noneArchived" : "teams.noneActive")} />
          )}
          {selected ? null : shown.length > 0 ? <p className="pc-panel__foot">{t("teams.pickOne")}</p> : null}
        </section>
        <DetailPanel isOpen={selected !== null} label={t("teams.detail")} onClose={() => select(null)} returnFocus={() => rowOf(selected?.id)}>
          {(close) =>
            selected ? (
              <TeamPanel
                key={selected.id}
                team={selected}
                members={members}
                patients={teamPatients}
                gap={gap}
                canEdit={canEdit}
                onApply={() => setOpen({ kind: "apply", team: selected })}
                onArchive={() => setOpen({ kind: "archive", team: selected })}
                onRestore={() => restore(selected)}
                onRename={() => setOpen({ kind: "rename", team: selected })}
                onEditMembers={() => setOpen({ kind: "members", team: selected })}
                onEditPatients={() => setOpen({ kind: "patients", team: selected })}
                onClose={close}
              />
            ) : null
          }
        </DetailPanel>
      </div>
      {dialogs}
    </div>
  );

}
