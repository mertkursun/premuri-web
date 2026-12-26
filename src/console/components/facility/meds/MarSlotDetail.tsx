import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { DERIVED_STATES } from "../../../lib/facility/mar";
import type { MarMedication, MarSlot } from "../../../types/facilityMeds";
import { StateMark } from "./MarMarks";

interface MarSlotDetailProps { medication: MarMedication | null; day: string | null; slot: MarSlot | null }

/** The record behind the chosen cell, in words. Announced politely when the choice changes; empty until a cell is chosen. */
export function MarSlotDetail({ medication, day, slot }: MarSlotDetailProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const rows: [label: string, value: string][] = !slot
    ? []
    : ([
        [t("facility.meds.mar.detail.reason"), slot.reasonCode ? t(`facility.meds.reason.${slot.reasonCode}`, { defaultValue: slot.reasonCode }) : null],
        [t("facility.meds.mar.detail.note"), slot.note],
        [t("facility.meds.mar.detail.recorded"), slot.recordedAt ? [slot.recordedByName ?? t("facility.meds.unknownPerson"), format.dateTime(slot.recordedAt)].join(" · ") : null],
        [t("facility.meds.mar.detail.witness"), slot.witnessStatus ? [t(`facility.meds.witness.${slot.witnessStatus}`), slot.witnessName].filter(Boolean).join(" · ") : null],
        [t("facility.meds.mar.detail.marks"), [slot.isPrompted ? t("facility.meds.mar.prompted") : null, slot.isFromQueue ? t("facility.meds.mar.fromQueue") : null, slot.isPlanned ? null : t("facility.meds.mar.unplanned"), slot.conflicts > 0 ? t("facility.meds.mar.conflictCount", { count: slot.conflicts }) : null].filter(Boolean).join(" · ") || null],
      ] as [string, string | null][]).filter((row): row is [string, string] => row[1] !== null);
  return (
    <div className="pc-mar__detail pc-noprint" role="status">
      {!slot || !medication || !day ? (
        <p className="pc-caption">{t("facility.meds.mar.detail.hint")}</p>
      ) : (
        <>
          <p className="pc-mar__detailhead">
            <StateMark state={slot.state} />
            <strong>{t(`facility.meds.mar.state.${slot.state}`)}</strong>
            <span className="pc-num">{medication.name} · {format.day(day)} {slot.doseTime}</span>
          </p>
          {DERIVED_STATES.includes(slot.state) ? <p className="pc-caption">{t("facility.meds.mar.derivedNote")}</p> : null}
          {rows.length > 0 ? (
            <dl className="pc-mar__facts">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </>
      )}
    </div>
  );
}
