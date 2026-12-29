import { useTranslation } from "react-i18next";
import type { ShiftText } from "../../hooks/useShiftText";
import type { OrgShift } from "../../types/org";
import { TranslateNote } from "../ai/TranslateNote";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";

/** A shift whose caregiver account or patient group is gone: shown as it stands on record, with nothing to change. */
export function ShiftRecordDialog({ shift, text, onClose }: { shift: OrgShift; text: ShiftText; onClose: () => void }) {
  const { t } = useTranslation("console");
  const facts = [
    ["schedule.patient", text.patientOf(shift)],
    ["schedule.carer", text.caregiverOf(shift)],
    ["schedule.day", t("schedule.dayHours", { day: text.labels.long(text.dayOf(shift)), hours: text.hours(shift) })],
    ...(shift.note ? [["schedule.recordNote", shift.note]] : []),
  ] as [string, string][];
  return (
    <Dialog title={t("schedule.recordTitle")} onClose={onClose}>
      <p>{t("schedule.recordBody")}</p>
      <dl className="pc-facts">
        {facts.map(([key, value]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <TranslateNote source="shift" id={shift.id} text={shift.note} />
      <div className="pc-dialog__actions">
        <Button variant="outline" onClick={onClose}>{t("common.close")}</Button>
      </div>
    </Dialog>
  );
}
