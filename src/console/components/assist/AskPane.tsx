import type { UseQueryResult } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAssistFacilities } from "../../hooks/useAssist";
import { useAiRequest, type AskConsent } from "../../hooks/useAiRequest";
import { useMetricAnswer } from "../../hooks/useMetricAnswer";
import { useOrgMix } from "../../hooks/facility/useOrgMix";
import { useOrgScope } from "../../hooks/useOrgScope";
import { AI_NS } from "../../i18n/ns";
import { facilityOfFilter, PERIODS, periodRange, questionGroups, type Period } from "../../lib/assist/questions";
import { offersAi } from "../../lib/assist/aiState";
import type { AiState } from "../../services/consoleAi";
import { requestAsk, type AskAnswer, type MetricScopes } from "../../services/consoleAssist";
import type { OrgError } from "../../services/errors";
import { Button } from "../ui/Button";
import { FilterSelect } from "../ui/FilterSelect";
import { Notice } from "../ui/Notice";
import { AnswerArea } from "./AnswerArea";
import { AskBox } from "./AskBox";
import { QuestionList } from "./QuestionList";
import { parseScope, scopeOptions } from "./scopeOptions";

interface AskPaneProps {
  state: AiState;
  scopes: UseQueryResult<MetricScopes | null, OrgError>;
  askConsent: AskConsent;
  onNavigate: () => void;
}

export function AskPane({ state, scopes, askConsent, onNavigate }: AskPaneProps) {
  const { t, i18n } = useTranslation(AI_NS);
  const { orgId, role } = useOrgScope();
  const { mix, isModePending, isMixPending } = useOrgMix();
  const { list: facilities, hasFailed: hasNoKind, retry: retryKinds } = useAssistFacilities(scopes.data ?? null);
  const [period, setPeriod] = useState<Period>("thisMonth");
  const [scopeKey, setScopeKey] = useState<string | null>(null);
  const prepared = useMetricAnswer();
  const free = useAiRequest<AskAnswer>(askConsent);
  const periodId = useId();
  const scopeId = useId();
  const data = scopes.data;
  if (scopes.isError && !data) {
    const isEnded = scopes.error.code === "ORG_CONTRACT_INACTIVE";
    return (
      <div className="pc-assist__scroll">
        <Notice tone={isEnded ? "info" : "error"}>{t(isEnded ? "assist.ended" : "assist.countFailed")}</Notice>
        {isEnded ? null : <Button variant="outline" onClick={() => void scopes.refetch()}>{t("assist.retry")}</Button>}
      </div>
    );
  }
  if (data && hasNoKind) {
    return (
      <div className="pc-assist__scroll">
        <Notice tone="error">{t("assist.facilityFailed")}</Notice>
        <Button variant="outline" onClick={retryKinds}>{t("assist.retry")}</Button>
      </div>
    );
  }
  if (!data || !facilities || isModePending || isMixPending) return <p className="pc-assist__scroll pc-caption" role="status">{t("assist.loading")}</p>;

  /* A coordinator of a facility sees their own units only; with exactly one and no home care, there is nothing to choose. */
  const isFacilityCoordinator = role === "coordinator" && data.isFacilityMode && mix === "facilityOnly";
  const onlyUnit = isFacilityCoordinator && data.units.length === 1 ? data.units[0] : undefined;
  if (isFacilityCoordinator && data.units.length === 0) {
    return (
      <div className="pc-assist__scroll">
        <p><strong>{t("assist.noUnit.title")}</strong></p>
        <p>{t("assist.noUnit.body")}</p>
      </div>
    );
  }
  const chosenKey = onlyUnit ? `unit:${onlyUnit.id}` : scopeKey;
  const scope = parseScope(chosenKey);
  const groups = questionGroups({
    hasHomeCare: mix !== "facilityOnly",
    facilities: role === "coordinator" && data.units.length === 0 ? [] : facilities,
    scopes: data,
    scope,
    isCoordinator: role === "coordinator",
  });
  const range = periodRange(period, data.today);
  return (
    <>
      <div className="pc-assist__scroll">
        <div className="pc-assist__filters">
          <div className="pc-filterselect">
            <label htmlFor={periodId}>{t("assist.period.label")}</label>
            <span className="pc-filterselect__frame">
              <select id={periodId} value={period} onChange={(event) => setPeriod(PERIODS.find((item) => item === event.target.value) ?? "thisMonth")}>
                {PERIODS.map((item) => <option key={item} value={item}>{t(`assist.period.${item}`)}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </div>
          {onlyUnit ? (
            <p className="pc-assist__fixed"><span className="pc-caption">{t("assist.scope.label")}</span><span>{onlyUnit.facilityName} · {onlyUnit.name}</span></p>
          ) : (
            <FilterSelect id={scopeId} label={t("assist.scope.label")} value={scopeKey} allLabel={t("assist.scope.all")} options={scopeOptions(t, data)} onChange={setScopeKey} />
          )}
        </div>
        <AnswerArea
          state={state}
          prepared={prepared}
          free={free}
          scopes={data}
          facilities={facilities}
          hasHomeCare={mix !== "facilityOnly"}
          period={period}
          onChoose={(metric, from, to, choice) => {
            free.reset();
            prepared.count({ kind: facilities.find((item) => item.id === facilityOfFilter(choice.filter, data))?.kind ?? "home", metric, request: { metric, from, to, scope: choice.filter }, scopeName: choice.facilityName ? `${choice.facilityName} · ${choice.name}` : choice.name, periodLabel: null });
          }}
          onNavigate={onNavigate}
        />
        <p className="pc-caption">{t("assist.preparedFree")}</p>
        <QuestionList
          groups={groups}
          isLocked={prepared.isCounting}
          onPick={(group, question) => {
            free.reset();
            const scopeName = scopeOptions(t, data).find((option) => option.value === chosenKey)?.label;
            const isFacilityGroup = group.filter.facility_id !== undefined && !scope.unit_id;
            prepared.count({
              kind: group.kind,
              metric: question.metric,
              code: question.code,
              request: { metric: question.metric, ...range, scope: group.filter },
              /* Beside facilities, a home-care number is not one of the whole organisation: say which it is. */
              scopeName: isFacilityGroup
                ? [group.facilityName, scopeName].filter(Boolean).join(" · ")
                : group.kind === "home" && data.isFacilityMode
                  ? [t("assist.group.home"), scopeName].filter(Boolean).join(" · ")
                  : (scopeName ?? t("assist.scope.all")),
              periodLabel: t(`assist.period.${period}`),
            });
          }}
        />
      </div>
      {/* The typed question is released on its own (`ask_free`); the prepared ones need `ask` only. */}
      {state.features.includes("ask_free") && offersAi(state) ? (
        <AskBox
          state={state}
          isWorking={free.isWorking}
          onSend={(question) => {
            prepared.reset();
            free.run(() => requestAsk({ orgId, question, locale: i18n.language.startsWith("tr") ? "tr" : "en" }));
          }}
        />
      ) : state.ai === "ORG_CONTRACT_INACTIVE" ? (
        <p className="pc-assist__foot pc-caption">{t("assist.ended")}</p>
      ) : null}
    </>
  );
}
