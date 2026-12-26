import { Ban, BellRing, Check, CircleDashed, Clock, DoorOpen, Hand, Minus, PackageX, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DERIVED_STATES } from "../../../lib/facility/mar";
import { SLOT_STATES, type SlotState } from "../../../types/facilityMeds";

/** One shape per state: the chart reads without colour, on screen and on paper. */
const STATE_ICON: Record<SlotState, LucideIcon> = { given: Check, not_available: PackageX, postponed: Clock, withheld: Hand, absent: DoorOpen, declined: Ban, not_expected: Minus, missed: X, pending: CircleDashed };

export function StateMark({ state, size = 16 }: { state: SlotState; size?: number }) {
  const Icon = STATE_ICON[state];
  return <Icon className="pc-mar__icon" data-state={state} size={size} aria-hidden="true" />;
}

/** What every mark of the chart means, and which two states are worked out and not recorded. */
export function MarLegend() {
  const { t } = useTranslation("console");
  return (
    <div className="pc-mar__legend">
      <h3 className="pc-meds__subtitle">{t("facility.meds.mar.legend")}</h3>
      <ul>
        {SLOT_STATES.map((state) => (
          <li key={state}>
            <StateMark state={state} />
            {t(`facility.meds.mar.state.${state}`)}
            {DERIVED_STATES.includes(state) ? <span aria-hidden="true">*</span> : null}
          </li>
        ))}
        <li><BellRing className="pc-mar__icon" size={14} aria-hidden="true" />{t("facility.meds.mar.prompted")}</li>
        <li><TriangleAlert className="pc-mar__icon" size={14} aria-hidden="true" />{t("facility.meds.mar.conflictMark")}</li>
        <li><span className="pc-mar__swatch" aria-hidden="true" />{t("facility.meds.mar.unplanned")}</li>
      </ul>
      <p className="pc-caption">* {t("facility.meds.mar.derivedNote")}</p>
    </div>
  );
}
