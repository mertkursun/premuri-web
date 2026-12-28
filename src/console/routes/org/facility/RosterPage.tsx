import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../../components/facility/ConfirmDialog";
import { CopyWeekDialog } from "../../../components/facility/CopyWeekDialog";
import { FacilityFrame } from "../../../components/facility/FacilityFrame";
import { PickSelect } from "../../../components/facility/PickSelect";
import { RosterGrid, type RosterPerson } from "../../../components/facility/RosterGrid";
import { ShiftDialog } from "../../../components/facility/ShiftDialog";
import { TemplatesDialog } from "../../../components/facility/TemplatesDialog";
import { Button } from "../../../components/ui/Button";
import { EmptyState, LoadError, LoadingState } from "../../../components/ui/states";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOverview, useStructure, useTemplates, useTitles, useUnitServices, useUnitShifts, useUnitStaff } from "../../../hooks/facility/queries";
import { facilityHref, useFacility } from "../../../hooks/facility/useFacility";
import { useStaff } from "../../../hooks/orgQueries";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { useStaffNames } from "../../../hooks/useStaffNames";
import { bySortThenName } from "../../../lib/facility/bedMap";
import { mondayOf, readMonday, summarizeDays, weekDays } from "../../../lib/facility/roster";
import { addDays, startOfDay } from "../../../lib/format";
import { DraftView } from "../../../components/suggest/DraftView";
import { FacilityFooter } from "../../../components/suggest/FacilityFooter";
import { useSuggest } from "../../../hooks/useSuggest";
import { facilityNotes } from "../../../lib/suggest/dayNotes";
import { canManageStaff } from "../../../lib/staffModel";
import { cancelUnitShift } from "../../../services/facility/roster";
import type { Facility, UnitShift } from "../../../types/facility";
import { FACILITY_PATHS } from "../../facilityPaths";
import { goTo, useConsoleLocation } from "../../location";

type Open = { kind: "add"; person: RosterPerson; day: string } | { kind: "cancel"; shift: UnitShift; person: RosterPerson } | { kind: "copy" } | { kind: "templates" };

/** `/console/roster` (CH28): the week of a unit, person by person. */
export function RosterPage() {
  return <FacilityFrame>{(facility) => <Roster facility={facility} />}</FacilityFrame>;
}

