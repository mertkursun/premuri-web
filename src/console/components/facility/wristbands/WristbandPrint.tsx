import { Printer, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useIssueMissing, usePrintBands } from "../../../hooks/facility/usePrintBands";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { PrintMode } from "../../../types/facilityMeds";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { LoadError, LoadingState } from "../../ui/states";
import { BandLabel } from "./BandLabel";
import { PrintControls } from "./PrintControls";
import "../../../styles/wristbands.css";

interface WristbandPrintProps { facilityId: string; unitId: string | null; onClose: () => void }

const toggled = (chosen: ReadonlySet<string>, id: string): ReadonlySet<string> => new Set(chosen.has(id) ? [...chosen].filter((other) => other !== id) : [...chosen, id]);

/**
 * The print view of the wristbands (CH147). The codes are asked for when this view opens and live only in it:
 * closing it unmounts the state and empties the query. Loaded on demand, together with the QR generator.
 */
export default function WristbandPrint({ facilityId, unitId, onClose }: WristbandPrintProps) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const bands = usePrintBands(orgId, facilityId, unitId);
  const { fresh, progress, error, issue } = useIssueMissing(orgId);
  const [mode, setMode] = useState<PrintMode>("all");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);

  const items = (bands.data?.items ?? []).map((band) => ({ band, token: fresh.get(band.orgPatientId) ?? band.token }));
  const missing = items.filter((item) => item.token === null).map((item) => item.band.orgPatientId);
  const listed = items.filter((item) => item.token !== null && (mode !== "fresh" || fresh.has(item.band.orgPatientId)));
  const count = mode === "chosen" ? listed.filter((item) => chosen.has(item.band.orgPatientId)).length : listed.length;
  return (
    <div className="pc-bands">
      <div className="pc-panel__bar pc-noprint">
        <h2 ref={title} tabIndex={-1} className="pc-bands__title">{t("facility.meds.wristbands.print.title")}</h2>
        <div className="pc-bands__actions">
          <Button variant="ghost" size="sm" onClick={onClose}><X size={16} aria-hidden="true" />{t("facility.meds.wristbands.print.close")}</Button>
          <Button size="sm" disabled={count === 0} onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            {count === 0 ? t("facility.meds.wristbands.print.actionNone") : t("facility.meds.wristbands.print.action", { count })}
          </Button>
        </div>
      </div>
      {!bands.data ? (
        bands.error ? <LoadError error={bands.error} onRetry={() => void bands.refetch()} /> : <LoadingState />
      ) : (
        <>
          {bands.data.isTruncated ? <div className="pc-noprint"><Notice tone="info">{t("facility.meds.wristbands.truncated")}</Notice></div> : null}
          <PrintControls mode={mode} onMode={setMode} missing={missing.length} progress={progress} error={error} onIssue={() => void issue(missing)} />
          {listed.length === 0 ? (
            <p className="pc-bands__empty pc-noprint">{t(mode === "fresh" ? "facility.meds.wristbands.print.freshEmpty" : "facility.meds.wristbands.print.empty")}</p>
          ) : (
            <ul className="pc-bands__sheet" aria-label={t("facility.meds.wristbands.print.sheet")}>
              {listed.map(({ band, token }) =>
                token === null ? null : (
                  <BandLabel
                    key={band.orgPatientId}
                    band={band}
                    token={token}
                    choice={mode === "chosen" ? { isChosen: chosen.has(band.orgPatientId), onToggle: () => setChosen((before) => toggled(before, band.orgPatientId)) } : undefined}
                  />
                ),
              )}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
