import { TimerOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOpenDuty } from "../../hooks/facility/queries";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { dutyLengthMs, isOverrun } from "../../lib/facility/duty";
import type { Unit } from "../../types/facility";
import { Avatar } from "../ui/Avatar";
import { Tag } from "../ui/Tag";
import { LoadError, LoadingState } from "../ui/states";

/** Who is on duty now, by unit: the open duty sessions of this facility's units. */
export function DutyNowList({ units }: { units: readonly Unit[] }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const names = useStaffNames();
  const now = useNow();
  const open = useOpenDuty(orgId);
  const sessions = open.data?.filter((session) => units.some((unit) => unit.id === session.unitId)) ?? [];
  return (
    <section className="pc-card pc-dutynow" aria-labelledby="pc-dutynow-title">
      <h2 id="pc-dutynow-title" className="pc-subtitle">{t("facility.board.dutyTitle")}</h2>
      {!open.data ? (
        open.error ? <LoadError error={open.error} onRetry={() => void open.refetch()} /> : <LoadingState />
      ) : sessions.length === 0 ? (
        <p className="pc-caption">{t("facility.board.dutyEmpty")}</p>
      ) : (
        <ul className="pc-dutynow__list">
          {sessions.map((session) => {
            const name = names.byUser(session.userId, session.nameOnRecord);
            return (
              <li key={session.id} className="pc-person">
                <Avatar id={session.userId ?? session.id} name={name} />
                <span>
                  <span className="pc-cell-name">{name}</span>
                  <span className="pc-cell-sub pc-num">
                    {units.find((unit) => unit.id === session.unitId)?.name} · {t("facility.board.since", { time: format.time(session.startedAt), length: format.duration(dutyLengthMs(session, now)) })}
                  </span>
                  {isOverrun(session, now) ? <Tag tone="warning"><TimerOff size={14} aria-hidden="true" />{t("facility.duty.overrun")}</Tag> : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
