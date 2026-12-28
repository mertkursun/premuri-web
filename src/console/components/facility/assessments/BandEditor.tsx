import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { emptyBand, type BandDraft } from "../../../lib/facility/assessments";
import { ASSESS_LIMITS } from "../../../types/facilityG2bAssess";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/TextField";

interface BandEditorProps { bands: readonly BandDraft[]; errorOf: (path: string) => string | null; onChange: (bands: BandDraft[]) => void }

/** Up to six ranges of the total, each with the label the facility gives it. Optional. */
export function BandEditor({ bands, errorOf, onChange }: BandEditorProps) {
  const { t } = useTranslation("console");
  const set = (next: BandDraft) => onChange(bands.map((band) => (band.key === next.key ? next : band)));
  return (
    <section className="pc-assess-group" aria-labelledby="assess-bands-title">
      <div className="pc-assess-head">
        <h3 id="assess-bands-title">{t("facility.g2bAssess.editor.bands")}</h3>
        <Button variant="outline" size="sm" disabled={bands.length >= ASSESS_LIMITS.bandsMax} onClick={() => onChange([...bands, emptyBand()])}>
          <Plus size={16} aria-hidden="true" />
          {t("facility.g2bAssess.editor.addBand")}
        </Button>
      </div>
      <p className="pc-caption">{t("facility.g2bAssess.editor.bandsHint")}</p>
      {bands.map((band, index) => {
        const n = index + 1;
        const field = (name: "bandMin" | "bandMax" | "bandLabel") => ({ label: t(`facility.g2bAssess.editor.${name}`), "aria-label": t(`facility.g2bAssess.editor.${name}Of`, { n }) });
        return (
          <div key={band.key} className="pc-assess-row pc-assess-row--band">
            <TextField id={`assess-bmin-${band.key}`} {...field("bandMin")} inputMode="numeric" maxLength={3} value={band.min} error={errorOf(`b:${band.key}:range`)} onChange={(event) => set({ ...band, min: event.target.value })} />
            <TextField id={`assess-bmax-${band.key}`} {...field("bandMax")} inputMode="numeric" maxLength={3} value={band.max} onChange={(event) => set({ ...band, max: event.target.value })} />
            <TextField id={`assess-blabel-${band.key}`} {...field("bandLabel")} maxLength={ASSESS_LIMITS.bandLabel} value={band.label} error={errorOf(`b:${band.key}`)} onChange={(event) => set({ ...band, label: event.target.value })} />
            <Button variant="ghost" size="sm" className="pc-assess-remove" aria-label={t("facility.g2bAssess.editor.removeBand", { n })} onClick={() => onChange(bands.filter((item) => item.key !== band.key))}>
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </div>
        );
      })}
    </section>
  );
}
