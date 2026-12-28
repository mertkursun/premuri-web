import { Flag, Plus, TriangleAlert, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { cellShifts, type DaySummary } from "../../lib/facility/roster";
import { localDay, personSlot } from "../../lib/format";
import type { ClinicalTitle, ShiftTemplate, UnitShift } from "../../types/facility";

export interface RosterPerson { userId: string; memberId: string | null; name: string; title: ClinicalTitle | null }
interface RosterGridProps {
  unitName: string;
  days: readonly string[];
  people: readonly RosterPerson[];
  shifts: readonly UnitShift[];
  templates: readonly ShiftTemplate[];
  summary: readonly DaySummary[];
  timeZone: string;
  isBusy: boolean;
  onAdd: (person: RosterPerson, day: string) => void;
  onCancel: (shift: UnitShift, person: RosterPerson) => void;
}

/**
 * Unit × week (CH28): a row per person, a column per day, and two summary rows (residents per planned person, health
 * staff). Adding goes through a button in the cell: the keyboard path and the pointer path are the same.
 */
export function RosterGrid({ unitName, days, people, shifts, templates, summary, timeZone, isBusy, onAdd, onCancel }: RosterGridProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  /* Today's column is tinted; the day is the organisation's, like the days of the grid. */
  const today = localDay(useNow(), timeZone);
  const todayMark = (day: string) => (day === today ? "" : undefined);
  const dayLabel = (day: string) => `${format.weekday(day)} ${Number(day.slice(8))}`;
  const nameOf = (shift: UnitShift) => templates.find((template) => template.id === shift.templateId)?.name ?? null;
  return (
    <div className="pc-table-scroll">
      <table className="pc-table pc-roster">
        <caption className="pc-sr">{t("facility.roster.caption", { unit: unitName })}</caption>
        <thead>
          <tr>
            <th scope="col">{t("facility.staff.columns.person")}</th>
            {days.map((day) => (
              <th key={day} scope="col" className="pc-num" data-today={todayMark(day)}>{dayLabel(day)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <tr key={person.userId}>
              <th scope="row">
                <span className="pc-cell-name">{person.name}</span>
                <span className="pc-cell-sub">{t(person.title ? `facility.title.${person.title}` : "facility.title.none")}</span>
              </th>
              {days.map((day) => (
                <td key={day} className="pc-roster__cell" data-today={todayMark(day)}>
                  <div className="pc-roster__stack">
                    {cellShifts(shifts, person.userId, day, timeZone).map((shift) => (
                      <span key={shift.id} className="pc-roster__shift pc-num" data-slot={personSlot(person.userId)}>
                        <span className="pc-roster__what">
                          {shift.isLead ? <Flag size={12} aria-label={t("facility.roster.lead")} /> : null}
                          {nameOf(shift) ? <span>{nameOf(shift)} </span> : null}
                          <span className="pc-roster__time">{format.time(shift.startsAt)}–{format.time(shift.endsAt)}</span>
                        </span>
                        <button type="button" className="pc-roster__cancel" disabled={isBusy} aria-label={t("facility.roster.cancelOf", { name: person.name, day: format.day(day), time: format.time(shift.startsAt) })} onClick={() => onCancel(shift, person)}>
                          <X size={14} aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                    {person.memberId ? (
                      <button type="button" className="pc-roster__add" disabled={isBusy} aria-label={t("facility.roster.addOf", { name: person.name, day: format.day(day) })} onClick={() => onAdd(person, day)}>
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t("facility.roster.ratio")}</th>
            {summary.map((day) => (
              <td key={day.day} className="pc-num">
                {day.ratio === null ? <span className="pc-cell-warning pc-roster__flag"><TriangleAlert size={14} aria-hidden="true" /><span>{t("facility.roster.nobody")}</span></span> : t("facility.roster.ratioValue", { ratio: format.number(day.ratio), staff: day.staff })}
                {day.overRatio ? <p className="pc-cell-warning pc-roster__flag"><TriangleAlert size={14} aria-hidden="true" /><span>{t("facility.roster.overRatio", { count: day.overRatio.staff, ratio: format.number(day.overRatio.ratio), limit: day.overRatio.limit })}</span></p> : null}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t("facility.roster.health")}</th>
            {summary.map((day) => (
              <td key={day.day}>
                {day.hasHealthStaff ? t("facility.roster.healthYes") : <span className="pc-cell-warning pc-roster__flag"><TriangleAlert size={14} aria-hidden="true" /><span>{t("facility.roster.healthNo")}</span></span>}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
