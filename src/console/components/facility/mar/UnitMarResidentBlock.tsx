import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { slotTimes } from "../../../lib/facility/gaps2";
import type { UnitMarResident, UnitMarSlot } from "../../../types/facilityGaps2";

/** One resident on the unit chart: medications × the dose times of the day. The block is never split over two sheets. */
export function UnitMarResidentBlock({ resident }: { resident: UnitMarResident }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const times = slotTimes(resident);
  const hasPrn = resident.medications.some((medication) => medication.prn.length > 0);
  const cell = (slot: UnitMarSlot | undefined) => {
    if (!slot) return null;
    const who = slot.state === "given" ? [slot.givenAt ? format.time(slot.givenAt) : null, slot.givenByName].filter(Boolean).join(" ") : "";
    return [t(`facility.meds.mar.state.${slot.state}`), who].filter(Boolean).join(" · ");
  };
  return (
    <section className="pc-report__block">
      <h3>
        {resident.displayName}
        <span className="pc-cell-sub">{[resident.roomName, resident.bedLabel, resident.status === "admitted" ? null : t(`facility.status.${resident.status}`)].filter(Boolean).join(" · ")}</span>
      </h3>
      {resident.medications.length === 0 ? (
        <p className="pc-caption">{t("facility.unitMar.noMedications")}</p>
      ) : (
        <table className="pc-report__table">
          <thead>
            <tr>
              <th scope="col">{t("facility.unitMar.medication")}</th>
              {times.map((time) => <th key={time} scope="col" className="pc-num">{time}</th>)}
              {hasPrn ? <th scope="col">{t("facility.unitMar.prn")}</th> : null}
            </tr>
          </thead>
          <tbody>
            {resident.medications.map((medication) => (
              <tr key={medication.medicationId}>
                <th scope="row">
                  {medication.name}
                  <span className="pc-cell-sub">{[medication.dosage, medication.isPrn ? t("facility.unitMar.prn") : null, medication.isControlled ? t("facility.unitMar.controlled") : null].filter(Boolean).join(" · ")}</span>
                </th>
                {times.map((time) => <td key={time}>{cell(medication.slots.find((slot) => slot.doseTime === time))}</td>)}
                {hasPrn ? <td className="pc-num">{medication.prn.map((dose) => [format.time(dose.givenAt), dose.givenByName].filter(Boolean).join(" ")).join(", ")}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
