import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CopyOutcome } from "../../hooks/useCopyWeek";
import type { ShiftText } from "../../hooks/useShiftText";
import { addDays } from "../../lib/format";
import { findOverlap, WEEK_DAYS } from "../../lib/schedule/week";
import type { OrgError } from "../../services/errors";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";

const LAST = WEEK_DAYS - 1;

interface CopyWeekDialogProps { monday: string; count: number; text: ShiftText; isPending: boolean; error: OrgError | null; onConfirm: () => void; onClose: () => void }

export function CopyWeekDialog({ monday, count, text, isPending, error, onConfirm, onClose }: CopyWeekDialogProps) {
  const { t } = useTranslation("console");
  const next = addDays(monday, WEEK_DAYS);
  return (
    <Dialog title={t("schedule.copyTitle")} onClose={onClose} isLocked={isPending}>
      <p>{t("schedule.copyBody", { count, from: text.labels.range(monday, addDays(monday, LAST)), to: text.labels.range(next, addDays(next, LAST)) })}</p>
      <p className="pc-caption">{t("schedule.copyRule")}</p>
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
        <Button isLoading={isPending} onClick={onConfirm}>{t("schedule.copy")}</Button>
      </div>
    </Dialog>
  );
}

/** What the copy did: the counts, and each skipped shift with its reason. */
export function CopyResult({ outcome, text, onDismiss }: { outcome: CopyOutcome; text: ShiftText; onDismiss: () => void }) {
  const { t } = useTranslation("console");
  const [isOpen, setIsOpen] = useState(false);
  const { skipped, added, known } = outcome;
  const reasonOf = (item: CopyOutcome["skipped"][number]): string => {
    const other = item.reason === "overlap" ? findOverlap({ ...item.input, caregiverUserId: item.shift.caregiverUserId ?? "" }, known) : null;
    return other ? t("schedule.skip.overlapWith", { patient: text.patientOf(other), hours: text.hours(other) }) : t(`schedule.skip.${item.reason}`);
  };
  return (
    <div className="pc-stack">
      <Notice
        tone="info"
        icon={skipped.length > 0 ? "clock" : "success"}
        action={
          <>
            {skipped.length > 0 ? <Button variant="outline" size="sm" aria-expanded={isOpen} aria-controls="copy-skipped" onClick={() => setIsOpen(!isOpen)}>{t(isOpen ? "schedule.hideSkipped" : "schedule.showSkipped")}</Button> : null}
            <Button variant="ghost" size="sm" onClick={onDismiss}>{t("common.close")}</Button>
          </>
        }
      >
        {[t("schedule.copyAdded", { count: added }), skipped.length > 0 ? t("schedule.copySkipped", { count: skipped.length }) : null].filter(Boolean).join(" ")}
      </Notice>
      {isOpen && skipped.length > 0 ? (
        <section className="pc-card pc-block" id="copy-skipped" aria-label={t("schedule.skippedTitle")}>
          <ul className="pc-lines">
            {skipped.map((item) => (
              <li key={item.shift.id}>
                <strong>{text.caregiverOf(item.shift)}</strong>
                <span className="pc-num">{t("schedule.dayHours", { day: text.labels.long(text.dayOf(item.input)), hours: text.hours(item.input) })}</span>
                <span>{text.patientOf(item.shift)}</span>
                <span className="pc-lines__grow pc-cell-muted">{reasonOf(item)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
