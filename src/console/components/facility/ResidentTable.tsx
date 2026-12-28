import { Avatar } from "../ui/Avatar";
import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow";
import { useOrgScope } from "../../hooks/useOrgScope";
import { isReturnLate } from "../../lib/facility/gaps2";
import type { Resident } from "../../types/facility";
import { DataTable, type Column } from "../ui/DataTable";
import { Tag, type TagTone } from "../ui/Tag";
import { DoorPlate } from "./DoorPlate";

const STATUS_TONE: Partial<Record<Resident["status"], TagTone>> = { admitted: "success", pending_consent: "primary", in_hospital: "warning", missing: "danger" };

/** Residents in door-plate order: plate, name with birth year, unit, care level, where the person is, consent. */
interface ResidentTableProps { rows: readonly Resident[]; onOpen: (resident: Resident) => void; returns?: ReadonlyMap<string, string> }

export function ResidentTable({ rows, onOpen, returns }: ResidentTableProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const now = useNow();
  /* When a resident who is out is expected back; late (the server's two hours) in the warning colour. */
  const returnLine = (row: Resident) => {
    const at = returns?.get(row.orgPatientId);
    if (!at) return null;
    return <span className={isReturnLate(at, now) ? "pc-cell-sub pc-cell-warning pc-num" : "pc-cell-sub pc-num"}>{t(isReturnLate(at, now) ? "facility.residents.returnLate" : "facility.residents.returnAt", { time: format.dateTime(at) })}</span>;
  };
  const columns: Column<Resident>[] = [
    { id: "plate", header: t("facility.residents.columns.plate"), render: (row) => <DoorPlate room={row.roomName} bed={row.bedLabel} /> },
    {
      id: "name",
      header: t("facility.residents.columns.name"),
      isRowHeader: true,
      render: (row) => (
        <span className="pc-person">
          <Avatar id={row.orgPatientId} name={row.displayName} />
          <span>
            <button type="button" className="pc-row-link" onClick={() => onOpen(row)}>{row.displayName}</button>
            <span className={row.birthYear ? "pc-cell-sub pc-num" : "pc-cell-sub pc-cell-warning"}>{row.birthYear ? t("facility.residents.born", { year: row.birthYear }) : t("facility.residents.noBirthYear")}</span>
          </span>
        </span>
      ),
    },
    { id: "unit", header: t("facility.fields.unit"), render: (row) => row.unitName ?? t("common.none") },
    { id: "care", header: t("facility.fields.careLevel"), render: (row) => row.careLevel ?? <span className="pc-cell-muted">{t("common.none")}</span> },
    { id: "status", header: t("facility.residents.columns.status"), render: (row) => (<><Tag tone={STATUS_TONE[row.status] ?? "neutral"}>{t(`facility.status.${row.status}`)}</Tag>{returnLine(row)}</>) },
    { id: "consent", header: t("facility.residents.columns.consent"), render: (row) => <span className={row.consent === "granted" ? undefined : "pc-cell-muted"}>{t(`facility.consent.${row.consent}`)}</span> },
  ];
  return <DataTable caption={t("facility.menu.residents")} columns={columns} rows={rows} rowKey={(row) => row.orgPatientId} />;
}
