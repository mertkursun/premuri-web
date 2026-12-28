import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { useAiRequest } from "../../hooks/useAiRequest";
import type { useMetricAnswer } from "../../hooks/useMetricAnswer";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useAssistMessage } from "../../hooks/useAssistMessage";
import { AI_NS } from "../../i18n/ns";
import { facilityOfFilter, recordsLink, type Facility, type OrgKind, type Period, type RecordsLink } from "../../lib/assist/questions";
import type { AskAnswer, Metric, MetricScopes, NamedScope } from "../../services/consoleAssist";
import type { AiState } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { AnswerCard } from "./AnswerCard";

interface AnswerAreaProps {
  state: AiState;
  prepared: ReturnType<typeof useMetricAnswer>;
  free: ReturnType<typeof useAiRequest<AskAnswer>>;
  scopes: MetricScopes;
  facilities: readonly Facility[];
  hasHomeCare: boolean;
  period: Period;
  onChoose: (metric: Metric, from: string | null, to: string | null, choice: NamedScope) => void;
  onNavigate: () => void;
}

const FACILITY_ONLY: readonly Metric[] = ["incidents_by_kind", "residents_on_leave", "residents_in_hospital", "occupancy"];

/** One answer at a time, read once by a screen reader; focus stays where it was. */
export function AnswerArea({ state, prepared, free, facilities, hasHomeCare, scopes, onChoose, onNavigate }: AnswerAreaProps) {
  const { t } = useTranslation(AI_NS);
  const message = useAssistMessage(state);
  const { role } = useOrgScope();
  const ref = useRef<HTMLDivElement>(null);
  const answer = free.data;
  useEffect(() => {
    if (prepared.result || answer || prepared.hasFailed || free.error) ref.current?.scrollIntoView?.({ block: "nearest" });
  }, [prepared.result, prepared.hasFailed, answer, free.error]);

  /* A free question names no kind of organisation: take it from the scope, then from the metric and what is run. */
  const kindOf = (metric: Metric, facilityId: string | null): OrgKind => {
    const facility = facilities.find((item) => item.id === facilityId);
    if (facility) return facility.kind;
    return hasHomeCare && !FACILITY_ONLY.includes(metric) ? "home" : (facilities[0]?.kind ?? "home");
  };
  const askedLink = prepared.asked ? recordsLink(prepared.asked.metric, prepared.asked.kind, prepared.asked.request.scope, scopes) : null;
  const answeredIn = answer?.status === "answered" && answer.scope ? facilityOfFilter(answer.scope.filter, scopes) : null;

  /* A coordinator is not sent to the staff list from a number (nor offered the question). */
  const linkFor = (metric: Metric, link: RecordsLink | null) => (role === "coordinator" && metric === "staff_active" ? null : link);

  return (
    <div ref={ref} role="status" className="pc-assist__answer">
      {prepared.isCounting ? <p className="pc-caption">{t("assist.counting")}</p> : null}
      {free.isWorking ? <p className="pc-caption">{t("assist.understanding")}</p> : null}
      {prepared.hasFailed ? (
        <>
          <Notice tone="error">{t("assist.countFailed")}</Notice>
          <Button variant="outline" onClick={prepared.retry}>{t("assist.retry")}</Button>
        </>
      ) : null}
      {prepared.asked && prepared.result ? (
        <AnswerCard
          result={prepared.result}
          code={prepared.asked.code}
          kind={prepared.asked.kind}
          periodLabel={prepared.asked.periodLabel}
          scopeName={prepared.asked.scopeName}
          link={linkFor(prepared.asked.metric, askedLink)}
          onNavigate={onNavigate}
        />
      ) : null}
      {free.error ? (
        <Notice tone={free.error === "CONSOLE_AI_FAILED" ? "error" : "warning"}>{free.error === "CONSOLE_AI_FAILED" ? t("assist.askFailed") : message(free.error)}</Notice>
      ) : null}
      {answer?.status === "unsupported" ? <Notice tone="info">{t(`assist.unsupported.${answer.reason}`)}</Notice> : null}
      {answer?.status === "ambiguous_scope" ? (
        <div className="pc-assist__choices">
          <p><strong>{t("assist.which")}</strong></p>
          <ul>
            {answer.choices.map((choice) => (
              <li key={JSON.stringify(choice.filter)}>
                <button type="button" className="pc-assist__chip" onClick={() => onChoose(answer.metric, answer.from, answer.to, choice)}>
                  {choice.facilityName ? `${choice.facilityName} · ${choice.name}` : choice.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {answer?.status === "answered" ? (
        <AnswerCard
          isInterpreted
          result={answer.result}
          kind={kindOf(answer.result.metric, answeredIn)}
          periodLabel={null}
          scopeName={answer.scope ? [answer.scope.facilityName, answer.scope.name].filter(Boolean).join(" · ") : t("assist.scope.all")}
          link={linkFor(answer.result.metric, recordsLink(answer.result.metric, kindOf(answer.result.metric, answeredIn), answer.scope?.filter ?? {}, scopes))}
          onNavigate={onNavigate}
        />
      ) : null}
    </div>
  );
}

