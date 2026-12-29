import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { QueryBody } from "../../components/QueryBody";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminAction, useAdminQuery } from "../../services/useAdmin";
import { ContractDialog, type ContractInput } from "./ContractDialog";
import type { OrgDetail as Org } from "./model";
import { ContractsSection, InvoicesSection, ModeSection, SummarySection } from "./OrgSections";
import { OrgDanger } from "./OrgDanger";
import { OwnerSection } from "./OwnerSection";
import { TypeSection } from "./TypeSection";

/** A change that waits for the typed confirmation and a reason. */
type Pending =
  | { kind: "contract"; input: ContractInput }
  | { kind: "mode"; enabled: boolean }
  | { kind: "owner"; email: string };

const ACTIONS = { contract: "orgs.add_contract", mode: "orgs.set_facility_mode", owner: "orgs.invite_owner" } as const;

export function OrgDetail({ call, orgId }: { call: AdminCall; orgId: string }) {
  const query = useAdminQuery<Org>(call, "orgs.get", { orgId });
  return <QueryBody query={query}>{(org) => <OrgView call={call} org={org} />}</QueryBody>;
}

function OrgView({ call, org }: { call: AdminCall; org: Org }) {
  const { t } = useTranslation();
  const action = useAdminAction<{ notified?: boolean }>(call);
  const [isAdding, setIsAdding] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = (reason: string) => {
    if (!pending) return;
    const { kind, ...rest } = pending;
    const input = "input" in rest ? rest.input : rest;
    action.mutate({ action: ACTIONS[kind], input: { orgId: org.id, ...input }, reason }, { onSettled: () => setPending(null) });
  };

  return (
    <div className="pc-stack">
      <h2 className="pc-title">{org.name}</h2>
      {org.isDemo ? <Notice tone="info">{t("org.demoReadOnly")}</Notice> : null}
      {action.isSuccess ? <Notice tone="success">{t("common.saved")}</Notice> : null}
      {action.isSuccess && action.data?.notified === false ? <Notice tone="error">{t("support.notNotified")}</Notice> : null}
      {action.error ? <Notice tone="error">{t(errorKey(action.error))}</Notice> : null}
      <SummarySection org={org} />
      <TypeSection org={org} isBusy={action.isPending}
        onSave={(orgType, salesNote) => action.mutate({ action: "orgs.set_type", input: { orgId: org.id, orgType, salesNote } })} />
      <ModeSection org={org} onToggle={() => setPending({ kind: "mode", enabled: !org.facilityMode })} />
      <OwnerSection org={org} isBusy={action.isPending} onInvite={(email) => setPending({ kind: "owner", email })}
        onCancel={() => action.mutate({ action: "orgs.cancel_owner_invite", input: { orgId: org.id } })} />
      <ContractsSection org={org} onAdd={() => setIsAdding(true)} />
      <InvoicesSection org={org} />
      {org.isDemo ? null : <OrgDanger call={call} org={org} />}
      {isAdding ? (
        <ContractDialog latest={org.contracts[0]} onClose={() => setIsAdding(false)}
          onSubmit={(input) => {
            setIsAdding(false);
            setPending({ kind: "contract", input });
          }} />
      ) : null}
      {pending ? (
        <ConfirmDialog
          title={t(`org.confirm.${pending.kind}.title`)}
          description={t(`org.confirm.${pending.kind}.body`)}
          confirmLabel={t(`org.confirm.${pending.kind}.action`)}
          phrase={org.name}
          isBusy={action.isPending}
          onConfirm={confirm}
          onClose={() => setPending(null)}
        />
      ) : null}
    </div>
  );
}
