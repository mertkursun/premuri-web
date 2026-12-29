import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { day } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { isUrgent, type PrivacyRequest } from "./model";
import { CreateDialog, UpdateDialog } from "./PrivacyDialogs";

/** AP37: KVKK requests with their 30 day limit. */
export function PrivacyPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ requests: PrivacyRequest[] }>(call, "privacy.list", { status: null });
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<PrivacyRequest | null>(null);

  const left = (row: PrivacyRequest) =>
    row.daysLeft < 0 ? t("privacy.overdue", { count: -row.daysLeft }) : t("privacy.left", { count: row.daysLeft });
  const columns: Column<PrivacyRequest>[] = [
    {
      id: "who",
      label: t("privacy.requester"),
      cell: (row) => (
        <>
          {row.requesterEmail}
          <span className="pc-cell-sub">
            {row.userId ? (
              <Link className="pc-row-link" href={`/kullanicilar/${row.userId}`}>{t("privacy.account")}</Link>
            ) : (
              t("privacy.noAccount")
            )}
          </span>
        </>
      ),
    },
    {
      id: "kind",
      label: t("privacy.kindLabel"),
      cell: (row) => (
        <>
          {t(`privacy.kind.${row.kind}`)}
          <span className="pc-cell-sub">{t(`privacy.channel.${row.channel}`)}</span>
          {row.deletion ? (
            <span className="pc-cell-sub">{t("privacy.deletion", { status: t(`pending.status.${row.deletion.status}`) })}</span>
          ) : null}
        </>
      ),
    },
    { id: "received", label: t("privacy.received"), isNumber: true, cell: (row) => day(row.receivedOn) },
    {
      id: "due",
      label: t("privacy.due"),
      isNumber: true,
      cell: (row) => (
        <>
          {day(row.dueOn)}
          {isUrgent(row) ? <span className="pc-cell-sub"><span className="pc-tag">{left(row)}</span></span> : null}
        </>
      ),
    },
    {
      id: "status",
      label: t("privacy.statusLabel"),
      cell: (row) => (
        <>
          {t(`privacy.status.${row.status}`)}
          {row.note ? <span className="pc-cell-sub">{row.note}</span> : null}
        </>
      ),
    },
    {
      id: "edit",
      label: t("privacy.edit"),
      cell: (row) => (
        <Button variant="ghost" aria-label={t("privacy.editOf", { who: row.requesterEmail })} onClick={() => setEditing(row)}>
          {t("privacy.edit")}
        </Button>
      ),
    },
  ];

  return (
    <Section title={t("privacy.title")} action={<Button onClick={() => setIsAdding(true)}>{t("privacy.add")}</Button>}>
      <p>{t("privacy.lead")}</p>
      <QueryBody query={query}>
        {(data) =>
          data.requests.length === 0 ? (
            <Empty title={t("privacy.empty")} />
          ) : (
            <Table caption={t("privacy.title")} columns={columns} rows={data.requests} rowKey={(row) => row.id} />
          )
        }
      </QueryBody>
      {isAdding ? <CreateDialog call={call} onClose={() => setIsAdding(false)} /> : null}
      {editing ? <UpdateDialog call={call} request={editing} onClose={() => setEditing(null)} /> : null}
    </Section>
  );
}
