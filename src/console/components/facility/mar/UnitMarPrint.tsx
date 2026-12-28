import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../../auth/authContext";
import { useOrg } from "../../../auth/orgContext";
import { useNow } from "../../../hooks/useNow";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { UnitMar } from "../../../types/facilityGaps2";
import { Notice } from "../../ui/Notice";
import { PrintFootnote } from "./PrintFootnote";
import { UnitMarResidentBlock } from "./UnitMarResidentBlock";

/** A unit's medication chart of one day, landscape on paper: one block per resident. */
export function UnitMarPrint({ mar, paper }: { mar: UnitMar; paper: Ref<HTMLElement> }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const orgName = useOrg().selected?.orgName ?? "";
  const { email } = useAuth();
  const now = useNow();
  return (
    <section ref={paper} className="pc-card pc-report pc-report--landscape" aria-labelledby="unit-mar-title">
      <header className="pc-report__head">
        <p className="pc-report__org">{orgName}</p>
        <h2 className="pc-title" id="unit-mar-title">{t("facility.unitMar.title", { unit: mar.unitName })}</h2>
        <p className="pc-caption pc-num">{[format.weekday(mar.day), format.day(mar.day)].join(", ")}</p>
      </header>
      {mar.isTruncated ? <Notice tone="warning">{t("facility.g2.truncated")}</Notice> : null}
      {mar.residents.length === 0 ? <p>{t("facility.unitMar.empty")}</p> : mar.residents.map((resident) => <UnitMarResidentBlock key={resident.orgPatientId} resident={resident} />)}
      <p className="pc-caption">{t("facility.unitMar.disclaimer")}</p>
      <PrintFootnote parts={[orgName, mar.unitName, format.day(mar.day), email, format.dateTime(now.toISOString()), t("facility.unitMar.disclaimer")]} />
    </section>
  );
}
