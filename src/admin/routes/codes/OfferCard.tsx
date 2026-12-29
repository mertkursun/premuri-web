import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Facts, Section } from "../../components/Facts";
import { Table, type Column } from "../../components/Table";
import { day } from "../../format";
import { offerPurpose, type CodeBatch, type CustomCode, type Offer, type OfferProduct } from "./model";

interface OfferCardProps {
  product: OfferProduct;
  offer: Offer;
  downloaded: readonly string[];
  onCreate: (kind: "custom" | "batch") => void;
  onDownload: (batch: CodeBatch) => void;
}

const amount = (value: number) => value.toLocaleString("tr-TR");

function State({ isActive }: { isActive: boolean }) {
  const { t } = useTranslation();
  return <span className={isActive ? "pc-tag pc-tag--success" : "pc-tag"}>{t(isActive ? "codes.active" : "codes.passive")}</span>;
}

/** One App Store offer: what the customer gets, then the codes already made for it. */
export function OfferCard({ product, offer, downloaded, onCreate, onDownload }: OfferCardProps) {
  const { t } = useTranslation();
  const purpose = offerPurpose(offer.name);
  const duration = t(`codes.duration.${offer.duration}`);
  const custom: Column<CustomCode>[] = [
    { id: "code", label: t("codes.code"), cell: (row) => <span className="pc-storecode">{row.code}</span> },
    { id: "state", label: t("codes.state"), cell: (row) => <State isActive={row.isActive} /> },
    { id: "expiry", label: t("codes.expiry"), cell: (row) => (row.expiresOn ? day(row.expiresOn) : t("codes.noExpiry")) },
    { id: "count", label: t("codes.count"), isNumber: true, cell: (row) => amount(row.count) },
  ];
  const batches: Column<CodeBatch>[] = [
    { id: "created", label: t("codes.created"), cell: (row) => day(row.createdAt) },
    { id: "env", label: t("codes.environment"), cell: (row) => t(`codes.env.${row.environment}`) },
    { id: "expiry", label: t("codes.expiry"), cell: (row) => day(row.expiresOn) },
    { id: "count", label: t("codes.count"), isNumber: true, cell: (row) => amount(row.count) },
    {
      id: "file",
      label: t("codes.file"),
      isNumber: true,
      cell: (row) => downloaded.includes(row.id)
        ? <span className="pc-cell-muted">{t("codes.downloaded")}</span>
        : <Button variant="outline" size="sm" onClick={() => onDownload(row)}>{t("codes.download.action")}</Button>,
    },
  ];
  const actions = offer.isActive ? (
    <div className="pc-storecodes__actions">
      <Button variant="outline" size="sm" onClick={() => onCreate("custom")}><Plus size={16} aria-hidden="true" />{t("codes.custom.action")}</Button>
      <Button variant="outline" size="sm" onClick={() => onCreate("batch")}><Plus size={16} aria-hidden="true" />{t("codes.batch.action")}</Button>
    </div>
  ) : undefined;
  return (
    <Section title={offer.name} action={actions}>
      {purpose ? <p className="pc-caption">{t(`codes.purpose.${purpose.kind}`, { order: purpose.order, product: product.name })} {t("codes.purpose.pool")}</p> : null}
      <Facts items={[
        [t("codes.product"), product.name],
        [t("codes.state"), <State key="state" isActive={offer.isActive} />],
        [t("codes.benefit"), `${offer.periods > 1 ? `${offer.periods} × ${duration}` : duration} · ${t(`codes.mode.${offer.mode}`)}`],
        [t("codes.totalLabel"), amount(offer.totalCodes)],
      ]} />
      {offer.custom.length > 0 ? (
        <>
          <h3 className="pc-storecodes__title">{t("codes.customList")}</h3>
          <Table caption={t("codes.customList")} rows={offer.custom} rowKey={(row) => row.id} columns={custom} />
        </>
      ) : null}
      {offer.batches.length > 0 ? (
        <>
          <h3 className="pc-storecodes__title">{t("codes.batchList")}</h3>
          <Table caption={t("codes.batchList")} rows={offer.batches} rowKey={(row) => row.id} columns={batches} />
        </>
      ) : null}
      {offer.custom.length + offer.batches.length === 0 ? <p className="pc-caption">{t("codes.none")}</p> : null}
    </Section>
  );
}