function Roster({ facility }: { facility: Facility }) {
  const { t } = useTranslation("console");
  const { orgId, role, timeZone, format } = useOrgScope();
  const { facilities } = useFacility();
  const { query } = useConsoleLocation();
  const names = useStaffNames();
  const now = useNow();
  const monday = readMonday(query.get("week")) ?? mondayOf(now, timeZone);
  const days = weekDays(monday);
  const structure = useStructure(orgId, facility.id);
  const units = (structure.data?.units ?? []).filter((unit) => !unit.isArchived).sort(bySortThenName);
  const unit = units.find((item) => item.id === query.get("unit")) ?? units[0] ?? null;
  const staff = useStaff(orgId);
  const links = useUnitStaff(orgId);
  const titles = useTitles(orgId);
  const templates = useTemplates(orgId);
  const overview = useOverview(orgId, facility.id);
  /* The ratio limit of the unit; unreadable (a server without the column) = no ratio warning, the grid stays. */
  const services = useUnitServices(orgId);
  const shifts = useUnitShifts(orgId, unit?.id ?? null, monday, startOfDay(monday, timeZone).toISOString(), startOfDay(addDays(monday, 7), timeZone).toISOString());
  const [open, setOpen] = useState<Open | null>(null);
  const planUrl = facilityHref(FACILITY_PATHS.roster, facility, facilities, { unit: unit?.id ?? null, week: monday });
  const suggest = useSuggest({
    weekStart: monday, facilityId: facility.id, unitId: unit?.id ?? null, isPast: monday < mondayOf(now, timeZone), planUrl,
    draftUrl: facilityHref(FACILITY_PATHS.roster, facility, facilities, { unit: unit?.id ?? null, week: monday, view: "draft" }),
    onTemplates: canManageStaff(role) ? () => setOpen({ kind: "templates" }) : undefined,
  });
  const reads = [structure, staff, links, titles, templates, overview, ...(unit ? [shifts] : [])];
  const failed = reads.find((read) => read.error)?.error;
  if (!structure.data || !staff.data || !links.data || !titles.data || !templates.data || !overview.data || (unit && !shifts.data)) {
    return failed ? <LoadError error={failed} onRetry={() => void Promise.all(reads.map((read) => read.refetch()))} /> : <LoadingState />;
  }
  if (!unit) return <EmptyState icon={CalendarDays} title={t("facility.roster.emptyTitle")} body={t("facility.staff.emptyNoUnits")} />;
  const go = (next: { unit?: string; week?: string }) => goTo(facilityHref(FACILITY_PATHS.roster, facility, facilities, { unit: next.unit ?? unit.id, week: next.week ?? monday }), { replace: true });
  const titleOfMember = (memberId: string) => titles.data.find((item) => item.memberId === memberId)?.title ?? null;
  const assigned: RosterPerson[] = links.data.filter((link) => link.unitId === unit.id).flatMap((link) => {
    const member = staff.data.find((item) => item.memberId === link.memberId && item.status === "active");
    return member ? [{ userId: member.userId, memberId: member.memberId, name: names.label(member), title: titleOfMember(member.memberId) }] : [];
  });
  const week = shifts.data ?? [];
  /* Somebody who left the unit but still has a shift this week keeps the row (no new shift can be added). */
  const extra: RosterPerson[] = [...new Map(week.flatMap((shift) => (shift.userId && !assigned.some((person) => person.userId === shift.userId) ? [[shift.userId, shift] as const] : []))).values()].map((shift) => {
    const member = staff.data.find((item) => item.userId === shift.userId);
    return { userId: shift.userId ?? "", memberId: null, name: names.byUser(shift.userId, shift.nameOnRecord), title: member ? titleOfMember(member.memberId) : null };
  });
  const people = [...assigned, ...extra].sort((a, b) => a.name.localeCompare(b.name, "tr"));
  const present = overview.data.find((row) => row.unitId === unit.id)?.residentsPresent ?? 0;
  const limit = services.data?.find((item) => item.unitId === unit.id)?.ratioLimit ?? null;
  const summary = summarizeDays(days, week, present, (userId) => people.find((person) => person.userId === userId)?.title ?? null, timeZone, limit);
  const limitNote = limit === null ? (services.error ? t("facility.roster.limitUnread") : null) : t("facility.roster.limitNote", { limit });
  if (suggest.draft) {
    const residents = suggest.draft.plan.inputs.units.find((item) => item.id === unit.id)?.residents ?? 0;
    const titleOf = (userId: string) => people.find((person) => person.userId === userId)?.title ?? null;
    const footer = { days, unitId: unit.id, residents, limit, titleOf };
    return <DraftView {...suggest.draft} footer={(items, text) => <FacilityFooter {...footer} items={items} text={text} />} dayNotes={(items, text) => facilityNotes({ ...footer, items, text })} />;
  }

  return (
    <>
      <div className="pc-pagebar pc-rosterbar">
        <PickSelect id="roster-unit" label={t("facility.fields.unit")} value={unit.id} options={units.map((item) => ({ value: item.id, label: item.name }))} onChange={(id) => go({ unit: id })} />
        <div className="pc-weeknav" role="group" aria-label={t("facility.roster.week")}>
          <button type="button" className="pc-icon-btn" aria-label={t("facility.roster.previousWeek")} onClick={() => go({ week: addDays(monday, -7) })}><ChevronLeft size={18} aria-hidden="true" /></button>
          <span className="pc-num" aria-live="polite">{format.day(monday)} – {format.day(addDays(monday, 6))}</span>
          <button type="button" className="pc-icon-btn" aria-label={t("facility.roster.nextWeek")} onClick={() => go({ week: addDays(monday, 7) })}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="pc-filters">
          {canManageStaff(role) ? <Button variant="outline" size="sm" onClick={() => setOpen({ kind: "templates" })}>{t("facility.roster.templates")}</Button> : null}
          <Button variant="soft" size="sm" onClick={() => setOpen({ kind: "copy" })}>{t("facility.roster.copy")}</Button>
          {suggest.button}
        </div>
      </div>
      {people.length === 0 ? (
        <EmptyState icon={CalendarDays} title={t("facility.roster.noStaffTitle")} body={t("facility.roster.noStaffBody", { unit: unit.name })} />
      ) : (
        <section className="pc-card pc-panel" aria-label={t("facility.roster.caption", { unit: unit.name })}>
          <RosterGrid unitName={unit.name} days={days} people={people} shifts={week} templates={templates.data} summary={summary} timeZone={timeZone} isBusy={false} onAdd={(person, day) => setOpen({ kind: "add", person, day })} onCancel={(shift, person) => setOpen({ kind: "cancel", shift, person })} />
          <p className="pc-caption pc-roster__note">{t("facility.roster.ratioNote", { count: present })}{limitNote ? ` ${limitNote}` : ""}</p>
        </section>
      )}
      {open?.kind === "add" && open.person.memberId ? <ShiftDialog unitId={unit.id} unitName={unit.name} memberId={open.person.memberId} name={open.person.name} day={open.day} templates={templates.data.filter((template) => template.facilityId === facility.id)} timeZone={timeZone} onClose={() => setOpen(null)} /> : null}
      {open?.kind === "cancel" ? (
        <ConfirmDialog title={t("facility.roster.cancelTitle", { name: open.person.name })} confirmLabel={t("facility.roster.cancelConfirm")} isDanger refresh={[facilityKeys.shiftsOf(orgId)]} onConfirm={() => cancelUnitShift(open.shift.id)} onClose={() => setOpen(null)}>
          <p className="pc-num">{format.dateTime(open.shift.startsAt)} – {format.time(open.shift.endsAt)}</p>
        </ConfirmDialog>
      ) : null}
      {open?.kind === "copy" ? <CopyWeekDialog unitId={unit.id} unitName={unit.name} monday={monday} onClose={() => setOpen(null)} /> : null}
      {suggest.dialog}
      {open?.kind === "templates" ? <TemplatesDialog facilityId={facility.id} templates={templates.data.filter((template) => template.facilityId === facility.id)} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
