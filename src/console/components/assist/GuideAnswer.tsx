import { Sparkles } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAiRequest, type AskConsent } from "../../hooks/useAiRequest";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useAssistMessage } from "../../hooks/useAssistMessage";
import { isAiBlocked } from "../../lib/assist/aiState";
import { AI_NS } from "../../i18n/ns";
import type { AiState } from "../../services/consoleAi";
import { requestHelp, type HelpAnswer } from "../../services/consoleAssist";
import { AiDraft } from "../ai/AiDraft";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { AiQuestionNote } from "./AiQuestionNote";

interface GuideAnswerProps {
  state: AiState;
  query: string;
  sectionIds: string[];
  isOffered: boolean;
  askConsent: AskConsent;
  onSource: (id: string) => void;
}

/** "Answer this question": the search text and at most three sections; the draft names the sections it used. */
export function GuideAnswer({ state, query, sectionIds, isOffered, askConsent, onSource }: GuideAnswerProps) {
  const { t, i18n } = useTranslation(AI_NS);
  const { orgId, format } = useOrgScope();
  const message = useAssistMessage(state);
  const flow = useAiRequest<HelpAnswer>(askConsent);
  const [time, setTime] = useState("");
  const noteId = useId();
  const isBlocked = isAiBlocked(state);
  const { reset } = flow;
  /* Another search makes the draft an answer to something else. */
  useEffect(() => reset(), [query, reset]);

  const send = () => {
    if (isBlocked || flow.isWorking) return;
    flow.run(async () => {
      const result = await requestHelp({ orgId, question: query, sectionIds, locale: i18n.language.startsWith("tr") ? "tr" : "en" });
      if (result.ok) setTime(format.time(new Date().toISOString()));
      return result;
    });
  };
  const answer = flow.data;
  const isShowing = flow.isWorking || flow.error !== null || answer !== null;
  return (
    <div className="pc-assist__reply" data-empty={!isOffered && !isShowing ? true : undefined}>
      <div role="status">
        {flow.isWorking ? <p className="pc-caption">{t("assist.help.answering")}</p> : null}
        {flow.error ? <Notice tone={flow.error === "CONSOLE_AI_FAILED" ? "error" : "warning"}>{flow.error === "CONSOLE_AI_FAILED" ? t("assist.help.answerFailed") : message(flow.error)}</Notice> : null}
        {answer?.status === "not_found" ? <Notice tone="info">{t("assist.help.notFound")}</Notice> : null}
        {answer?.status === "answered" ? (
          <AiDraft
            text={answer.answer}
            time={time}
            sourcesLabel={t("assist.help.sources")}
            sources={answer.sources.map((source) => ({ id: source.id, label: source.title, onSelect: () => onSource(source.id) }))}
            footnote={t("assist.help.footnote")}
            onClose={reset}
          />
        ) : null}
      </div>
      {isOffered ? (
        <>
          <Button variant="soft" isBlock isLoading={flow.isWorking} loadingLabel={t("assist.help.answering")} aria-disabled={isBlocked || flow.isWorking || undefined} aria-describedby={noteId} onClick={send}>
            <Sparkles size={16} aria-hidden="true" />
            {t("assist.help.answer")}
          </Button>
          <AiQuestionNote state={state} id={noteId} />
        </>
      ) : null}
    </div>
  );
}
