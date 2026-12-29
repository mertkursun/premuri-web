import { ExternalLink, Ticket } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { Table } from "../../components/Table";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { CreateCodeDialog } from "./CreateCodeDialog";
import { DownloadDialog } from "./DownloadDialog";
import { OfferCard } from "./OfferCard";
import type { Catalog, CodeBatch, Offer } from "./model";

type Open = { kind: "custom" | "batch"; offer: Offer } | { kind: "download"; batch: CodeBatch } | null;

const APP_STORE_CONNECT = "https://appstoreconnect.apple.com/apps";

function NoOffers() {
  const { t } = useTranslation();
  return (
    <section className="pc-card pc-empty pc-storecodes__empty">
      <span className="pc-empty__icon" aria-hidden="true"><Ticket size={24} /></span>
      <h2 className="pc-empty__title">{t("codes.empty")}</h2>
      <p className="pc-empty__body">{t("codes.emptyBody")}</p>
      <a className="pc-btn pc-btn--primary pc-btn--md" href={APP_STORE_CONNECT} target="_blank" rel="noreferrer">
        <ExternalLink size={16} aria-hidden="true" />{t("codes.openStore")}
      </a>
    </section>
  );
}

export function StoreCodesPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<Catalog>(call, "storecodes.list");
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return (
    <div className="pc-stack">
      <QueryBody query={query}>
        {({ isConfigured, products, downloaded }) => {
          if (!isConfigured) return <Notice tone="warning">{t("codes.notConfigured")}</Notice>;
          const offers = products.flatMap((product) => product.offers.map((offer) => ({ product, offer })));
          const without = products.filter((product) => product.offers.length === 0);
          return (
            <>
              {offers.length === 0 ? <NoOffers /> : <p className="pc-storecodes__lead">{t("codes.lead")}</p>}
              {offers.map(({ product, offer }) => (
                <OfferCard key={offer.id} product={product} offer={offer} downloaded={downloaded}
                  onCreate={(kind) => setOpen({ kind, offer })} onDownload={(batch) => setOpen({ kind: "download", batch })} />
              ))}
              {without.length > 0 ? (
                <Section title={t("codes.without.title")}>
                  <Table caption={t("codes.without.title")} rows={without} rowKey={(row) => row.id} columns={[
                    { id: "name", label: t("codes.product"), cell: (row) => row.name },
                    { id: "id", label: t("codes.without.id"), cell: (row) => <span className="pc-cell-muted">{row.productId}</span> },
                  ]} />
                </Section>
              ) : null}
            </>
          );
        }}
      </QueryBody>
      {open && open.kind !== "download" ? <CreateCodeDialog call={call} offer={open.offer} kind={open.kind} onClose={close} /> : null}
      {open?.kind === "download" ? <DownloadDialog call={call} batch={open.batch} onClose={close} /> : null}
    </div>
  );
}
