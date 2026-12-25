import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { ConsoleLink } from "../../routes/Redirect";
import type { OrgTeam } from "../../types/org";
import { Button } from "../ui/Button";
import { DataTable, type Column } from "../ui/DataTable";

interface TeamTableProps {
  teams: readonly OrgTeam[];
  selectedId: string | null;
  /** The address that selects a team; rows are links, reached with Tab. */
  hrefOf: (teamId: string) => string;
  onSelect: (teamId: string) => void;
  isArchived: boolean;
  /** Archive tab, owner and manager: brings a team back as it was. */
  onRestore?: (team: OrgTeam) => void;
}

/** Teams with their sizes. A team has no kind (product decision 2026-12-25), so there is no such column. */
export function TeamTable({ teams, selectedId, hrefOf, onSelect, isArchived, onRestore }: TeamTableProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const columns: Column<OrgTeam>[] = [
    {
      id: "name",
      header: t("teams.col.name"),
      isRowHeader: true,
      render: (team) => (
        <ConsoleLink
          className="pc-row-link"
          to={hrefOf(team.id)}
          data-team={team.id}
          aria-current={team.id === selectedId ? "true" : undefined}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            onSelect(team.id);
          }}
        >
          {team.name}
        </ConsoleLink>
      ),
    },
    { id: "staff", header: t("teams.col.staff"), render: (team) => <span className="pc-num">{format.number(team.memberIds.length)}</span> },
    { id: "patients", header: t("teams.col.patients"), render: (team) => <span className="pc-num">{format.number(team.patientIds.length)}</span> },
    ...(isArchived && onRestore
      ? [{ id: "restore", header: t("teams.col.actions"), isHeaderHidden: true, render: (team: OrgTeam) => <Button variant="outline" size="sm" aria-label={t("teams.restoreLabel", { name: team.name })} onClick={() => onRestore(team)}>{t("teams.restore")}</Button> }]
      : []),
  ];
  return (
    <div className="pc-teams__table">
      <DataTable caption={t(isArchived ? "teams.captionArchived" : "teams.captionActive")} columns={columns} rows={teams} rowKey={(team) => team.id} />
    </div>
  );
}
