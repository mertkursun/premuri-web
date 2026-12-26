import { BellRing, TriangleAlert } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { marRows } from "../../../lib/facility/mar";
import type { MarMedication, MarSlot } from "../../../types/facilityMeds";
import { Tag } from "../../ui/Tag";
import { StateMark } from "./MarMarks";

export interface SlotPick { medicationId: string; day: string; doseTime: string }
interface MarGridProps { medications: readonly MarMedication[]; days: readonly string[]; today: string; picked: SlotPick | null; onPick: (pick: SlotPick) => void }

const isPicked = (picked: SlotPick | null, medicationId: string, day: string, doseTime: string): boolean =>
  picked !== null && picked.medicationId === medicationId && picked.day === day && picked.doseTime === doseTime;

/**
 * Days across, times of day down, one block per medication. A cell is a button that names its state, day and time; the
 * record behind it is read under the chart. An empty cell means no dose was due at that time on that day.
 */
export function MarGrid({ medications, days, today, picked, onPick }: MarGridProps) {
  const { t, i18n } = useTranslation("console");
  const { format } = useOrgScope();
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: "short", timeZone: "UTC" });
  const label = (slot: MarSlot, day: string) =>
    [t(`facility.meds.mar.state.${slot.state}`), `${format.day(day)} ${slot.doseTime}`, slot.recordedByName, slot.conflicts > 0 ? t("facility.meds.mar.conflictMark") : null].filter(Boolean).join(", ");
  return (
    <div className="pc-mar__scroll" tabIndex={0} role="group" aria-label={t("facility.meds.mar.gridLabel")}>
      <table className="pc-mar__table">
        <caption className="visually-hidden">{t("facility.meds.mar.gridLabel")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("facility.meds.mar.time")}</th>
            {days.map((day) => (
              <th key={day} scope="col" data-today={day === today ? "" : undefined}>
                <span className="visually-hidden">{format.day(day)}</span>
                <span aria-hidden="true" className="pc-mar__day">{weekday.format(new Date(`${day}T00:00:00Z`))}<b className="pc-num">{Number(day.slice(8))}</b></span>
              </th>
            ))}
          </tr>
        </thead>
        {medications.map((medication) => (
          <tbody key={medication.medicationId}>
            <tr className="pc-mar__med">
              <th scope="rowgroup" colSpan={days.length + 1}>
                <span className="pc-cell-name">{medication.name}</span>
                {medication.dosage ? <span className="pc-num"> {medication.dosage}</span> : null}
                <span className="pc-meds__tags">
                  {medication.order ? <Tag>{t(`facility.meds.mode.${medication.order.adminMode}`)}</Tag> : <Tag tone="warning">{t("facility.meds.orders.missing")}</Tag>}
                  {medication.order && medication.order.status !== "active" ? <Tag tone="warning">{t(`facility.meds.orderStatus.${medication.order.status}`)}</Tag> : null}
                  {medication.order?.isControlled ? <Tag tone="danger">{t("facility.meds.tag.controlled")}</Tag> : null}
                  {medication.order && !medication.order.isVerified ? <Tag tone="warning">{t("facility.meds.orders.unverified")}</Tag> : null}
                  {medication.isArchived || medication.isDeleted ? <Tag>{t(medication.isDeleted ? "facility.meds.tag.deleted" : "facility.meds.tag.archived")}</Tag> : null}
                </span>
              </th>
            </tr>
            {marRows(medication).map((row) => (
              <tr key={row.doseTime}>
                <th scope="row" className="pc-num">{row.doseTime}</th>
                {days.map((day) => {
                  const slot = row.byDay.get(day);
                  return (
                    <td key={day} data-today={day === today ? "" : undefined}>
                      {slot ? (
                        <button type="button" className="pc-mar__cell" data-state={slot.state} data-unplanned={slot.isPlanned ? undefined : ""} aria-label={label(slot, day)} aria-pressed={isPicked(picked, medication.medicationId, day, row.doseTime)} onClick={() => onPick({ medicationId: medication.medicationId, day, doseTime: row.doseTime })}>
                          <StateMark state={slot.state} />
                          {slot.isPrompted || slot.conflicts > 0 ? (
                            <Fragment>
                              {slot.isPrompted ? <BellRing className="pc-mar__flag" size={10} aria-hidden="true" /> : null}
                              {slot.conflicts > 0 ? <TriangleAlert className="pc-mar__flag pc-mar__flag--end" size={10} aria-hidden="true" /> : null}
                            </Fragment>
                          ) : null}
                        </button>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
