import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table } from "../../components/Table";
import { errorKey } from "../../errors";
import { shortId } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminAction, useAdminQuery } from "../../services/useAdmin";

interface Recipient {
  userId: string;
  fullName: string | null;
}

/** The accounts a test send goes to. */
export function Recipients({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<{ rows: Recipient[] }>(call, "campaigns.recipients");
  const action = useAdminAction(call);
  const [email, setEmail] = useState("");
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (email.trim() === "" || action.isPending) return;
    action.mutate({ action: "campaigns.recipient_add", input: { email: email.trim() } }, { onSuccess: () => setEmail("") });
  };
  return (
    <Section title={t("campaigns.recipients.title")}>
      <p>{t("campaigns.recipients.lead")}</p>
      <form className="pc-form" onSubmit={add}>
        <TextField id="recipient-email" type="email" label={t("campaigns.recipients.email")} value={email} autoComplete="off"
          onChange={(event) => setEmail(event.target.value)} />
        <div className="pc-dialog__actions">
          <Button type="submit" variant="outline" disabled={email.trim() === ""} isLoading={action.isPending}>
            {t("campaigns.recipients.add")}
          </Button>
        </div>
      </form>
      {action.error ? <Notice tone="error">{t(errorKey(action.error))}</Notice> : null}
      <QueryBody query={query}>
        {({ rows }) =>
          rows.length === 0 ? <Empty title={t("campaigns.recipients.empty")} /> : (
            <Table caption={t("campaigns.recipients.title")} rows={rows} rowKey={(row) => row.userId} columns={[
              {
                id: "account",
                label: t("campaigns.recipients.account"),
                cell: (row) => <Link className="pc-row-link" href={`/kullanicilar/${row.userId}`}>{row.fullName || shortId(row.userId)}</Link>,
              },
              {
                id: "remove",
                label: t("campaigns.recipients.removeColumn"),
                cell: (row) => (
                  <Button variant="outline" size="sm" disabled={action.isPending}
                    onClick={() => action.mutate({ action: "campaigns.recipient_remove", input: { userId: row.userId } })}>
                    {t("campaigns.recipients.remove")}
                  </Button>
                ),
              },
            ]} />
          )}
      </QueryBody>
    </Section>
  );
}
