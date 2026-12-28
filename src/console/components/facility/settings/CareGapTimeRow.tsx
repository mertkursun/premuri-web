import { CircleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CARE_GAP_HOURS } from "../../../services/facility/switches";
import { Button } from "../../ui/Button";

const isHourOk = (time: string): boolean => /^\d{2}:\d{2}$/.test(time) && time >= CARE_GAP_HOURS.min && time <= CARE_GAP_HOURS.max;

interface CareGapTimeRowProps {
  timeZone: string;
  /** The hour the facility has ("HH:MM"); the field starts with it. */
  savedTime: string;
  canEdit: boolean;
  isPending: boolean;
  onEdit: () => void;
  onSave: (time: string) => Promise<boolean>;
}

/** The hour of the evening check for unmarked care (CARE-HOME-API §13.7), in the row layout of the switch above it. */
export function CareGapTimeRow({ timeZone, savedTime, canEdit, isPending, onEdit, onSave }: CareGapTimeRowProps) {
  const { t } = useTranslation("console");
  const [time, setTime] = useState(savedTime);
  const [isTimeBad, setIsTimeBad] = useState(false);
  const save = () => {
    const isBad = !isHourOk(time);
    setIsTimeBad(isBad);
    if (!isBad && !isPending) void onSave(time);
  };
  return (
    <>
      <div className="pc-switchrow">
        <div>
          <label htmlFor="care-gap-time">{t("facility.g2b.switches.careGap.time")}</label>
          <p className="pc-caption" id="care-gap-time-hint">{t("facility.g2b.switches.careGap.timeHint", { ...CARE_GAP_HOURS, zone: timeZone })}</p>
        </div>
        <span className="pc-switchrow__end">
          <span className="pc-field__frame pc-g2b-time">
            <input
              id="care-gap-time"
              type="time"
              className="pc-field__input"
              value={time}
              min={CARE_GAP_HOURS.min}
              max={CARE_GAP_HOURS.max}
              disabled={!canEdit}
              aria-invalid={isTimeBad ? true : undefined}
              aria-describedby={isTimeBad ? "care-gap-time-hint care-gap-time-error" : "care-gap-time-hint"}
              onChange={(event) => {
                setTime(event.target.value);
                setIsTimeBad(false);
                onEdit();
              }}
            />
          </span>
          {canEdit ? <Button size="sm" variant="outline" disabled={isPending || time === savedTime} onClick={save}>{t("facility.g2b.switches.careGap.saveTime")}</Button> : null}
        </span>
      </div>
      {isTimeBad ? (
        <p className="pc-field__error" id="care-gap-time-error">
          <CircleAlert size={16} aria-hidden="true" />
          <span>{t("facility.familySummary.timeInvalid", CARE_GAP_HOURS)}</span>
        </p>
      ) : null}
    </>
  );
}
