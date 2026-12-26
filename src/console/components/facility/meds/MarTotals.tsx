import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { MAR_TOTAL_KEYS, type Mar } from "../../../types/facilityMeds";

/** Counts of the range, as the server counted them. No percentage is worked out (the rule of the status report). */
export function MarTotals({ totals }: { totals: Mar["totals"] }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  return (
    <div>
      <h3 className="pc-meds__subtitle">{t("facility.meds.mar.totals.title")}</h3>
      <dl className="pc-mar__totals">
        {MAR_TOTAL_KEYS.map((key) => (
          <div key={key}>
            <dt>{t(`facility.meds.mar.totals.${key}`)}</dt>
            <dd className="pc-num">{format.number(totals[key])}</dd>
          </div>
        ))}
      </dl>
      <p className="pc-caption">{t("facility.meds.mar.totals.note")}</p>
    </div>
  );
}
