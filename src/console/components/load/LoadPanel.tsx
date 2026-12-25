import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { hoursOf } from "../../lib/loadModel";
import type { OrgError } from "../../services/errors";
import type { LoadRow } from "../../types/load";
import { Button } from "../ui/Button";
import { OrgErrorNotice } from "../ui/states";
import { LoadLevelTag } from "./LoadLevelTag";

interface LoadPanelProps {
  row: LoadRow;
  name: string;
  hasShifts: boolean;
  isClearing: boolean;
  error: OrgError | null;
  onMarkAway: () => void;
  onClearAway: () => void;
  onClose: () => void;
}

/** The numbers of one row with their labels, and the "away" mark. */
export function LoadPanel({ row, name, hasShifts, isClearing, error, onMarkAway, onClearAway, onClose }: LoadPanelProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const hours = (minutes: number | null): string => (minutes === null ? t("load.none") : t("load.hours", { value: format.number(hoursOf(minutes)) }));
  const count = (value: number | null): string => (value === null ? t("load.none") : format.number(value));
  const facts: [string, ReactNode][] = [
    [t("load.col.patients"), format.number(row.assignedGroups)],
    [t("load.col.shift"), hours(row.shiftMinutes)],
    [t("load.fact.peakWeek"), hours(row.peakWeekMinutes)],
    [t("load.col.night"), hours(row.nightMinutes)],
    [t("load.col.weekend"), hours(row.weekendMinutes)],
    [t("load.fact.streak"), row.longestStreakDays === null ? t("load.none") : t("load.days", { count: row.longestStreakDays })],
    [t("load.fact.rest"), row.shortestRestHours === null ? t("load.none") : t("load.hours", { value: format.number(row.shortestRestHours) })],
    [t("load.fact.visitsDone"), count(row.visitsCompleted)],
    [t("load.fact.visitsMissed"), count(row.visitsMissed)],
    [t("load.fact.visitsAutoClosed"), count(row.visitsAutoClosed)],
    [t("load.col.doses"), count(row.doseRecords)],
    [t("load.col.alerts"), count(row.openAlerts)],
  ];
  return (
    <section className="pc-card pc-block pc-loadpanel" aria-labelledby="load-member-title">
      <div className="pc-block__head">
        <h2 className="pc-title" id="load-member-title" tabIndex={-1} ref={title}>{name}</h2>
        <button type="button" className="pc-icon-btn pc-icon-btn--sm" aria-label={t("load.closePanel")} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="pc-load__level">
        <LoadLevelTag level={row.level} isUnavailable={row.isUnavailable} absence={row.absence} />
        {row.levelReasons.length > 0 ? <span className="pc-caption">{t("load.reasonsLead", { reasons: row.levelReasons.map((reason) => t(`load.reason.${reason}`)).join(", ") })}</span> : null}
      </div>
      {hasShifts ? null : <p className="pc-caption">{t("load.noShifts")}</p>}
      <dl className="pc-facts pc-num">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {row.absence ? (
        <p className="pc-caption pc-num">{t(row.isUnavailable ? "load.absence.current" : "load.absence.next", { from: format.day(row.absence.startsOn), to: format.day(row.absence.endsOn) })}</p>
      ) : null}
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-actions">
        {row.absence ? (
          <Button variant="outline" isLoading={isClearing} onClick={onClearAway}>{t("load.absence.clear")}</Button>
        ) : (
          <Button variant="outline" onClick={onMarkAway}>{t("load.absence.mark")}</Button>
        )}
      </div>
    </section>
  );
}
