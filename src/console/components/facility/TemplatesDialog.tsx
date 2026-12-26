import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { facilityKeys } from "../../hooks/facility/keys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { LIMITS, nameError, rangeError } from "../../lib/facility/forms";
import { TEMPLATE_DURATION, templateHours } from "../../lib/facility/roster";
import { deleteTemplate, saveTemplate } from "../../services/facility/roster";
import type { ShiftTemplate } from "../../types/facility";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

const HOUR = 60;
const EMPTY = { name: "", startTime: "08:00", hours: "8" };

/** Shift templates of the facility (owner and manager): the list, removing one, adding one. A template names a start and a length. */
export function TemplatesDialog({ facilityId, templates, onClose }: { facilityId: string; templates: readonly ShiftTemplate[]; onClose: () => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [draft, setDraft] = useState(EMPTY);
  const [errors, setErrors] = useState<{ name: string | null; startTime: boolean; hours: boolean }>({ name: null, startTime: false, hours: false });
  const { run, isPending, error, reset } = useOrgAction();
  const refresh = [facilityKeys.templates(orgId)];
  const hoursRange = { min: TEMPLATE_DURATION.min / HOUR, max: TEMPLATE_DURATION.max / HOUR };
  const set = (patch: Partial<typeof EMPTY>) => {
    setDraft({ ...draft, ...patch });
    reset();
  };
  const add = async () => {
    if (isPending) return;
    const next = { name: nameError(draft.name, LIMITS.templateName), startTime: !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.startTime), hours: rangeError(draft.hours, hoursRange.min, hoursRange.max) !== null };
    setErrors(next);
    if (next.name || next.startTime || next.hours) return;
    const result = await run(() => saveTemplate(facilityId, { id: null, name: draft.name.trim(), startTime: draft.startTime, durationMin: Number(draft.hours.trim()) * HOUR }), refresh);
    if (result.ok) setDraft(EMPTY);
  };
  return (
    <Dialog title={t("facility.roster.templatesTitle")} onClose={onClose} isLocked={isPending}>
      <div className="pc-form">
        {templates.length === 0 ? (
          <p className="pc-caption">{t("facility.roster.noTemplates")}</p>
        ) : (
          <ul className="pc-lines">
            {templates.map((template) => (
              <li key={template.id}>
                <span className="pc-cell-name pc-lines__grow">{template.name}</span>
                <span className="pc-cell-muted pc-num">{templateHours(template)}</span>
                <button type="button" className="pc-icon-btn" disabled={isPending} aria-label={t("facility.roster.templateDelete", { name: template.name })} title={t("facility.roster.templateDelete", { name: template.name })} onClick={() => void run(() => deleteTemplate(template.id), refresh)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="pc-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <TextField id="template-name" label={t("facility.roster.templateName")} value={draft.name} maxLength={LIMITS.templateName} autoComplete="off" placeholder={t("facility.roster.templateExample")} error={errors.name ? t(`facility.validation.${errors.name}`, { max: LIMITS.templateName }) : null} onChange={(event) => set({ name: event.target.value })} />
          <TextField id="template-start" label={t("facility.roster.templateStart")} value={draft.startTime} type="time" autoComplete="off" error={errors.startTime ? t("facility.validation.time") : null} onChange={(event) => set({ startTime: event.target.value })} />
          <TextField id="template-hours" label={t("facility.roster.templateHours")} value={draft.hours} inputMode="numeric" autoComplete="off" error={errors.hours ? t("facility.validation.numberRange", hoursRange) : null} onChange={(event) => set({ hours: event.target.value })} />
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-dialog__actions">
            <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.close")}</Button>
            <Button type="submit" variant="soft" isLoading={isPending}>{t("facility.roster.templateAdd")}</Button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
