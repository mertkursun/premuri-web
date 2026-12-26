import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { PrintBand } from "../../../types/facilityMeds";
import { QrSvg } from "./QrSvg";

interface BandLabelProps {
  band: PrintBand;
  token: string;
  /** Set while the user chooses label by label: the label carries its own box. */
  choice?: { isChosen: boolean; onToggle: () => void };
}

/** One printed label: the code, who it belongs to and where they stay. Nothing clinical, and the code only as a symbol. */
export function BandLabel({ band, token, choice }: BandLabelProps) {
  const { t } = useTranslation("console");
  const boxId = useId();
  const bed = [band.roomName, band.bedLabel].filter((part): part is string => part !== null).join(" · ");
  return (
    <li className="pc-band" data-skip={choice && !choice.isChosen ? "" : undefined}>
      <QrSvg value={token} label={t("facility.meds.wristbands.print.qrAlt", { name: band.displayName })} />
      <div className="pc-band__text">
        <span className="pc-band__name">{band.displayName}</span>
        {bed ? <span>{bed}</span> : null}
        {band.unitName ? <span>{band.unitName}</span> : null}
      </div>
      {choice ? (
        <div className="pc-check pc-band__pick pc-noprint">
          <input id={boxId} type="checkbox" checked={choice.isChosen} aria-label={t("facility.meds.wristbands.print.includeName", { name: band.displayName })} onChange={choice.onToggle} />
          <label htmlFor={boxId}>{t("facility.meds.wristbands.print.include")}</label>
        </div>
      ) : null}
    </li>
  );
}
