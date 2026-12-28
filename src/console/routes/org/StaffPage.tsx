import { UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ImportEntry } from "../../components/import/ImportEntry";
import { BulkInviteDialog } from "../../components/staff/BulkInviteDialog";
import { FamilyNotice } from "../../components/staff/FamilyNotice";
import { PendingInvites } from "../../components/staff/PendingInvites";
import { SeatMeter } from "../../components/staff/SeatMeter";
import { StepWaiting } from "../../components/staff/StepWaiting";
import { StaffTable } from "../../components/staff/StaffTable";
import { Button } from "../../components/ui/Button";
import { ScopeBar } from "../../components/ui/ScopeBar";
import { SearchField } from "../../components/ui/SearchField";
import { Segment } from "../../components/ui/Segment";
import { EmptyState, LoadError, LoadingState } from "../../components/ui/states";
import { useFamilySeats, useInvites, useSeatUsage, useStaff, useStaffLinks, useWeekShifts } from "../../hooks/orgQueries";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useScope } from "../../hooks/useScope";
import { useStepStatus } from "../../hooks/useStepStatus";
import { useStaffNames } from "../../hooks/useStaffNames";
import { matches } from "../../lib/format";
import { usedSeats } from "../../lib/staffModel";
import { PATHS } from "../paths";
import { ConsoleLink } from "../Redirect";

type Tab = "active" | "invites" | "offboarded";

/** `/console/staff` (E35, owner and manager). */
export function StaffPage() {
  const { t } = useTranslation("console");
  const { orgId, timeZone, format } = useOrgScope();
  const [tab, setTab] = useState<Tab>("active");
  const [query, setQuery] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  const staff = useStaff(orgId);
  const invites = useInvites(orgId);
  const seats = useSeatUsage(orgId);
  const links = useStaffLinks(orgId);
  const shifts = useWeekShifts(orgId, timeZone);
  const familySeats = useFamilySeats(orgId);
  const steps = useStepStatus(orgId);
  const names = useStaffNames();
  const now = useNow();
  const scope = useScope();
  const isScoped = tab === "active" && scope.isFiltering;
  const read = tab === "invites" ? invites : staff;
  const used = seats.data?.used ?? usedSeats(staff.data ?? []);
  const limit = seats.data?.limit ?? null;
  const count = (status: "active" | "offboarded") => staff.data?.filter((member) => member.status === status).length;

  const body = () => {
    if (!read.data) return read.error ? <LoadError error={read.error} onRetry={() => void read.refetch()} /> : <LoadingState />;
    if (tab === "invites") return <PendingInvites invites={(invites.data ?? []).filter((invite) => matches(query, invite.email))} format={format} now={now} />;
    const members = (staff.data ?? []).filter((member) => member.status === tab && (!isScoped || scope.matchesMember(member.memberId)) && (matches(query, names.label(member)) || matches(query, member.email ?? "")));
    if (members.length > 0) return <StaffTable members={members} links={links.data} shifts={shifts.data} familySeats={familySeats.data} steps={steps.data} isOffboarded={tab === "offboarded"} labelOf={names.label} format={format} now={now} />;
    if (isScoped && !query.trim()) return <EmptyState icon={Users} title={t("scope.noMatch")} action={<button type="button" className="pc-link" onClick={scope.clear}>{t("scope.clear")}</button>} />;
    if (query.trim()) return <EmptyState icon={Users} title={t("staff.noMatch", { query: query.trim() })} action={<button type="button" className="pc-link" onClick={() => setQuery("")}>{t("org.clearSearch")}</button>} />;
    return <EmptyState icon={Users} title={t(tab === "active" ? "staff.empty" : "staff.emptyLeft")} body={tab === "active" ? t("staff.emptyBody") : undefined} />;
  };

  return (
    <div className="pc-stack">
      <StepWaiting />
      <div className="pc-pagebar">
        {staff.data ? <SeatMeter used={used} limit={limit} /> : <span />}
        <div className="pc-actions">
          <ImportEntry kind="staff" />
          <ConsoleLink className="pc-btn pc-btn--outline pc-btn--md" to={PATHS.staffAssign}>{t("menu.items.staffAssign")}</ConsoleLink>
          <Button onClick={() => setIsInviting(true)}>
            <UserPlus size={16} aria-hidden="true" />
            {t("staff.invite")}
          </Button>
        </div>
      </div>
      {tab === "invites" || !staff.data ? null : <FamilyNotice seats={familySeats} members={staff.data.filter((member) => member.status === tab)} />}
      <section className="pc-card pc-panel" aria-label={t("menu.items.staff")}>
        <div className="pc-panel__bar">
          <Segment
            label={t("staff.segment")}
            value={tab}
            options={[
              { value: "active", label: t("staff.active"), count: count("active") },
              { value: "invites", label: t("staff.invites"), count: invites.data?.length },
              { value: "offboarded", label: t("staff.offboarded"), count: count("offboarded") },
            ]}
            onChange={setTab}
          />
          <SearchField id="staff-search" label={t(tab === "invites" ? "staff.searchEmail" : "staff.search")} value={query} onChange={setQuery} />
          {tab === "active" ? <ScopeBar id="staff-scope" scope={scope} hasAreas={false} /> : null}
        </div>
        {body()}
      </section>
      {isInviting ? <BulkInviteDialog orgId={orgId} pending={(invites.data ?? []).map((invite) => invite.email.toLowerCase())} isFull={limit !== null && used >= limit} onClose={() => setIsInviting(false)} /> : null}
    </div>
  );
}
