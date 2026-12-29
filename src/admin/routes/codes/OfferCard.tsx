import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Table } from "../../components/Table";
import { day } from "../../format";
import type { CodeBatch, Offer } from "./model";

interface OfferCardProps {
  offer: Offer;
  downloaded: readonly string[];
  actions: ReactNode;
  onDownload: (batch: CodeBatch) => void;
}

/** One App Store offer with the codes already made for it. */
export function OfferCard({ offer, downloaded, actions, onDownload }: OfferCardProps) {
  const { t } = useTranslation();
  return (
    <div className="pc-form">
      <div className="pc-panel__bar">
        <div>
          <strong>{offer.name}</strong> <span className="pc-tag">{t(offer.isActive ? "codes.active" : "codes.passive")}</span>
          <span className="pc-cell-sub">
            {t(`codes.mode.${offer.mode}`)} · {t(`codes.duration.${offer.duration}`)} × {offer.periods} · {t("codes.total", { count: offer.totalCodes })}
          </span>
        </div>
        {actions}
      </div>
      {offer.custom.length > 0 ? (
        <Table caption={t("codes.customList")} rows={offer.custom} rowKey={(row) => row.id} columns={[
          { id: "code", label: t("codes.code"), cell: (row) => row.code },
          { id: "count", label: t("codes.count"), isNumber: true, cell: (row) => row.count },
          { id: "expiry", label: t("codes.expiry"), cell: (row) => day(row.expiresOn) },
          { id: "state", label: t("codes.state"), cell: (row) => t(row.isActive ? "codes.active" : "codes.passive") },
        ]} />
      ) : null}
      {offer.batches.length > 0 ? (
        <Table caption={t("codes.batchList")} rows={offer.batches} rowKey={(row) => row.id} columns={[
          { id: "created", label: t("codes.created"), cell: (row) => day(row.createdAt) },
          { id: "count", label: t("codes.count"), isNumber: true, cell: (row) => row.count },
          { id: "expiry", label: t("codes.expiry"), cell: (row) => day(row.expiresOn) },
          { id: "env", label: t("codes.environment"), cell: (row) => t(`codes.env.${row.environment}`) },
          {
            id: "file",
            label: t("codes.file"),
            cell: (row) => downloaded.includes(row.id)
              ? t("codes.downloaded")
              : <Button variant="outline" size="sm" onClick={() => onDownload(row)}>{t("codes.download.action")}</Button>,
          },
        ]} />
      ) : null}
    </div>
  );
}
