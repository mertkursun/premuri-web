import { useTranslation } from "react-i18next";
import type { HandoverState } from "../../../hooks/useHandoverSummary";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { AI_NS } from "../../../i18n/ns";
import type { AiState } from "../../../services/consoleAi";
import { useAiMessage } from "../../briefing/useAiMessage";
import { Button } from "../../ui/Button";
import { AiDraft } from "../AiDraft";
import { SourceNote } from "./SourceNote";
import { OmittedRecords } from "./OmittedRecords";
import { SummaryLineRow } from "./SummaryLineRow";

export interface HandoverContext {
  /** Unit or patient name, shown under the title. */
  name: string;
  /** Author of a handover note, from the page that already shows it. */
  authorOf?: (noteId: string) => string | null;
  /** The patient page shows its visit list below the panel. */
  onShowVisits?: () => void;
}

interface Props extends HandoverContext {
  state: HandoverState | null;
  aiState: AiState;
  isPatient: boolean;
  hours: 12 | 24;
  onRetry: () => void;
  onClose: () => void;
}

export function HandoverSummaryPanel({ state, aiState, isPatient, hours, name, authorOf, onShowVisits, onRetry, onClose }: Props) {
  const { t } = useTranslation(AI_NS);
  const { format } = useOrgScope();
  const message = useAiMessage(aiState);
  const sources = state?.step === "done" || state?.step === "failed" ? state.sources : null;
  /* Visit records are what home care summarizes; a facility resident's summary is made of notes. */
  const isVisits = isPatient && sources?.mode !== "resident";
  const title = t(isVisits ? "handover.titlePatient" : sources?.exceptionsOnly ? "handover.titleExceptions" : "handover.title");
  const omitted = state?.step === "done" ? state.summary.omitted : [];
  const byId = new Map((sources?.items ?? []).map((item) => [item.id, item]));
  const showVisits = onShowVisits ? () => {
    onClose();
    /* After the panel has given the focus back. */
    window.setTimeout(onShowVisits, 0);
  } : undefined;
  const rowProps = { authorOf, onShowVisits: showVisits };

  return (
    <div className="pc-handsum">
      <div className="pc-handsum__head">
        <h2 className="pc-subtitle">{title}</h2>
        <Button variant="ghost" size="sm" autoFocus onClick={onClose}>{t("draft.close")}</Button>
      </div>
      <p className="pc-caption pc-num">{[name, isVisits ? null : t("handover.period", { hours }), !sources ? null : omitted.length > 0
        ? t("handover.notesPartial", { count: Math.max(sources.items.length - omitted.length, 0), total: sources.items.length })
        : t("handover.notes", { count: sources.items.length })].filter(Boolean).join(" · ")}</p>
      <p className="pc-sr" role="status">{state?.step === "done" ? t("handover.ready") : ""}</p>
      {state === null || state.step === "working" ? <p role="status">{t("handover.working")}</p> : null}
      {state?.step === "empty" ? <p role="status">{t("handover.empty")}</p> : null}
      {state?.step === "changed" ? (
        <>
          <p role="status">{t("handover.changed")}</p>
          <div className="pc-actions"><Button variant="outline" onClick={onRetry}>{t("handover.again")}</Button></div>
        </>
      ) : null}
      {state?.step === "failed" ? (
        <>
          <p role="alert">{state.code === "CONSOLE_AI_MISMATCH" ? t("handover.unlinked") : state.code === "CONSOLE_AI_FAILED" ? t("handover.failed") : message(state.code)}</p>
          {state.code === "CONSOLE_AI_FAILED" || state.code === "CONSOLE_AI_MISMATCH" ? <div className="pc-actions"><Button variant="outline" onClick={onRetry}>{t("handover.retry")}</Button></div> : null}
          {state.code === "CONSOLE_AI_MISMATCH" ? <ul className="pc-handsum__list">{state.sources?.items.map((item) => <li key={item.id}><SourceNote item={item} {...rowProps} /></li>)}</ul> : null}
        </>
      ) : null}
      {state?.step === "done" ? (
        <>
          {omitted.length > 0 ? <OmittedRecords records={omitted} sources={byId} isVisits={isVisits} {...rowProps} /> : null}
          <p>{t("handover.check")}</p>
          <AiDraft time={format.dateTime(state.summary.generatedAt)} footnote={t(isVisits ? "handover.footnotePatient" : "handover.footnote")}>
            <ul className="pc-handsum__list">
              {state.summary.items.map((line, index) => <SummaryLineRow key={index} line={line} sources={byId} {...rowProps} />)}
            </ul>
          </AiDraft>
          {state.sources.skippedGeneral > 0 ? <p className="pc-caption">{t("handover.skipped", { count: state.sources.skippedGeneral })}</p> : null}
          {state.sources.truncated ? <p className="pc-caption">{t("handover.truncated")}</p> : null}
          <div className="pc-actions">
            <Button variant="ghost" onClick={onRetry}>{t("handover.again")}</Button>
            <Button variant="outline" onClick={onClose}>{t(isPatient ? "handover.backPatient" : "handover.back")}</Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
