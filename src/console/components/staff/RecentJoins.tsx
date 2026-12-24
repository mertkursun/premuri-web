import type { UseQueryResult } from "@tanstack/react-query";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canManageStaff } from "../../lib/staffModel";
import type { OrgError } from "../../services/errors";
import type { RecentJoin } from "../../types/step";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { SkeletonRows } from "../ui/states";
import { Tag } from "../ui/Tag";
import type { PersonRemoval } from "./RemovePersonDialog";

/** `message` tells what was just done here: the page behind the dialog, with its messages, is out of reach. */
interface RecentJoinsProps { joins: UseQueryResult<RecentJoin[], OrgError>; name: string; message: string; titleRef: Ref<HTMLHeadingElement>; onRemove: (removal: PersonRemoval) => void }

/** Who came into the carer's groups as family since a week before the reset: only a human can tell whether they belong there. */
export function RecentJoins({ joins, name, message, titleRef, onRemove }: RecentJoinsProps) {
  const { t } = useTranslation("console");
  const { role, format } = useOrgScope();
  const now = useNow();
  const canManage = canManageStaff(role);
  const rows = joins.data ?? [];
  const isKnown = joins.data !== undefined && !joins.error;
  return (
    <section className="pc-joins" aria-labelledby="joins-title">
      <h3 className="pc-joins__title" id="joins-title" ref={titleRef} tabIndex={-1}>{t("step.joins.title")}</h3>
      <p className="pc-sr" role="status">{isKnown && rows.length > 0 ? t("step.joins.count", { count: rows.length }) : ""}</p>
      <p className="pc-joins__done" role="status">{message}</p>
      {joins.isPending ? <SkeletonRows rows={2} /> : null}
      {joins.error ? (
        <Notice tone="error" action={<Button variant="outline" size="sm" isLoading={joins.isFetching} onClick={() => void joins.refetch()}>{t("common.retry")}</Button>}>{t("step.joins.unread")}</Notice>
      ) : null}
      {isKnown && rows.length === 0 ? <p>{t("step.joins.none")}</p> : null}
      {rows.length > 0 ? (
        <ul className="pc-lines" aria-labelledby="joins-title">
          {rows.map((join) => {
            const person = join.personName ?? t("step.joins.unnamed");
            const patient = join.patientName ?? t("step.joins.unnamedPatient");
            return (
              <li key={join.seatId}>
                <span className="pc-lines__grow">
                  <strong>{person}</strong>
                  <span className="pc-cell-sub pc-num">{t("step.joins.line", { role: t(`groupRole.${join.role}`), patient, time: format.dayTime(join.joinedAt, now) })}</span>
                </span>
                <Tag tone={join.isInvitedByThisPerson === false ? "neutral" : "warning"}>
                  {join.isInvitedByThisPerson === null ? t("step.joins.invitedUnknown") : join.isInvitedByThisPerson ? t("step.joins.invitedByThis", { name }) : t("step.joins.invitedByOther")}
                </Tag>
                {canManage && join.canRemove ? <Button variant="ghost" size="sm" aria-label={t("step.joins.removeLabel", { person, patient })} onClick={() => onRemove({ join, person, patient })}>{t("step.joins.remove")}</Button> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {rows.some((join) => join.isInvitedByThisPerson === null) ? <p>{t("step.joins.unknownNote", { name })}</p> : null}
      {rows.length > 0 ? <p>{t("step.joins.unfamiliar")}{canManage ? null : ` ${t("step.joins.managerOnly")}`}</p> : null}
      <p className="pc-caption">{t("step.joins.limits")}</p>
    </section>
  );
}
