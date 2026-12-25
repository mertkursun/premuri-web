import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { GapState } from "../../lib/teamModel";
import { PATHS, withQuery } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { OrgTeam } from "../../types/org";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";

export interface TeamPerson { id: string; name: string }
export interface TeamPatient { id: string; name: string; groupId: string | null; areaLabel: string | null; isWaitingConsent: boolean }

interface TeamPanelProps {
  team: OrgTeam;
  members: readonly TeamPerson[];
  patients: readonly TeamPatient[];
  gap: GapState;
  /** Owner and manager. A coordinator reads the team and gets no button. */
  canEdit: boolean;
  onApply: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onRename: () => void;
  onEditMembers: () => void;
  onEditPatients: () => void;
  onClose: () => void;
}

/** One team: who is in it, which patients, and what "apply the team" would still write. */
export function TeamPanel({ team, members, patients, gap, canEdit, onApply, onArchive, onRestore, onRename, onEditMembers, onEditPatients, onClose }: TeamPanelProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const title = useRef<HTMLHeadingElement>(null);
  const [problem, setProblem] = useState<"members" | "patients" | null>(null);
  useEffect(() => title.current?.focus(), []);
  const canWrite = canEdit && !team.isArchived;
  const apply = () => {
    const missing = patients.length === 0 ? "patients" : members.length === 0 ? "members" : null;
    setProblem(missing);
    if (!missing) onApply();
  };
  return (
    <section className="pc-card pc-block pc-teampanel" aria-labelledby="team-title">
      <div className="pc-block__head">
        <h2 className="pc-title" id="team-title" tabIndex={-1} ref={title}>{team.name}</h2>
        <div className="pc-actions">
          {canWrite ? <Button variant="ghost" size="sm" onClick={onRename}>{t("teams.rename")}</Button> : null}
          {canWrite ? <Button variant="ghost" size="sm" onClick={onArchive}>{t("teams.archive")}</Button> : null}
          {canEdit && team.isArchived ? <Button variant="outline" size="sm" onClick={onRestore}>{t("teams.restore")}</Button> : null}
          <button type="button" className="pc-icon-btn pc-icon-btn--sm" aria-label={t("teams.closePanel")} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {team.isArchived ? <Notice tone="lock">{t("teams.archivedNote")}</Notice> : null}
      <GapNotice gap={gap} teamId={team.id} />
      <div className="pc-block__head">
        <h3 className="pc-subtitle pc-num">{t("teams.staffTitle", { count: members.length })}</h3>
        {canWrite ? <Button variant="soft" size="sm" onClick={onEditMembers}>{t("teams.editStaff")}</Button> : null}
      </div>
      {members.length === 0 ? <p className="pc-caption">{t("teams.noStaff")}</p> : null}
      {/* No empty list: a screen reader would announce "list, 0 items" after the sentence above. */}
      <ul className="pc-lines" hidden={members.length === 0}>
        {members.map((member) => {
          const own = gap.kind === "ready" ? gap.gap.byMember.get(member.id) : undefined;
          return (
            <li key={member.id}>
              <span className="pc-lines__grow">{member.name}</span>
              {own ? (
                <Tag tone={own.assigned >= own.total ? "success" : "warning"}>
                  <span className="pc-num" aria-hidden="true">{t("teams.memberGap", { assigned: format.number(own.assigned), total: format.number(own.total) })}</span>
                  <span className="pc-sr">{t("teams.memberGapLabel", { assigned: format.number(own.assigned), total: format.number(own.total) })}</span>
                </Tag>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="pc-block__head">
        <h3 className="pc-subtitle pc-num">{t("teams.patientsTitle", { count: patients.length })}</h3>
        {canWrite ? <Button variant="soft" size="sm" onClick={onEditPatients}>{t("teams.editPatients")}</Button> : null}
      </div>
      {patients.length === 0 ? <p className="pc-caption">{t("teams.noPatients")}</p> : null}
      <ul className="pc-lines" hidden={patients.length === 0}>
        {patients.map((patient) => (
          <li key={patient.id}>
            <span className="pc-lines__grow">
              {patient.groupId ? <ConsoleLink className="pc-row-link" to={`${PATHS.patients}/${patient.groupId}`}>{patient.name}</ConsoleLink> : patient.name}
              {patient.areaLabel ? <span className="pc-cell-sub">{patient.areaLabel}</span> : null}
            </span>
            {patient.isWaitingConsent ? <Tag tone="primary">{t("manage.state.pending_consent")}</Tag> : null}
          </li>
        ))}
      </ul>
      {canWrite ? (
        <>
          <div className="pc-block__head">
            <p className="pc-num">{t("teams.pairs", { members: format.number(members.length), patients: format.number(patients.length), pairs: format.number(members.length * patients.length) })}</p>
            <Button onClick={apply}>{t("teams.apply")}</Button>
          </div>
          <p className="pc-field__error" role="alert">{problem ? t(`teams.applyEmpty.${problem}`) : null}</p>
        </>
      ) : null}
    </section>
  );
}

/** The gap of the team as the server's preview tells it; a team too large to preview points at the bulk screen instead. */
function GapNotice({ gap, teamId }: { gap: GapState; teamId: string }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  if (gap.kind === "none") return null;
  if (gap.kind === "loading") return <LoadingState />;
  if (gap.kind === "error") return <LoadError error={gap.error} onRetry={gap.onRetry} />;
  if (gap.kind === "tooLarge") {
    return (
      <Notice tone="info" action={<ConsoleLink className="pc-link pc-link--strong" to={withQuery(PATHS.staffAssign, { team: teamId })}>{t("teams.openInBulk")}</ConsoleLink>}>
        {t("teams.tooLarge")}
      </Notice>
    );
  }
  const { missing, blocked } = gap.gap;
  return (
    <>
      {missing > 0 ? <Notice tone="info">{t("teams.gap", { count: missing, n: format.number(missing) })}</Notice> : <p><Tag tone="success">{t("teams.gapNone")}</Tag></p>}
      {blocked > 0 ? <p className="pc-caption pc-num">{t("teams.gapBlocked", { count: blocked, n: format.number(blocked) })}</p> : null}
    </>
  );
}
