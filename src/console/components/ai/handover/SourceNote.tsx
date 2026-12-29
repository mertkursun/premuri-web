import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { AI_NS } from "../../../i18n/ns";
import { alertChipKey } from "../../../lib/overviewModel";
import { PATHS, withQuery } from "../../../routes/paths";
import { ConsoleLink } from "../../../routes/Redirect";
import type { HandoverSource } from "../../../services/healthAi";
import type { GroupAlert } from "../../../types/org";

export interface SourceNoteProps {
  item: HandoverSource;
  authorOf?: (noteId: string) => string | null;
  onShowVisits?: () => void;
}

const REASONS = ["refused", "not_needed", "no_time", "other"] as const;

/** The record behind a sentence, as it stands: who and when, its own words, and the way to it. */
export function SourceNote({ item, authorOf, onShowVisits }: SourceNoteProps) {
  const { t } = useTranslation(AI_NS);
  const words = useTranslation("console").t;
  const { format } = useOrgScope();
  const reason = (code: string | null) => REASONS.find((known) => known === code);
  return (
    <div className="pc-handsum__source">
      <p className="pc-caption pc-num">{[item.type === "handover" ? authorOf?.(item.id) : t(`handover.type.${item.type === "visit" || item.type === "alert" ? item.type : "shift"}`), item.patientName, format.dateTime(item.at)].filter(Boolean).join(" · ")}</p>
      {item.type === "alert" && item.category ? <p>{words(alertChipKey(item.category as GroupAlert["kind"]))}</p> : null}
      {item.text ? <p className="pc-handsum__text">{item.text}</p> : null}
      {item.done !== null ? <p>{t("handover.tasksDone", { count: item.done })}</p> : null}
      {item.skipped.map((task, index) => {
        const code = reason(task.reason);
        return <p key={index}>{[t("handover.taskSkipped", { title: task.title }), code ? t(`handover.reason.${code}`) : null].filter(Boolean).join(" · ")}</p>;
      })}
      {item.type === "alert" ? <ConsoleLink className="pc-link" to={withQuery(PATHS.alerts, { id: item.id })}>{t("handover.openAlert")}</ConsoleLink> : null}
      {item.type === "visit" && onShowVisits ? <button type="button" className="pc-link" onClick={onShowVisits}>{t("handover.showVisits")}</button> : null}
    </div>
  );
}
