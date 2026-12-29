import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Facts, Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminQuery, useAdminRemoval } from "../../services/useAdmin";
import type { OrgDetail } from "./model";

interface OrgDeletePreview {
  staff: number;
  people: number;
  groups: number;
  groupsWithFamily: number;
  unpaidInvoices: number;
}

/** Deletes the organisation at once, after its numbers, its typed name and a reason. */
export function OrgDanger({ call, org }: { call: AdminCall; org: OrgDetail }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const removal = useAdminRemoval(call, "/kurumlar?silindi=1");
  const confirm = (reason: string) =>
    removal.mutate(
      { action: "orgs.delete", input: { orgId: org.id, confirmName: org.name }, reason },
      { onError: () => setIsOpen(false) },
    );

  return (
    <Section title={t("danger.title")}>
      {removal.error ? <Notice tone="error">{t(errorKey(removal.error))}</Notice> : null}
      <p>{t("org.delete.lead")}</p>
      <div className="pc-actions">
        <Button variant="danger" size="sm" onClick={() => { removal.reset(); setIsOpen(true); }}>{t("org.delete.button")}</Button>
      </div>
      {isOpen ? <DeleteOrgDialog call={call} org={org} isBusy={removal.isPending} onConfirm={confirm} onClose={() => setIsOpen(false)} /> : null}
    </Section>
  );
}

interface DeleteOrgDialogProps {
  call: AdminCall;
  org: OrgDetail;
  isBusy: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

function DeleteOrgDialog({ call, org, isBusy, onConfirm, onClose }: DeleteOrgDialogProps) {
  const { t } = useTranslation();
  const preview = useAdminQuery<OrgDeletePreview>(call, "orgs.delete_preview", { orgId: org.id });
  return (
    <ConfirmDialog title={t("org.delete.title")} description={t("org.delete.body")} phrase={org.name}
      confirmLabel={t("org.delete.button")} isBusy={isBusy} isValid={preview.data !== undefined} onConfirm={onConfirm} onClose={onClose}>
      <QueryBody query={preview}>
        {(data) => (
          <>
            <Facts items={[
              [t("org.delete.staff"), data.staff],
              [t("org.delete.people"), data.people],
              [t("org.delete.groups"), data.groups],
              [t("org.delete.groupsWithFamily"), data.groupsWithFamily],
            ]} />
            {data.unpaidInvoices > 0 ? <Notice tone="error">{t("org.delete.unpaid", { count: data.unpaidInvoices })}</Notice> : null}
          </>
        )}
      </QueryBody>
    </ConfirmDialog>
  );
}
