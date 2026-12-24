import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { usePatients, useStaffLinks } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { unassignStaff } from "../../services/staff";
import type { StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { LoadError, OrgErrorNotice, SkeletonRows } from "../ui/states";
import { AssignDialog } from "./AssignDialog";

interface Target { groupId: string; patient: string }

/** The groups a member works in, with assign and remove. */
export function AssignmentList({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const links = useStaffLinks(orgId);
  const patients = usePatients(orgId);
  const [isAssigning, setIsAssigning] = useState(false);
  const [removing, setRemoving] = useState<Target | null>(null);
  const own = (links.data ?? []).filter((link) => link.memberId === member.memberId);
  const patientOf = (groupId: string) => patients.data?.find((patient) => patient.groupId === groupId)?.displayName ?? t("staffDetail.group");
  const isActive = member.status === "active";
  return (
    <section className="pc-card pc-block pc-col-8" aria-labelledby="assignments-title">
      <div className="pc-block__head">
        <h2 className="pc-subtitle" id="assignments-title">{t("staffDetail.assignments")}</h2>
        {isActive ? <Button variant="soft" size="sm" onClick={() => setIsAssigning(true)}>{t("staffDetail.assign")}</Button> : null}
      </div>
      {links.error && !links.data ? <LoadError error={links.error} onRetry={() => void links.refetch()} /> : null}
      {!links.data && !links.error ? <SkeletonRows rows={3} /> : null}
      {links.data && own.length === 0 ? <p className="pc-caption">{t("staffDetail.noAssignments")}</p> : null}
      <ul className="pc-lines">
        {own.map((link) => {
          const patient = patientOf(link.groupId);
          return (
            <li key={link.groupId}>
              <ConsoleLink className="pc-row-link" to={`${PATHS.patients}/${link.groupId}`}>{patient}</ConsoleLink>
              <span>{t(`groupRole.${link.role}`)}</span>
              <span className="pc-num pc-lines__grow">{link.joinedAt ? t("staffDetail.since", { date: format.date(link.joinedAt) }) : null}</span>
              <Button variant="ghost" size="sm" aria-label={t("staffDetail.removeLabel", { patient })} onClick={() => setRemoving({ groupId: link.groupId, patient })}>{t("staffDetail.remove")}</Button>
            </li>
          );
        })}
      </ul>
      {isAssigning ? <AssignDialog memberId={member.memberId} name={name} assigned={new Set(own.map((link) => link.groupId))} onClose={() => setIsAssigning(false)} /> : null}
      {removing ? <RemoveDialog member={member} name={name} target={removing} onClose={() => setRemoving(null)} /> : null}
    </section>
  );
}

function RemoveDialog({ member, name, target, onClose }: { member: StaffMember; name: string; target: Target; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const { run, isPending, error } = useOrgAction();
  const confirm = async () => {
    const result = await run(() => unassignStaff(target.groupId, member.memberId), [keys.staffLinks(orgId), keys.groupDetail(orgId, target.groupId), [...keys.org(orgId), "shifts"]]);
    if (!result.ok) return;
    showFlash(t("staffDetail.removed", { name, patient: target.patient }));
    onClose();
  };
  return (
    <Dialog title={t("staffDetail.removeTitle", { name, patient: target.patient })} onClose={onClose} isLocked={isPending}>
      <p>{t("staffDetail.removeBody")}</p>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="danger" isLoading={isPending} onClick={() => void confirm()}>{t("staffDetail.removeConfirm")}</Button>
      </div>
    </Dialog>
  );
}
