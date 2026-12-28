import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useVisitTaskMarks } from "../../hooks/useVisitTasks";
import { isMissingFunction } from "../../services/facility/call";
import type { OrgVisit } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";

/** What the carer marked in one visit: how many tasks were done, which were skipped and why, which were left unmarked. */
export function VisitTaskMarks({ visit, onClose }: { visit: OrgVisit; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const marks = useVisitTaskMarks(orgId, visit.id);
  const body = () => {
    if (!marks.data) {
      if (!marks.error) return <LoadingState />;
      return isMissingFunction(marks.error) ? <Notice tone="info" icon="clock">{t("visitTasks.unavailable")}</Notice> : <LoadError error={marks.error} onRetry={() => void marks.refetch()} />;
    }
    const { items, unmarked } = marks.data;
    if (items.length + unmarked.length === 0) return <p className="pc-caption">{t("visitTasks.noneInVisit")}</p>;
    return (
      <div className="pc-stack">
        <p><strong className="pc-num">{t("visitTasks.doneOf", { done: items.filter((item) => item.status === "done").length, total: items.length + unmarked.length })}</strong></p>
        <ul className="pc-g2-rows">
          {items.map((item) => (
            <li key={item.templateId}>
              <div>
                <p>{item.title}</p>
                {item.markedAt ? <p className="pc-caption pc-num">{format.time(item.markedAt)}</p> : null}
              </div>
              {item.status === "done" ? <Tag tone="success">{t("visitTasks.status.done")}</Tag> : <Tag tone="warning">{t("visitTasks.skipped", { reason: t(`visitTasks.reason.${item.skipReason ?? "other"}`) })}</Tag>}
            </li>
          ))}
          {unmarked.map((item) => (
            <li key={item.templateId} data-archived>
              <p>{item.title}</p>
              <Tag>{t("visitTasks.status.unmarked")}</Tag>
            </li>
          ))}
        </ul>
      </div>
    );
  };
  return (
    <Dialog title={t("visitTasks.marksTitle", { patient: visit.patientName ?? t("schedule.unknownPatient"), day: format.date(visit.checkInAt) })} onClose={onClose}>
      {body()}
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
      </div>
    </Dialog>
  );
}
