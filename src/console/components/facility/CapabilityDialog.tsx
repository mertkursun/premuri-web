import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { changedCapabilities, defaultCapabilities, sameCapabilities } from "../../lib/facility/staff";
import { setStaffCapabilities } from "../../services/facility/staff";
import { CAPABILITIES, type Capability, type CapabilitySet, type ClinicalTitle } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";

interface CapabilityDialogProps { memberId: string; name: string; title: ClinicalTitle | null; current: CapabilitySet; isCustom: boolean; onClose: () => void;
  /** The switches offered (all by default); the others keep the value they have. */
  keys?: readonly Capability[];
  /** The text above the switches and under each, when the reader is not unit staff. */
  lead?: string; hintNs?: string }

/**
 * What a member of the unit staff may do (CH27). Two steps: choose, then confirm what changes; a capability decides
 * who gives medication, so nothing is written from a single click.
 */
export function CapabilityDialog({ memberId, name, title, current, isCustom, onClose, keys = CAPABILITIES, lead, hintNs = "facility.capabilityHint" }: CapabilityDialogProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState<CapabilitySet>(current);
  const [isConfirming, setIsConfirming] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const defaults = defaultCapabilities(title);
  /* Back on the defaults = no row of its own (null), so a later change of title carries its defaults again. */
  const isDefault = sameCapabilities(draft, defaults);
  const changed = changedCapabilities(current, draft);
  const hasChange = changed.length > 0 || (isDefault && isCustom);
  const save = async () => {
    if (isPending) return;
    const result = await run(() => setStaffCapabilities(memberId, isDefault ? null : draft), [facilityKeys.capabilities(orgId), facilityKeys.medOrdersOf(orgId), facilityKeys.controlledPrnOf(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.staff.capabilities.title", { name })} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        {isConfirming ? (
          <>
            <p>{t("facility.staff.capabilities.confirmLead", { name })}</p>
            <ul className="pc-lines">
              {changed.map((key) => (
                <li key={key}>{t(draft[key] ? "facility.staff.capabilities.turnsOn" : "facility.staff.capabilities.turnsOff", { capability: t(`facility.capability.${key}`) })}</li>
              ))}
              {changed.length === 0 ? <li>{t("facility.staff.capabilities.backToDefaults")}</li> : null}
            </ul>
            <Notice tone="info">{t("facility.staff.capabilities.auditNote")}</Notice>
          </>
        ) : (
          <>
            <p className="pc-caption">{lead ?? t(title ? "facility.staff.capabilities.lead" : "facility.staff.capabilities.leadNoTitle", { title: title ? t(`facility.title.${title}`) : "" })}</p>
            {keys.map((key) => (
              <Switch key={key} label={t(`facility.capability.${key}`)} hint={t(`${hintNs}.${key}`)} isOn={draft[key]} onChange={(isOn) => setDraft({ ...draft, [key]: isOn })} />
            ))}
            {keys.every((key) => draft[key] === defaults[key]) ? null : (
              <Button variant="ghost" size="sm" onClick={() => setDraft({ ...draft, ...Object.fromEntries(keys.map((key) => [key, defaults[key]])) })}>{t("facility.staff.capabilities.useDefaults")}</Button>
            )}
          </>
        )}
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          {isConfirming ? (
            <>
              <Button variant="ghost" disabled={isPending} onClick={() => { setIsConfirming(false); reset(); }}>{t("facility.common.back")}</Button>
              <Button isLoading={isPending} onClick={() => void save()}>{t("facility.staff.capabilities.confirm")}</Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
              <Button disabled={!hasChange} onClick={() => setIsConfirming(true)}>{t("common.continue")}</Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
