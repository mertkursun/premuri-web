import { Check, Minus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../../hooks/facility/keys";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { issueResidentCode } from "../../../services/facility/wristbandTokens";
import type { Wristband } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { ConfirmDialog } from "../ConfirmDialog";
import { ResidentCell } from "../meds/MedsBits";

/**
 * Who has a wristband code, and the code's one write per row: make it, or replace it (asked first: the wristband the
 * resident wears stops working). The code itself is not read here; it is drawn only in the print view.
 */
export function WristbandTable({ rows }: { rows: Wristband[] }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [asked, setAsked] = useState<Wristband | null>(null);
  const none = <span className="pc-cell-muted">{t("common.none")}</span>;
  const columns: Column<Wristband>[] = [
    { id: "resident", header: t("facility.meds.orders.columns.resident"), isRowHeader: true, render: (row) => <ResidentCell name={row.birthYear ? `${row.displayName} · ${row.birthYear}` : row.displayName} place={row} /> },
    {
      id: "band",
      header: t("facility.meds.wristbands.columns.band"),
      render: (row) => (row.hasToken ? <span className="pc-meds__mark"><Check size={16} aria-hidden="true" />{t("facility.meds.wristbands.has")}</span> : <span className="pc-meds__mark pc-cell-muted"><Minus size={16} aria-hidden="true" />{t("facility.meds.wristbands.hasNot")}</span>),
    },
    { id: "issued", header: t("facility.meds.wristbands.columns.issued"), render: (row) => (row.issuedAt ? <span className="pc-num">{format.date(row.issuedAt)}</span> : none) },
    { id: "by", header: t("facility.meds.wristbands.columns.issuedBy"), render: (row) => row.issuedByName ?? none },
    {
      id: "code",
      header: t("facility.meds.wristbands.columns.code"),
      render: (row) => {
        const kind = row.hasToken ? "renew" : "make";
        return (
          <Button variant="outline" size="sm" aria-label={t(`facility.meds.wristbands.code.${kind}For`, { name: row.displayName })} onClick={() => setAsked(row)}>
            {t(`facility.meds.wristbands.code.${kind}`)}
          </Button>
        );
      },
    },
  ];
  const kind = asked?.hasToken ? "renew" : "make";
  return (
    <>
      <DataTable caption={t("facility.menu.wristbands")} columns={columns} rows={rows} rowKey={(row) => row.orgPatientId} />
      {asked ? (
        <ConfirmDialog
          title={t(`facility.meds.wristbands.code.${kind}Title`, { name: asked.displayName })}
          confirmLabel={t(`facility.meds.wristbands.code.${kind}Confirm`)}
          isDanger={asked.hasToken}
          refresh={[facilityKeys.wristbandsOf(orgId)]}
          onConfirm={() => issueResidentCode(asked.orgPatientId, asked.hasToken)}
          onClose={() => setAsked(null)}
        >
          <p>{t(`facility.meds.wristbands.code.${kind}Body`)}</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
