import { Clock, Shield, TriangleAlert, type LucideIcon } from "lucide-react";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePatients } from "../../../hooks/orgQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { useStaffNames } from "../../../hooks/useStaffNames";
import { skipKind, type SkipKind } from "../../../lib/bulkAssignModel";
import type { BulkSkip } from "../../../types/org";
import type { Column } from "../../ui/DataTable";
import { Tag, type TagTone } from "../../ui/Tag";

/** One pair the server left alone: who, at which patient, why, and what can be done about it. */
export interface SkipRow { key: string; member: string; patient: string; kind: SkipKind; reason: string; help: string }

const LOOK: Record<SkipKind, { tone: TagTone; icon: LucideIcon | null }> = {
  ORG_CONSENT_REQUIRED: { tone: "primary", icon: Shield },
  PLAN_LIMIT_CAREGIVERS: { tone: "warning", icon: TriangleAlert },
  ORG_MEMBER_IN_GROUP: { tone: "neutral", icon: null },
  ORG_BUSY: { tone: "neutral", icon: Clock },
  OTHER: { tone: "neutral", icon: null },
};

/** Turns skipped pairs into table rows. A code this console does not know gets the generic "could not be assigned" line. */
export function useSkipRows(): (skipped: readonly BulkSkip[]) => SkipRow[] {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const names = useStaffNames();
  const patients = usePatients(orgId).data;
  return useCallback(
    (skipped) =>
      skipped.map((skip) => {
        const kind = skipKind(skip.code);
        const hasNumbers = kind === "PLAN_LIMIT_CAREGIVERS" && skip.limit !== null && skip.current !== null;
        return {
          kind,
          key: `${skip.memberId}:${skip.groupId}`,
          member: names.byMember(skip.memberId),
          patient: patients?.find((patient) => patient.groupId === skip.groupId)?.displayName ?? t("staffDetail.group"),
          reason: t(`bulk.reason.${kind}.label`),
          help: hasNumbers ? t("bulk.reason.PLAN_LIMIT_CAREGIVERS.helpCounted", { current: skip.current, limit: skip.limit }) : t(`bulk.reason.${kind}.help`),
        };
      }),
    [names, patients, t],
  );
}

export function useSkipColumns(): Column<SkipRow>[] {
  const { t } = useTranslation("console");
  return useMemo(
    () => [
      { id: "member", header: t("bulk.col.member"), isRowHeader: true, render: (row: SkipRow) => row.member },
      { id: "patient", header: t("bulk.col.patient"), render: (row: SkipRow) => row.patient },
      {
        id: "reason",
        header: t("bulk.col.reason"),
        render: (row: SkipRow) => {
          const { tone, icon: Icon } = LOOK[row.kind];
          return (
            <Tag tone={tone}>
              {Icon ? <Icon size={14} aria-hidden="true" /> : null}
              {row.reason}
            </Tag>
          );
        },
      },
      { id: "help", header: t("bulk.col.help"), render: (row: SkipRow) => <span className="pc-cell-wrap">{row.help}</span> },
    ],
    [t],
  );
}
