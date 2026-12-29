import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { CareLog, CareOutcome } from "../../../types/facilityGaps2";
import { TranslateNote } from "../../ai/TranslateNote";
import { Tag, type TagTone } from "../../ui/Tag";

const OUTCOME_TONES: Record<CareOutcome, TagTone> = { done: "success", partial: "warning", refused: "danger", not_done: "danger" };

/** The care records of a day as cards, newest first as the server sends them. A voided record stays, struck through. */
export function CareLogList({ logs }: { logs: readonly CareLog[] }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  if (logs.length === 0) return <p className="pc-caption">{t("facility.dailyCare.noLogs")}</p>;
  return (
    <ul className="pc-g2-cards">
      {logs.map((log) => (
        <li key={log.id} className="pc-g2-card" data-voided={log.isVoided || undefined}>
          <div className="pc-g2-card__head">
            <strong>{log.title ?? t(`facility.dailyCare.category.${log.category}`)}</strong>
            <Tag tone={log.isVoided ? "neutral" : OUTCOME_TONES[log.outcome]}>{t(log.isVoided ? "facility.dailyCare.voided" : `facility.dailyCare.outcome.${log.outcome}`)}</Tag>
          </div>
          <p className="pc-caption">
            {[t(`facility.dailyCare.category.${log.category}`), log.meal ? t(`facility.dailyCare.meal.${log.meal}`) : null, log.amountMl !== null ? t("facility.dailyCare.ml", { total: log.amountMl }) : null].filter(Boolean).join(" · ")}
          </p>
          {log.note ? <p className="pc-g2-card__body">{log.note}</p> : null}
          {log.isVoided ? null : <TranslateNote source="care_log" id={log.id} text={log.note} />}
          <p className="pc-caption pc-num">{[format.time(log.recordedAt), log.recorderName ?? t("facility.meds.unknownPerson")].join(" · ")}</p>
        </li>
      ))}
    </ul>
  );
}
