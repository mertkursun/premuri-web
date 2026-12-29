import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Facts, Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { Table, type Column } from "../../components/Table";
import { errorKey } from "../../errors";
import { dateTime } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminAction, useAdminQuery } from "../../services/useAdmin";
import type { Flags, Switch } from "./model";

type Pending = { kind: "switch"; row: Switch } | { kind: "facility"; isEnabled: boolean } | null;

function Switches({ rows, onChange }: { rows: Switch[]; onChange: (row: Switch) => void }) {
  const { t } = useTranslation();
  const columns: Column<Switch>[] = [
    {
      id: "name",
      label: t("flags.name"),
      cell: (row) => (
        <>
          {t(`flags.switch.${row.key}.name`)}
          <span className="pc-cell-sub">{t(`flags.switch.${row.key}.effect`)}</span>
        </>
      ),
    },
    { id: "secret", label: t("flags.secret"), cell: (row) => row.secret ?? t("flags.unset") },
    {
      id: "panel",
      label: t("flags.panel"),
      cell: (row) => (
        <>
          {t(row.isBlocked ? "flags.blocked" : "flags.notBlocked")}
          {row.updatedAt ? <span className="pc-cell-sub">{dateTime(row.updatedAt)}</span> : null}
        </>
      ),
    },
    { id: "state", label: t("flags.state"), cell: (row) => <span className="pc-tag">{t(row.isActive ? "flags.on" : "flags.off")}</span> },
    {
      id: "change",
      label: t("flags.change"),
      cell: (row) => (
        <Button variant="ghost" onClick={() => onChange(row)}>{t(row.isBlocked ? "flags.unblock" : "flags.block")}</Button>
      ),
    },
  ];
  return <Table caption={t("flags.switches")} columns={columns} rows={rows} rowKey={(row) => row.key} />;
}

/** AP35, AP36: blocking three server functions, and the facility module. */
export function FlagsPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<Flags>(call, "flags.get");
  const action = useAdminAction(call);
  const [pending, setPending] = useState<Pending>(null);
  const close = () => setPending(null);
  const yesNo = (value: boolean) => t(value ? "flags.on" : "flags.off");

  const run = (reason: string) => {
    if (!pending) return;
    const request =
      pending.kind === "switch"
        ? { action: "flags.set", input: { key: pending.row.key, isEnabled: pending.row.isBlocked } }
        : { action: "flags.set_facility", input: { isEnabled: pending.isEnabled, confirm: t(pending.isEnabled ? "flags.wordOn" : "flags.wordOff") } };
    action.mutate({ ...request, reason }, { onSettled: close });
  };

  return (
    <div className="pc-stack">
      {action.error ? <Notice tone="error">{t(errorKey(action.error))}</Notice> : null}
      <QueryBody query={query}>
        {(data) => (
          <>
            <Section title={t("flags.switches")}>
              <p>{t("flags.lead")}</p>
              <Switches rows={data.switches} onChange={(row) => setPending({ kind: "switch", row })} />
            </Section>
            {data.facility ? (
              <Section title={t("flags.facility")}>
                <p>{t("flags.facilityLead")}</p>
                <Facts items={[
                  [t("flags.facilityState"), yesNo(data.facility.isEnabled)],
                  [t("flags.facilityOrgs"), data.facility.facilityModeOrgs],
                  [t("flags.carerStep"), yesNo(data.facility.carerStepEnforced)],
                  [t("flags.carerPermit"), yesNo(data.facility.carerPermitEnforced)],
                  [t("flags.carerOrgs"), data.facility.carerStepOrgs],
                ]} />
                <p className="pc-caption">{t("flags.carerNote")}</p>
                <Button variant="ghost" onClick={() => setPending({ kind: "facility", isEnabled: !data.facility?.isEnabled })}>
                  {t(data.facility.isEnabled ? "flags.facilityClose" : "flags.facilityOpen")}
                </Button>
              </Section>
            ) : null}
          </>
        )}
      </QueryBody>
      {pending?.kind === "switch" ? (
        <ConfirmDialog
          title={t(`flags.switch.${pending.row.key}.name`)}
          description={t(pending.row.isBlocked ? "flags.unblockText" : "flags.blockText")}
          confirmLabel={t(pending.row.isBlocked ? "flags.unblock" : "flags.block")}
          isBusy={action.isPending}
          onConfirm={run}
          onClose={close}
        />
      ) : null}
      {pending?.kind === "facility" ? (
        <ConfirmDialog
          title={t("flags.facility")}
          description={t(pending.isEnabled ? "flags.facilityOpenText" : "flags.facilityCloseText")}
          phrase={t(pending.isEnabled ? "flags.wordOn" : "flags.wordOff")}
          confirmLabel={t(pending.isEnabled ? "flags.confirmOn" : "flags.confirmOff")}
          isBusy={action.isPending}
          onConfirm={run}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
