import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { CreateCodeDialog } from "./CreateCodeDialog";
import { DownloadDialog } from "./DownloadDialog";
import { OfferCard } from "./OfferCard";
import type { Catalog, CodeBatch, Offer } from "./model";

type Open = { kind: "custom" | "batch"; offer: Offer } | { kind: "download"; batch: CodeBatch } | null;

export function StoreCodesPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<Catalog>(call, "storecodes.list");
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return (
    <>
      <Notice tone="info">{t("codes.lead")}</Notice>
      <QueryBody query={query}>
        {({ isConfigured, products, downloaded }) => {
          if (!isConfigured) return <Notice tone="warning">{t("codes.notConfigured")}</Notice>;
          const withOffers = products.filter((product) => product.offers.length > 0);
          if (withOffers.length === 0) return <Empty title={t("codes.empty")} />;
          return withOffers.map((product) => (
            <section key={product.id} className="pc-card pc-panel" aria-label={product.name}>
              <h2>{product.name} <span className="pc-cell-sub">{product.productId}</span></h2>
              {product.offers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} downloaded={downloaded}
                  actions={offer.isActive ? (
                    <>
                      <Button variant="outline" size="sm" onClick={() => setOpen({ kind: "custom", offer })}>{t("codes.custom.title")}</Button>
                      <Button variant="outline" size="sm" onClick={() => setOpen({ kind: "batch", offer })}>{t("codes.batch.title")}</Button>
                    </>
                  ) : null}
                  onDownload={(batch) => setOpen({ kind: "download", batch })} />
              ))}
            </section>
          ));
        }}
      </QueryBody>
      {open && open.kind !== "download" ? <CreateCodeDialog call={call} offer={open.offer} kind={open.kind} onClose={close} /> : null}
      {open?.kind === "download" ? <DownloadDialog call={call} batch={open.batch} onClose={close} /> : null}
    </>
  );
}
