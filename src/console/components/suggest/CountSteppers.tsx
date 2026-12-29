import { Minus, Plus, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SUGGEST_NS } from "../../i18n/ns";
import { templateHours } from "../../lib/facility/roster";
import { ratioNeed } from "../../lib/suggest/demand";
import { distinctTemplates, isCoveredBy } from "../../lib/suggest/templates";
import type { RosterInputs } from "../../lib/suggest/types";

const MAX_PEOPLE = 30;
interface Props { inputs: RosterInputs; unitId: string; counts: Record<string, number>; onCounts: (next: Record<string, number>) => void }

export function CountSteppers({ inputs, unitId, counts, onCounts }: Props) {
  const { t } = useTranslation(SUGGEST_NS);
  const unit = inputs.units.find((item) => item.id === unitId);
  const need = ratioNeed(inputs, unitId);
  const templates = distinctTemplates(inputs.templates);
  const staffed = templates.filter((template) => (counts[template.id] ?? 0) >= need);
  return (
    <fieldset className="pc-suggest-counts">
      <legend>{t("dialog.counts")}</legend>
      {templates.map((template) => {
        const value = counts[template.id] ?? 0;
        const name = `${template.name} ${templateHours(template)}`;
        const set = (next: number) => onCounts({ ...counts, [template.id]: next });
        // A shift left at 0 because others already staff its hours is not below the ratio.
        const isShort = value < need && (value > 0 || !isCoveredBy(template, staffed));
        return (
          <div key={template.id} className="pc-suggest-count">
            <span>{name}</span>
            {isShort ? <span className="pc-suggest-warn"><TriangleAlert size={14} aria-hidden="true" />{t("dialog.below")}</span> : null}
            <span className="pc-suggest-stepper">
              <button type="button" className="pc-icon-btn" aria-label={t("dialog.fewer", { name })} aria-disabled={value === 0} onClick={() => set(Math.max(0, value - 1))}><Minus size={16} aria-hidden="true" /></button>
              <output className="pc-num">{value}</output>
              <button type="button" className="pc-icon-btn" aria-label={t("dialog.more", { name })} aria-disabled={value >= MAX_PEOPLE} onClick={() => set(Math.min(MAX_PEOPLE, value + 1))}><Plus size={16} aria-hidden="true" /></button>
            </span>
          </div>
        );
      })}
      {need > 0 && unit?.ratioLimit ? <p className="pc-caption">{t("dialog.ratio", { residents: unit.residents, limit: unit.ratioLimit, need })}</p> : null}
    </fieldset>
  );
}
