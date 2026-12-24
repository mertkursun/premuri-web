import { useTranslation } from "react-i18next";
import type { Formatter } from "../../lib/format";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import type { FamilySeat, StaffLink, StaffMember, StaffShift } from "../../types/org";
import { isStepInUse } from "../../lib/stepModel";
import type { StepStatus } from "../../types/step";
import { Avatar } from "../ui/Avatar";
import { DataTable, type Column } from "../ui/DataTable";
import { StepTag } from "./StepTag";

interface StaffTableProps {
  members: readonly StaffMember[];
  /** Undefined while loading or after a failed read: the cell stays a dash instead of a wrong zero. */
  links: readonly StaffLink[] | undefined;
  shifts: readonly StaffShift[] | undefined;
  familySeats: readonly FamilySeat[] | undefined;
  steps: readonly StepStatus[] | null | undefined;
  isOffboarded: boolean;
  labelOf: (member: StaffMember) => string;
  format: Formatter;
  now: Date;
}

export function StaffTable({ members, links, shifts, familySeats, steps, isOffboarded, labelOf, format, now }: StaffTableProps) {
  const { t } = useTranslation("console");
  const none = t("common.none");
  const familyOf = (member: StaffMember) => (familySeats ?? []).filter((seat) => seat.memberId === member.memberId).map((seat) => seat.patientName ?? t("staffDetail.group"));
  const base: Column<StaffMember>[] = [
    {
      id: "name",
      header: t("staff.col.name"),
      isRowHeader: true,
      render: (member) => (
        <span className="pc-person">
          <Avatar id={member.userId} name={labelOf(member)} />
          <span>
            <ConsoleLink className="pc-row-link" to={`${PATHS.staff}/${member.memberId}`}>{labelOf(member)}</ConsoleLink>
            {member.email && member.name ? <span className="pc-cell-sub pc-cell-clip" title={member.email}>{member.email}</span> : null}
            {familyOf(member).length > 0 ? <span className="pc-cell-sub pc-cell-wrap">{t("familySeats.row", { patients: familyOf(member).join(", ") })}</span> : null}
          </span>
        </span>
      ),
    },
    { id: "role", header: t("staff.col.role"), render: (member) => t(`roles.${member.role}`) },
  ];
  const active: Column<StaffMember>[] = [
    ...(isStepInUse(steps) ? [{ id: "step", header: t("step.title"), render: (member: StaffMember) => <StepTag status={steps.find((row) => row.memberId === member.memberId)} /> }] : []),
    { id: "groups", header: t("staff.col.groups"), render: (member) => <span className="pc-num">{links ? format.number(links.filter((link) => link.memberId === member.memberId).length) : none}</span> },
    { id: "week", header: t("staff.col.week"), render: (member) => <span className="pc-num">{shifts ? weekText(shifts.filter((shift) => shift.caregiverUserId === member.userId)) : none}</span> },
    { id: "visit", header: t("staff.col.visit"), render: (member) => <span className="pc-num">{member.lastVisitAt ? format.dayTime(member.lastVisitAt, now) : none}</span> },
  ];
  const left: Column<StaffMember>[] = [
    { id: "joined", header: t("staff.col.joined"), render: (member) => <span className="pc-num">{format.date(member.joinedAt)}</span> },
    { id: "left", header: t("staff.col.left"), render: (member) => <span className="pc-num">{member.offboardedAt ? format.date(member.offboardedAt) : none}</span> },
  ];
  const weekText = (own: readonly StaffShift[]): string => {
    if (own.length === 0) return none;
    const total = own.reduce((sum, shift) => sum + Date.parse(shift.endsAt) - Date.parse(shift.startsAt), 0);
    return t("staff.week", { count: own.length, duration: format.duration(total) });
  };
  return <DataTable caption={t(isOffboarded ? "staff.captionLeft" : "staff.captionActive")} columns={[...base, ...(isOffboarded ? left : active)]} rows={members} rowKey={(member) => member.memberId} />;
}
