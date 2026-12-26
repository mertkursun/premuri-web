import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { templateHours, templateRange } from "../../lib/facility/roster";
import { createUnitShift } from "../../services/facility/roster";
import type { ShiftTemplate } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { Switch } from "../ui/Switch";

interface ShiftDialogProps { unitId: string; unitName: string; memberId: string; name: string; day: string; templates: readonly ShiftTemplate[]; timeZone: string; onClose: () => void }

/** A shift from a template for one person on one day. An overlap with another shift of the person is said next to the template. */
export function ShiftDialog({ unitId, unitName, memberId, name, day, templates, timeZone, onClose }: ShiftDialogProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [isLead, setIsLead] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const template = templates.find((item) => item.id === templateId) ?? null;
  const isOverlap = error?.code === "ORG_SHIFT_OVERLAP";
  const submit = async () => {
    if (isPending || !template) return;
    const range = templateRange(day, template, timeZone);
    const result = await run(() => createUnitShift(unitId, { memberId, ...range, templateId: template.id, isLead }), [facilityKeys.shiftsOf(orgId)]);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("facility.roster.addTitle", { name })} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-caption pc-num">{unitName} · {format.weekday(day)} {format.day(day)}</p>
        {templates.length === 0 ? (
          <p className="pc-cell-warning">{t("facility.roster.noTemplates")}</p>
        ) : (
          <SelectField
            id="shift-template"
            label={t("facility.roster.template")}
            value={templateId}
            options={templates.map((item) => ({ value: item.id, label: `${item.name} · ${templateHours(item)}` }))}
            error={isOverlap ? t("facility.roster.overlap", { name }) : null}
            onChange={(value) => {
              setTemplateId(value);
              reset();
            }}
          />
        )}
        <Switch label={t("facility.roster.leadSwitch")} hint={t("facility.roster.leadHint")} isOn={isLead} onChange={setIsLead} />
        {error && !isOverlap ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending} disabled={!template}>{t("facility.roster.addSubmit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
