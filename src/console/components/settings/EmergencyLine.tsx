import { PhoneCall, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeams } from "../../hooks/orgQueries";
import { useEmergencyLines } from "../../hooks/useContacts";
import { useOrgScope } from "../../hooks/useOrgScope";
import type { EmergencyLine } from "../../types/org";
import { Button } from "../ui/Button";
import { DataTable, type Column } from "../ui/DataTable";
import { EmptyState, LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";
import { EmergencyLineDialog } from "./EmergencyLineDialog";
import { SettingsCard } from "./SettingsCard";

type Open = { line: EmergencyLine | null } | null;

/**
 * Settings › the organization's emergency line (gap plan G29, design §14.6). Owner and manager add, change and close
 * a line; a coordinator reads. A line is never deleted: it is closed.
 */
export function EmergencyLineSection() {
  const { t } = useTranslation("console");
  const { orgId, role, format } = useOrgScope();
  const lines = useEmergencyLines(orgId);
  const teams = useTeams(orgId);
  const [open, setOpen] = useState<Open>(null);
  const canWrite = role === "owner" || role === "manager";
  const teamName = (teamId: string) => teams.data?.find((team) => team.id === teamId)?.name ?? t("lines.teamUnknown");
  const add = canWrite ? (
    <Button variant="soft" onClick={() => setOpen({ line: null })}>
      <Plus size={16} aria-hidden="true" />
      {t("lines.add")}
    </Button>
  ) : null;
  const columns: Column<EmergencyLine>[] = [
    { id: "label", header: t("lines.col.label"), isRowHeader: true, render: (line) => line.label },
    { id: "phone", header: t("lines.col.phone"), render: (line) => <span className="pc-num">{line.phone}</span> },
    { id: "scope", header: t("lines.col.scope"), render: (line) => (line.teamId ? t("lines.scopeTeam", { name: teamName(line.teamId) }) : t("lines.scopeAll")) },
    { id: "groups", header: t("lines.col.groups"), render: (line) => <span className="pc-num">{format.number(line.groupCount)}</span> },
    { id: "state", header: t("lines.col.state"), render: (line) => <Tag tone={line.isActive ? "success" : "neutral"}>{t(line.isActive ? "lines.open" : "lines.closed")}</Tag> },
    ...(canWrite
      ? [{
          id: "edit", header: t("lines.col.actions"), isHeaderHidden: true,
          render: (line: EmergencyLine) => <Button variant="outline" size="sm" aria-label={t("lines.editLabel", { label: line.label })} onClick={() => setOpen({ line })}>{t("lines.edit")}</Button>,
        }]
      : []),
  ];
  return (
    <SettingsCard id="settings-lines" title={t("settings.lines.title")} lead={t("lines.lead")}>
      {lines.data ? (
        lines.data.length === 0 ? (
          <EmptyState icon={PhoneCall} title={t("lines.emptyTitle")} body={t(canWrite ? "lines.emptyBody" : "lines.emptyBodyRead")} action={add ?? undefined} />
        ) : (
          <>
            {add ? <div className="pc-actions">{add}</div> : null}
            <DataTable caption={t("lines.caption")} columns={columns} rows={lines.data} rowKey={(line) => line.lineId} />
            <p className="pc-caption pc-measure">{t("lines.rule")}</p>
          </>
        )
      ) : lines.error ? (
        <LoadError error={lines.error} onRetry={() => void lines.refetch()} />
      ) : (
        <LoadingState />
      )}
      {open ? <EmergencyLineDialog line={open.line} teams={teams.data ?? []} onClose={() => setOpen(null)} /> : null}
    </SettingsCard>
  );
}
