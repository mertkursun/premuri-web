import { useTranslation } from "react-i18next";
import type { IssueProgress } from "../../../hooks/facility/usePrintBands";
import type { OrgError } from "../../../services/errors";
import { PRINT_MODES, type PrintMode } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { OrgErrorNotice } from "../../ui/states";

interface PrintControlsProps {
  mode: PrintMode;
  onMode: (mode: PrintMode) => void;
  /** Residents in the list without a code: they cannot be printed until one is made. */
  missing: number;
  progress: IssueProgress | null;
  error: OrgError | null;
  onIssue: () => void;
}

/** What stays on the screen: which labels go to paper, and the codes that are still missing. */
export function PrintControls({ mode, onMode, missing, progress, error, onIssue }: PrintControlsProps) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-bands__controls pc-noprint">
      {missing > 0 ? (
        <Notice
          tone="info"
          action={
            <Button variant="outline" size="sm" isLoading={progress !== null} loadingLabel={progress ? t("facility.meds.wristbands.print.issuing", { done: progress.done, total: progress.total }) : undefined} onClick={onIssue}>
              {t("facility.meds.wristbands.print.issue")}
            </Button>
          }
        >
          {t("facility.meds.wristbands.print.missing", { count: missing })}
        </Notice>
      ) : null}
      {error ? <OrgErrorNotice error={error} /> : null}
      <fieldset className="pc-fieldset">
        <legend>{t("facility.meds.wristbands.print.modeLegend")}</legend>
        {PRINT_MODES.map((value) => (
          <label key={value} className="pc-option">
            <input type="radio" name="wristband-print-mode" value={value} checked={mode === value} onChange={() => onMode(value)} />
            <span>{t(`facility.meds.wristbands.print.modes.${value}`)}</span>
          </label>
        ))}
      </fieldset>
      <p className="pc-caption">{t("facility.meds.wristbands.print.hygiene")}</p>
    </div>
  );
}
