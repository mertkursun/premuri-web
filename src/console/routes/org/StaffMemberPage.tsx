import { ArrowLeft, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AssignmentHistory } from "../../components/staff/AssignmentHistory";
import { AssignmentList } from "../../components/staff/AssignmentList";
import { ConsoleStepReset } from "../../components/staff/ConsoleStepReset";
import { FamilySeats } from "../../components/staff/FamilySeats";
import { OffboardDialog } from "../../components/staff/OffboardDialog";
import { PanelPermissionsCard } from "../../components/staff/PanelPermissionsCard";
import { RoleSelect } from "../../components/staff/RoleSelect";
import { StepCard } from "../../components/staff/StepCard";
import { StaffActivity } from "../../components/staff/StaffActivity";
import { WorkPhoneCard } from "../../components/staff/WorkPhoneCard";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { useFacilityMode } from "../../hooks/facility/useFacilityMode";
import { useStaff } from "../../hooks/orgQueries";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { canOffboard } from "../../lib/staffModel";
import type { StaffMember } from "../../types/org";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";

/** `/console/staff/:memberId` (E36, owner and manager). */
export function StaffMemberPage({ memberId }: { memberId: string }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const staff = useStaff(orgId);
  const names = useStaffNames();
  const now = useNow();
  const { isOn: isFacility } = useFacilityMode();
  if (!staff.data) return staff.error ? <LoadError error={staff.error} onRetry={() => void staff.refetch()} /> : <LoadingState />;
  const member = staff.data.find((item) => item.memberId === memberId);
  const back = (
    <ConsoleLink className="pc-link" to={PATHS.staff}>
      <ArrowLeft size={16} aria-hidden="true" />
      {t("staffDetail.back")}
    </ConsoleLink>
  );
  if (!member) return <EmptyState icon={Users} title={t("staffDetail.notFound")} body={t("staffDetail.notFoundBody")} action={back} />;
  const name = names.label(member);
  return (
    <div className="pc-stack">
      {back}
      <header className="pc-person">
        <Avatar id={member.userId} name={name} />
        <div>
          <h2 className="pc-title">{name}</h2>
          <p className="pc-caption pc-num">
            {member.offboardedAt ? t("staffDetail.leftOn", { date: format.date(member.offboardedAt) }) : t("staffDetail.joinedOn", { date: format.date(member.joinedAt) })}
          </p>
        </div>
      </header>
      <div className="pc-grid">
        <section className="pc-card pc-block pc-col-4" aria-labelledby="role-title">
          <h2 className="pc-subtitle" id="role-title">{t("staffDetail.roleTitle")}</h2>
          <RoleSelect key={member.role} member={member} name={name} />
        </section>
        {isFacility && member.status === "active" && member.role !== "caregiver" ? <PanelPermissionsCard key={member.memberId} member={member} name={name} /> : null}
        <WorkPhoneCard member={member} name={name} />
        <AssignmentList member={member} name={name} />
        {member.status === "active" ? <StepCard member={member} name={name} /> : null}
        <ConsoleStepReset member={member} name={name} />
        <FamilySeats member={member} name={name} />
        <StaffActivity member={member} now={now} />
        <AssignmentHistory scope={{ memberId: member.memberId }} />
        {member.status === "active" ? <DangerZone member={member} name={name} /> : null}
      </div>
    </div>
  );
}

function DangerZone({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { role, userId } = useOrgScope();
  const [isOpen, setIsOpen] = useState(false);
  const isAllowed = canOffboard(role, member, userId);
  return (
    <section className="pc-card pc-block pc-col-12 pc-danger" aria-labelledby="danger-title">
      <h2 className="pc-subtitle" id="danger-title">{t("offboard.zone")}</h2>
      <p>{t(isAllowed ? "offboard.zoneBody" : member.userId === userId ? "offboard.self" : "offboard.ownerOnly")}</p>
      {isAllowed ? <Button variant="danger-outline" onClick={() => setIsOpen(true)}>{t("offboard.confirm")}</Button> : null}
      {isOpen ? <OffboardDialog member={member} name={name} onClose={() => setIsOpen(false)} /> : null}
    </section>
  );
}
