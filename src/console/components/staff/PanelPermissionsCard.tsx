import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCapabilities, useTitles } from "../../hooks/facility/queries";
import { useOrgScope } from "../../hooks/useOrgScope";
import { effectiveCapabilities } from "../../lib/facility/staff";
import type { Capability } from "../../types/facility";
import type { StaffMember } from "../../types/org";
import { CapabilityDialog } from "../facility/CapabilityDialog";
import { Button } from "../ui/Button";
import { LoadError, LoadingState } from "../ui/states";
import { Tag } from "../ui/Tag";

/**
 * The capabilities the console itself reads (20270201000019 `…_order_*`, 20270209000001 `facility_console_give_prn`).
 * The other three ask for an open duty session, which a console account does not have.
 */
const PANEL_CAPABILITIES: readonly Capability[] = ["can_edit_orders", "can_administer_meds"];

/** Orders and doses from the console, for an owner, manager or coordinator. The page is owner and manager only. */
export function PanelPermissionsCard({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const titles = useTitles(orgId);
  const rows = useCapabilities(orgId);
  const [isOpen, setIsOpen] = useState(false);
  const error = titles.error ?? rows.error;

  const body = () => {
    if (!titles.data || !rows.data) return error ? <LoadError error={error} onRetry={() => void Promise.all([titles.refetch(), rows.refetch()])} /> : <LoadingState />;
    const title = titles.data.find((row) => row.memberId === member.memberId)?.title ?? null;
    const { capabilities, isCustom } = effectiveCapabilities(rows.data.find((row) => row.memberId === member.memberId), title);
    return (
      <>
        <ul className="pc-lines">
          {PANEL_CAPABILITIES.map((key) => (
            <li key={key}>
              {t(`facility.capability.${key}`)}{" "}
              <Tag tone={capabilities[key] ? "success" : "neutral"}>{t(capabilities[key] ? "facility.staff.panel.on" : "facility.staff.panel.off")}</Tag>
            </li>
          ))}
        </ul>
        <Button variant="outline" onClick={() => setIsOpen(true)}>{t("facility.staff.panel.edit")}</Button>
        {isOpen ? (
          <CapabilityDialog memberId={member.memberId} name={name} title={title} current={capabilities} isCustom={isCustom} keys={PANEL_CAPABILITIES} lead={t("facility.staff.panel.lead")} hintNs="facility.staff.panel.hint" onClose={() => setIsOpen(false)} />
        ) : null}
      </>
    );
  };

  return (
    <section className="pc-card pc-block pc-col-12" aria-labelledby="panel-caps-title">
      <h2 className="pc-subtitle" id="panel-caps-title">{t("facility.staff.panel.title")}</h2>
      {body()}
    </section>
  );
}
