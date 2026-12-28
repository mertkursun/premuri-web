import { useTranslation } from "react-i18next";
import { useAssistMessage } from "../../hooks/useAssistMessage";
import { AI_NS } from "../../i18n/ns";
import { isAiBlocked } from "../../lib/assist/aiState";
import type { AiState } from "../../services/consoleAi";

/** Said wherever a typed question can be sent: where it goes, then what is left of the allowance or why not. */
export function AiQuestionNote({ state, id }: { state: AiState; id: string }) {
  const { t } = useTranslation(AI_NS);
  const message = useAssistMessage(state);
  const isBlocked = isAiBlocked(state);
  return (
    <div id={id} className="pc-assist__note">
      <p className="pc-caption">{t("assist.sent")}</p>
      {isBlocked ? (
        <p className="pc-caption pc-assist__why">{message(state.ai)} {t("assist.preparedStillWork")}</p>
      ) : (
        <p className="pc-caption pc-num">{t("assist.left", { count: Math.max(0, state.limit - state.used) })}</p>
      )}
    </div>
  );
}
