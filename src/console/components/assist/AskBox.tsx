import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import type { AiState } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { isAiBlocked } from "../../lib/assist/aiState";
import { AiQuestionNote } from "./AiQuestionNote";

const MAX_QUESTION = 200;
const COUNTER_FROM = 160;

export function AskBox({ state, isWorking, onSend }: { state: AiState; isWorking: boolean; onSend: (question: string) => void }) {
  const { t } = useTranslation(AI_NS);
  const [question, setQuestion] = useState("");
  const inputId = useId();
  const noteId = useId();
  const isBlocked = isAiBlocked(state);
  return (
    <form
      className="pc-assist__foot"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isBlocked && !isWorking && question.trim()) onSend(question.trim());
      }}
    >
      <div className="pc-assist__ask">
        <label htmlFor={inputId} className="pc-sr">{t("assist.askLabel")}</label>
        <input id={inputId} className="pc-assist__input" type="text" maxLength={MAX_QUESTION} autoComplete="off" enterKeyHint="send" placeholder={t("assist.askExample")} value={question} disabled={isBlocked} aria-describedby={noteId} onChange={(event) => setQuestion(event.target.value)} />
        <Button type="submit" isLoading={isWorking} loadingLabel={t("assist.understanding")} aria-disabled={isBlocked || isWorking || !question.trim() || undefined} aria-describedby={noteId}>
          {t("assist.ask")}
        </Button>
      </div>
      {question.length > COUNTER_FROM ? <p className="pc-caption pc-num">{question.length} / {MAX_QUESTION}</p> : null}
      <AiQuestionNote state={state} id={noteId} />
    </form>
  );
}
