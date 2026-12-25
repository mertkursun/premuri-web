import { useTranslation } from "react-i18next";
import { usePatientAreas, usePatients, useStaff } from "../../hooks/orgQueries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { useTeamActions } from "../../hooks/useTeamActions";
import type { OrgTeam } from "../../types/org";
import { TeamApplyDialog } from "./TeamApplyDialog";
import { TeamArchiveDialog } from "./TeamArchiveDialog";
import { TeamDialog } from "./TeamDialog";
import { TeamPickDialog } from "./TeamPickDialog";

export type OpenTeamDialog = { kind: "create" } | { kind: "rename" | "archive" | "members" | "patients" | "apply"; team: OrgTeam };

/** The dialog the teams page has open, wired to its write. */
export function TeamDialogs({ open, onClose, onCreated }: { open: OpenTeamDialog; onClose: () => void; onCreated: (teamId: string) => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const staff = useStaff(orgId);
  const patients = usePatients(orgId);
  const areas = usePatientAreas(orgId);
  const names = useStaffNames();
  const actions = useTeamActions(orgId);
  if (open.kind === "create") {
    return (
      <TeamDialog
        onClose={onClose}
        onSave={async (name) => {
          const result = await actions.save(null, name);
          if (result.ok) onCreated(result.data.teamId);
          return result;
        }}
      />
    );
  }
  const { team } = open;
  if (open.kind === "rename") return <TeamDialog team={team} onSave={(name) => actions.save(team, name)} onClose={onClose} />;
  if (open.kind === "archive") return <TeamArchiveDialog team={team} onArchive={() => actions.archive(team)} onClose={onClose} />;
  if (open.kind === "apply") return <TeamApplyDialog team={team} onClose={onClose} />;
  if (open.kind === "members") {
    const items = staff.data?.filter((member) => member.status === "active").map((member) => ({ id: member.memberId, title: names.label(member), meta: t(`roles.${member.role}`) })) ?? null;
    return (
      <TeamPickDialog
        title={t("teams.pick.staffTitle", { name: team.name })}
        label={t("bulk.staff.title")}
        searchLabel={t("bulk.staff.search")}
        emptyText={t("bulk.staff.empty")}
        items={items}
        readError={staff.error}
        onRetry={() => void staff.refetch()}
        initial={team.memberIds}
        onSave={(ids) => actions.setMembers(team, ids)}
        onClose={onClose}
      />
    );
  }
  const areaOf = (orgPatientId: string) => areas.data?.find((row) => row.orgPatientId === orgPatientId)?.areaLabel ?? null;
  const items =
    patients.data
      ?.filter((patient) => patient.status === "active" || patient.status === "pending_consent")
      .map((patient) => ({ id: patient.id, title: patient.displayName, meta: [areaOf(patient.id), patient.externalRef, patient.status === "pending_consent" ? t("manage.state.pending_consent") : null].filter(Boolean).join(" · ") || undefined })) ?? null;
  return (
    <TeamPickDialog
      title={t("teams.pick.patientsTitle", { name: team.name })}
      label={t("bulk.patients.title")}
      searchLabel={t("bulk.patients.search")}
      emptyText={t("teams.pick.noPatients")}
      items={items}
      readError={patients.error}
      onRetry={() => void patients.refetch()}
      initial={team.patientIds}
      onSave={(ids) => actions.setPatients(team, ids)}
      onClose={onClose}
    />
  );
}
