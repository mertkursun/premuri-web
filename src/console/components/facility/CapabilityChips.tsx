import { ClipboardCheck, FilePen, Flag, Pill, ShieldCheck, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CAPABILITIES, type Capability, type CapabilitySet } from "../../types/facility";

const ICONS: Record<Capability, LucideIcon> = { can_administer_meds: Pill, can_witness_controlled: ShieldCheck, can_edit_orders: FilePen, can_approve_care_plan: ClipboardCheck, can_lead_shift: Flag };

/** The capabilities a person has, as labelled chips (icon + short word); none = a plain dash with its meaning for screen readers. */
export function CapabilityChips({ capabilities }: { capabilities: CapabilitySet }) {
  const { t } = useTranslation("console");
  const held = CAPABILITIES.filter((key) => capabilities[key]);
  if (held.length === 0) return <span className="pc-cell-muted">{t("facility.staff.noCapability")}</span>;
  return (
    <ul className="pc-caps">
      {held.map((key) => {
        const Icon = ICONS[key];
        return (
          <li key={key} className="pc-tag" title={t(`facility.capability.${key}`)}>
            <Icon size={14} aria-hidden="true" />
            {t(`facility.capabilityShort.${key}`)}
          </li>
        );
      })}
    </ul>
  );
}
