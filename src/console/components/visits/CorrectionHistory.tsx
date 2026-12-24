import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { keys } from "../../hooks/queryKeys";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchCorrections } from "../../services/visits";
import type { OrgVisit, VisitCorrection } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { LoadError, SkeletonRows } from "../ui/states";

const SKELETON = 2;

/** Who corrected a visit, when, why, and what stood there before. */
export function CorrectionHistory({ visit, onClose }: { visit: OrgVisit; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const names = useStaffNames();
  const history = useQuery<VisitCorrection[], OrgError>({ queryKey: keys.corrections(orgId, visit.id), queryFn: () => orThrow(fetchCorrections(visit.id)) });
  const before = (item: VisitCorrection) => t("visits.before", { from: item.oldIn ? format.dateTime(item.oldIn) : t("common.none"), to: item.oldOut ? format.dateTime(item.oldOut) : t("common.none") });
  return (
    <Dialog title={t("visits.historyTitle")} onClose={onClose}>
      {history.data ? (
        history.data.length > 0 ? (
          <ol className="pc-lines">
            {history.data.map((item) => (
              <li key={item.id}>
                <div className="pc-stack-tight">
                  <strong>{names.byUser(item.correctedBy)}</strong>
                  <span className="pc-caption pc-num">{format.dateTime(item.correctedAt)}</span>
                  <p>{item.reason}</p>
                  <p className="pc-caption pc-num">{before(item)}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p>{t("visits.noHistory")}</p>
        )
      ) : history.error ? (
        <LoadError error={history.error} onRetry={() => void history.refetch()} />
      ) : (
        <SkeletonRows rows={SKELETON} />
      )}
      <div className="pc-dialog__actions">
        <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
      </div>
    </Dialog>
  );
}
