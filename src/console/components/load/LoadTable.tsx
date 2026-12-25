import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { hoursOf, isMarked, type LoadCell, type LoadSort } from "../../lib/loadModel";
import type { SortState } from "../../lib/overviewModel";
import { ConsoleLink } from "../../routes/Redirect";
import type { LoadRow } from "../../types/load";
import { DataTable, type Column } from "../ui/DataTable";
import { LoadLevelTag } from "./LoadLevelTag";

interface LoadTableProps {
  rows: readonly LoadRow[];
  nameOf: (row: LoadRow) => string;
  selectedId: string | null;
  hrefOf: (memberId: string) => string;
  onOpen: (memberId: string) => void;
  sort: SortState<LoadSort> | null;
  onSort: (id: LoadSort) => void;
}

/** One row per person in the order given. A value that set the level is bold and says so to a screen reader too. */
export function LoadTable({ rows, nameOf, selectedId, hrefOf, onOpen, sort, onSort }: LoadTableProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const hours = (minutes: number | null): string => (minutes === null ? t("load.none") : t("load.hours", { value: format.number(hoursOf(minutes)) }));
  const cell = (row: LoadRow, id: LoadCell, text: string): ReactNode =>
    isMarked(row, id) ? (
      <span className="pc-num">
        <strong>{text}</strong>
        <span className="pc-sr"> {t("load.aboveThreshold")}</span>
      </span>
    ) : (
      <span className="pc-num">{text}</span>
    );
  const columns: Column<LoadRow, LoadSort>[] = [
    {
      id: "name",
      header: t("load.col.name"),
      isRowHeader: true,
      render: (row) => (
        <ConsoleLink
          className="pc-row-link"
          to={hrefOf(row.memberId)}
          data-member={row.memberId}
          aria-current={row.memberId === selectedId ? "true" : undefined}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            onOpen(row.memberId);
          }}
        >
          {nameOf(row)}
        </ConsoleLink>
      ),
    },
    {
      id: "level",
      header: t("load.col.level"),
      sortId: "level",
      render: (row) => (
        <span className="pc-load__level">
          <LoadLevelTag level={row.level} isUnavailable={row.isUnavailable} absence={row.absence} />
          {row.levelReasons.length > 0 ? <span className="pc-caption">{row.levelReasons.map((reason) => t(`load.reason.${reason}`)).join(", ")}</span> : null}
        </span>
      ),
    },
    { id: "patients", header: t("load.col.patients"), sortId: "patients", render: (row) => cell(row, "patients", format.number(row.assignedGroups)) },
    { id: "shift", header: t("load.col.shift"), sortId: "shift", render: (row) => cell(row, "shift", hours(row.shiftMinutes)) },
    { id: "night", header: t("load.col.night"), render: (row) => cell(row, "night", hours(row.nightMinutes)) },
    { id: "weekend", header: t("load.col.weekend"), render: (row) => <span className="pc-num">{hours(row.weekendMinutes)}</span> },
    { id: "visits", header: t("load.col.visits"), render: (row) => <span className="pc-num">{t("load.visits", { done: format.number(row.visitsCompleted), missed: format.number(row.visitsMissed) })}</span> },
    { id: "doses", header: t("load.col.doses"), render: (row) => <span className="pc-num">{format.number(row.doseRecords)}</span> },
    { id: "alerts", header: t("load.col.alerts"), render: (row) => <span className="pc-num">{format.number(row.openAlerts)}</span> },
    { id: "rest", header: t("load.col.rest"), render: (row) => cell(row, "rest", row.shortestRestHours === null ? t("load.none") : t("load.hours", { value: format.number(row.shortestRestHours) })) },
  ];
  return (
    <div className="pc-load__table">
      <DataTable caption={t("load.caption")} columns={columns} rows={rows} rowKey={(row) => row.memberId} sort={sort} onSort={onSort} />
    </div>
  );
}
