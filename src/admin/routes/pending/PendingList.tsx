import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { errorKey } from "../../errors";
import { dash, dateTime, shortId } from "../../format";
import type { AdminCall } from "../../services/call";
import { CodeConfirm } from "./CodeConfirm";
import { useAdminAction, useAdminQuery } from "../../services/useAdmin";

export interface PendingRow {
  id: string;
  kind: "account_delete" | "email_change";
  userId: string;
  fullName: string | null;
  newEmail: string | null;
  reason: string;
  status: string;
  errorCode: string | null;
  executeAfter: string;
  notifiedAt: string | null;
  confirmedAt?: string | null;
  isAwaitingCode?: boolean;
}

/** Waiting and past actions; a waiting one is cancelled with one click. `userId` narrows to one account. */
export function PendingList({ call, userId }: { call: AdminCall; userId?: string }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ rows: PendingRow[] }>(call, "pending.list", userId ? { userId } : {});
  const action = useAdminAction(call);
  const columns: Column<PendingRow>[] = [
    {
      id: "kind",
      label: t("pending.col.kind"),
      cell: (row) => (
        <>
          {t(`pending.kind.${row.kind}`)}
          {row.newEmail ? <span className="pc-cell-sub">{row.newEmail}</span> : null}
        </>
      ),
    },
    {
      id: "account",
      label: t("pending.col.account"),
      cell: (row) => <Link className="pc-row-link" href={`/kullanicilar/${row.userId}`}>{row.fullName ?? shortId(row.userId)}</Link>,
    },
    {
      id: "status",
      label: t("pending.col.status"),
      cell: (row) => (
        <>
          <span className="pc-tag">{t(`pending.status.${row.status}`)}</span>
          {row.isAwaitingCode ? (
            <CodeConfirm id={row.id} isBusy={action.isPending}
              onConfirm={(code) => action.mutate({ action: "pending.confirm_email", input: { id: row.id, code } })} />
          ) : row.kind === "email_change" && row.status === "scheduled" ? (
            <span className="pc-cell-sub">{t(row.confirmedAt ? "pending.code.confirmed" : "pending.code.notSent")}</span>
          ) : null}
          {row.errorCode ? (
            <span className="pc-cell-sub">{t([`pending.note.${row.errorCode}`, `error.code.${row.errorCode}`], row.errorCode)}</span>
          ) : null}
        </>
      ),
    },
    { id: "after", label: t("pending.col.after"), isNumber: true, cell: (row) => dateTime(row.executeAfter) },
    { id: "notified", label: t("pending.col.notified"), cell: (row) => (row.notifiedAt ? dateTime(row.notifiedAt) : t("pending.notSent")) },
    { id: "reason", label: t("pending.col.reason"), cell: (row) => row.reason },
    {
      id: "cancel",
      label: t("pending.col.cancel"),
      cell: (row) =>
        row.status === "scheduled" ? (
          <Button variant="outline" size="sm" disabled={action.isPending}
            onClick={() => action.mutate({ action: "pending.cancel", input: { id: row.id } })}>
            {t("pending.cancel")}
          </Button>
        ) : dash,
    },
  ];

  return (
    <>
      {action.isSuccess ? (
        <Notice tone="success">
          {t(action.variables?.action === "pending.confirm_email" ? "pending.code.done" : "pending.cancelled")}
        </Notice>
      ) : null}
      {action.error ? <Notice tone="error">{t(errorKey(action.error))}</Notice> : null}
      <QueryBody query={query}>
        {({ rows }) =>
          rows.length === 0 ? <Empty title={t("pending.empty")} /> : (
            <Table caption={t("pending.title")} columns={columns} rows={rows} rowKey={(row) => row.id} />
          )}
      </QueryBody>
    </>
  );
}
